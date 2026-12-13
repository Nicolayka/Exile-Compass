import { describe, expect, it } from 'vitest';
import { OfferBook } from '../../../../src/core/features/offers/book';
import { OfferController } from '../../../../src/core/features/offers/controller';
import { offerReply } from '../../../../src/core/features/offers/actions';
import { parseTradeRequest } from '../../../../src/core/platform/client-log/trade-line';
import { defaultSettings } from '../../../../src/core/platform/settings';

const message = '@От кого Покупатель: Здравствуйте, хочу купить у вас Тестовый шлем за 2 divine в лиге Тест (секция "Продажа"; позиция: 2 столбец, 3 ряд)';
const event = parseTradeRequest(message)!;
function makeController(book: OfferBook, write: (text: string) => void | Promise<void>) {
  return new OfferController(book, { writeClipboard: write, templates: () => defaultSettings().quickReplies, now: () => 2000 });
}

describe('incoming offer queue', () => {
  it('deduplicates replayed lines but groups genuine repeated requests', () => {
    const book = new OfferBook();
    const first = book.ingest(event, 'line1', 1000)!;
    expect(book.ingest(event, 'line1', 1100)).toBeNull();
    expect(book.ingest(event, 'line2', 1200)).toMatchObject({ repeated: true, offer: { id: first.offer.id, repeats: 2 } });
    expect(book.snapshot().active).toHaveLength(1);
    expect(book.snapshot().active[0]).not.toHaveProperty('raw');
  });
  it('keeps different buyers, prices and leagues separate', () => {
    const book = new OfferBook();
    book.ingest(event, 'a', 1);
    book.ingest({ ...event, buyer: 'Другой' }, 'b', 2);
    book.ingest({ ...event, amount: 3 }, 'c', 3);
    book.ingest({ ...event, league: 'Другая' }, 'd', 4);
    expect(book.snapshot().active).toHaveLength(4);
  });
  it('preserves selected requests, clears closed selection and records session history', () => {
    const book = new OfferBook();
    const first = book.ingest(event, 'a', 1)!.offer;
    const second = book.ingest({ ...event, buyer: 'Второй' }, 'b', 2)!.offer;
    expect(book.select(second.id)).toBe(true);
    expect(book.close(second.id, 'sold', 3)).toBe(true);
    expect(book.snapshot().selectedId).toBe(first.id);
    expect(book.snapshot().history[0]).toMatchObject({ id: second.id, status: 'sold', closedAt: 3 });
    expect(book.close(second.id, 'sold', 4)).toBe(false);
    expect(book.select('missing')).toBe(false);
    book.ingest({ ...event, buyer: 'Второй' }, 'c', 5);
    expect(book.snapshot().active).toHaveLength(2);
  });
  it('bounds queues and makes overflow visible instead of silently losing cards', () => {
    const book = new OfferBook(2, 1);
    for (let index = 0; index < 4; index++) book.ingest({ ...event, buyer: `Buyer${index}` }, String(index), index);
    expect(book.snapshot()).toMatchObject({ overflow: 2 });
    expect(book.snapshot().active).toHaveLength(2);
    expect(book.snapshot().history).toHaveLength(1);
    expect(book.snapshot().history[0]?.status).toBe('overflow');
    const snapshot = book.snapshot();
    snapshot.active[0]!.buyer = 'mutated';
    expect(book.snapshot().active[0]!.buyer).not.toBe('mutated');
  });
});

describe('explicit offer actions', () => {
  it('uses the request language independently of the buyer name', async () => {
    const book = new OfferBook();
    const copied: string[] = [];
    const ru = book.ingest({ ...event, buyer: 'EnglishName' }, 'ru', 1)!.offer;
    const en = book.ingest({ ...event, buyer: 'РусскоеИмя', requestLanguage: 'en' }, 'en', 2)!.offer;
    const unknown = book.ingest({ ...event, buyer: 'Unknown', requestLanguage: null }, 'unknown', 3)!.offer;
    const controller = makeController(book, text => { copied.push(text); });
    await controller.perform(ru.id, 'thanks');
    await controller.perform(en.id, 'thanks');
    await controller.perform(unknown.id, 'thanks');
    expect(copied).toEqual(['@EnglishName Спасибо за сделку!', '@РусскоеИмя Thanks for the trade!', '@Unknown Thanks for the trade!']);
  });
  it('overrides each card independently and restores automatic detection', async () => {
    const book = new OfferBook();
    const first = book.ingest(event, 'a', 1)!.offer;
    const second = book.ingest({ ...event, buyer: 'Second' }, 'b', 2)!.offer;
    const copied: string[] = [];
    const controller = makeController(book, text => { copied.push(text); });
    expect(await controller.perform(first.id, 'reply-language', 'en')).toEqual({ ok: true, code: 'updated' });
    expect(copied).toEqual([]);
    await controller.perform(first.id, 'thanks');
    await controller.perform(second.id, 'thanks');
    expect(copied).toEqual(['@Покупатель Thanks for the trade!', '@Second Спасибо за сделку!']);
    book.ingest(event, 'repeat', 3);
    expect(book.get(first.id)?.replyLanguage).toBe('en');
    await controller.perform(first.id, 'reply-language', 'auto');
    await controller.perform(first.id, 'thanks');
    expect(copied.at(-1)).toBe('@Покупатель Спасибо за сделку!');
    expect(await controller.perform(first.id, 'reply-language', 'xx' as 'en')).toMatchObject({ ok: false, code: 'error' });
    expect(await controller.perform('closed', 'reply-language', 'ru')).toMatchObject({ ok: false, code: 'not-found' });
    expect(await controller.perform(first.id, 'thanks', 'en')).toMatchObject({ ok: false, code: 'error' });
  });
  it('prepares addressed replies and game commands, without sending them', () => {
    const book = new OfferBook();
    const offer = book.ingest(event, 'a', 1)!.offer;
    const templates = defaultSettings().quickReplies;
    expect(offerReply(offer, 'wait', 'en', templates)).toBe('@Покупатель Wait 5m, I am in a fight.');
    expect(offerReply(offer, 'invite', 'ru', templates)).toBe('/invite Покупатель');
    expect(offerReply(offer, 'trade', 'ru', templates)).toBe('/tradewith Покупатель');
    expect(offerReply(offer, 'kick', 'ru', templates)).toBe('/kick Покупатель');
    expect(() => offerReply({ ...offer, buyer: 'name\n/exit' }, 'invite', 'ru', templates)).toThrow();
    expect(() => offerReply(offer, 'sold', 'ru', [{ id: 'sold', accelerator: '', text: { ru: '{missing}', en: '' } }])).toThrow();
  });
  it('marks sold only after clipboard success, and never after clipboard failure', async () => {
    const book = new OfferBook();
    const offer = book.ingest(event, 'a', 1)!.offer;
    const failing = makeController(book, () => { throw new Error('clipboard locked'); });
    expect(await failing.perform(offer.id, 'sold')).toMatchObject({ ok: false });
    expect(book.get(offer.id)).not.toBeNull();
    const copied: string[] = [];
    const controller = makeController(book, text => { copied.push(text); });
    expect(await controller.perform(offer.id, 'sold')).toMatchObject({ ok: true, code: 'copied' });
    expect(copied).toEqual(['@Покупатель Продано, спасибо!']);
    expect(book.get(offer.id)).toBeNull();
    expect(book.snapshot().history[0]?.status).toBe('sold');
    expect(await controller.perform(offer.id, 'invite')).toMatchObject({ ok: false, code: 'not-found' });
  });
  it('prevents double clicks while the clipboard operation is pending', async () => {
    const book = new OfferBook();
    const id = book.ingest(event, 'a', 1)!.offer.id;
    let release!: () => void;
    const controller = makeController(book, () => new Promise<void>(resolve => { release = resolve; }));
    const pending = controller.perform(id, 'sold');
    expect(await controller.perform(id, 'dismiss')).toMatchObject({ code: 'busy' });
    expect(await controller.perform(id, 'reply-language', 'en')).toMatchObject({ code: 'busy' });
    release();
    await pending;
    expect(book.snapshot().history).toHaveLength(1);
  });
});
