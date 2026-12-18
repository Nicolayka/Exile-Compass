import { describe, expect, it } from 'vitest';
import { OfferBook } from '../../../../src/core/features/offers/book';
import { OfferController } from '../../../../src/core/features/offers/controller';
import { offerReply, tradeReply } from '../../../../src/core/features/offers/actions';
import { sellerReplyLanguage } from '../../../../src/core/features/offers/reply-language';
import { editableReplyTexts, validReplyTexts } from '../../../../src/core/features/offers/quick-replies';
import { parseReceivedWhisper, parseSentWhisper, parseTradeRequest } from '../../../../src/core/platform/client-log/trade-line';
import { defaultSettings } from '../../../../src/core/platform/settings';
import { capturedOfferTooltip } from '../../../../src/core/features/offers/item-preview';

const message = '@От кого Покупатель: Здравствуйте, хочу купить у вас Тестовый шлем за 2 divine в лиге Тест (секция "Продажа"; позиция: 2 столбец, 3 ряд)';
const event = parseTradeRequest(message)!;

it('preserves a listing preview only for the matching recipient and request', () => {
  const book = new OfferBook();
  const text = 'Hi, I would like to buy your Iron Ring listed for 2 divine in Standard (stash tab "Trade"; position: left 13, top 6)';
  const tooltip = { frameType: 'Rare', height: 1, width: 1, lines: [{ kind: 'mod' as const, text: '+40 to maximum Life' }] };
  book.rememberListingPreview('@Seller ' + text, tooltip, 'ru');
  book.recordOutgoing(parseSentWhisper('@To Seller: ' + text)!, 'match', 1);
  book.recordOutgoing(parseSentWhisper('@To Other: ' + text)!, 'other', 2);
  book.recordOutgoing(parseSentWhisper('@To Seller: ' + text.replace('left 13', 'left 14'))!, 'elsewhere', 3);
  expect(book.snapshot().outgoing.map(entry => entry.tooltip)).toEqual([undefined, undefined, tooltip]);
  const request = book.sentRequest(book.snapshot().outgoing[2]!.id)!;
  expect(sellerReplyLanguage(request)).toBe('ru');
  expect(tradeReply(request.recipient, request, 'thanks', sellerReplyLanguage(request), [], '5 мин')).toBe('@Seller Спасибо за сделку!');
});

it('uses edited reply templates and validates the supported placeholders', () => {
  const template = { id: 'wait', accelerator: '', text: { ru: 'Подождите {time}.', en: 'One moment, {name}, I need {time}.' } };
  const templates = [template];
  const request = { item: 'Ring', amount: 2, currency: 'divine', text: 'Hi, I would like to buy your Ring listed for 2 divine in Standard' };
  const lang = sellerReplyLanguage(request);
  expect(tradeReply('Seller', request, 'wait', lang, templates, '5 min')).toBe('@Seller One moment, Seller, I need 5 min.');
  const texts = editableReplyTexts(templates);
  expect(validReplyTexts(texts)).toBe(true);
  texts.wait.en = '{invalid}';
  expect(validReplyTexts(texts)).toBe(false);
  texts.wait.en = 'One moment\n/exit';
  expect(validReplyTexts(texts)).toBe(false);
});

it('builds a copied-item preview only for the requested item name', () => {
  const item = { title: ['Test Ring', 'Iron Ring'], rarity: 'rare', itemClass: 'Rings', properties: [],
    lines: [{ text: '+40 to maximum Life', lineIndex: 6, separator: false, sourceKind: 'explicit' as const }] };
  expect(capturedOfferTooltip('Another Ring', item, [])).toBeUndefined();
  expect(capturedOfferTooltip('Test Ring Iron Ring', item, [])).toMatchObject({
    frameType: 'Rare', lines: [{ kind: 'name', text: 'Test Ring' }, { kind: 'type', text: 'Iron Ring' }, { kind: 'mod', text: '+40 to maximum Life' }],
  });
});

it('records sent Russian and English whispers independently of incoming offers', () => {
  const book = new OfferBook(100, 2);
  const ruText = 'Здравствуйте, хочу купить у вас Кольцо за 2 divine в лиге Тест';
  const enText = 'Hi, I would like to buy your Iron Ring listed for 2 divine in Standard (stash tab "Trade"; position: left 13, top 6)';
  const ru = parseSentWhisper('2026/12/14 13:15:00 12000 abc [INFO Client 42] @Кому <Guild> Продавец: ' + ruText)!;
  const en = parseSentWhisper('@To Seller: ' + enText)!;
  expect(ru).toEqual({ recipient: 'Продавец', text: ruText, requestLanguage:'ru', item: 'Кольцо', amount: 2, currency: 'divine' });
  expect(en).toEqual({ recipient: 'Seller', text: enText, requestLanguage:'en', item: 'Iron Ring', amount: 2, currency: 'divine' });
  expect(parseSentWhisper('@To Seller: Hello: is this available?')).toBeNull();
  expect(parseSentWhisper(message)).toBeNull();
  expect(parseTradeRequest('@To Seller: Hi, I would like to buy your Iron Ring')).toBeNull();
  expect(book.recordOutgoing(ru, 'ru', 1)).toBe(true);
  expect(book.recordOutgoing(ru, 'ru', 1)).toBe(false);
  expect(book.recordOutgoing(en, 'en', 2)).toBe(true);
  expect(book.snapshot().active).toEqual([]);
  expect(book.snapshot().outgoing.map(entry => entry.recipient)).toEqual(['Seller', 'Продавец']);
  expect(book.playerFor(book.snapshot().outgoing[0]!.id)).toBe('Seller');
  const sentId = book.snapshot().outgoing[0]!.id;
  expect(book.sentRequest(sentId)?.text).toBe(enText);
  expect(book.snapshot().outgoing[0]).not.toHaveProperty('text');
  const deletedKeys: string[] = [];
  expect(book.remove(sentId, key => deletedKeys.push(key))).toBe(true);
  expect(deletedKeys).toEqual(['en']);
  expect(book.sentRequest(sentId)).toBeUndefined();
});

it('retains an incoming trade request without coordinates and skips conversational replies', () => {
  const book = new OfferBook();
  const text = 'Hi, I would like to buy your Iron Ring listed for 2 divine in Standard';
  const reply = parseReceivedWhisper('@From Buyer: ' + text)!;
  expect(parseReceivedWhisper('@От кого Продавец: Уже в убежище')).toBeNull();
  expect(book.recordIncoming(reply, 'reply', 1)).toBe(true);
  expect(book.recordIncoming(reply, 'reply', 1)).toBe(false);
  const state = book.snapshot();
  expect(state.active).toEqual([]);
  expect(state.incomingMessages).toEqual([{ sender: 'Buyer', item: 'Iron Ring', amount: 2, currency: 'divine', requestLanguage:'en', id: 'received-1', receivedAt: 1 }]);
  expect(book.playerFor('received-1')).toBe('Buyer');
  const unexpectedDeletion = () => { throw new Error('Incoming requests must not create outgoing deletion keys'); };
  expect(book.remove('received-1', unexpectedDeletion)).toBe(true);
  const offer = book.ingest(event, 'incoming-offer', 2)!.offer;
  expect(book.remove(offer.id, unexpectedDeletion)).toBe(true);
  expect(book.snapshot()).toMatchObject({ active: [], incomingMessages: [], selectedId: null, history: [] });
});
function makeController(book: OfferBook, write: (text: string) => void | Promise<void>) {
  return new OfferController(book, { sendReply: async text=>{await write(text);return{ok:true,code:'sent'};}, templates: () => defaultSettings().quickReplies, now: () => 2000 });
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
    expect(copied).toEqual(['@EnglishName Thanks for the trade!', '@РусскоеИмя Thanks for the trade!', '@Unknown Thanks for the trade!']);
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
    expect(copied).toEqual(['@Покупатель Thanks for the trade!', '@Second Thanks for the trade!']);
    book.ingest(event, 'repeat', 3);
    expect(book.get(first.id)?.replyLanguage).toBe('en');
    await controller.perform(first.id, 'reply-language', 'auto');
    await controller.perform(first.id, 'thanks');
    expect(copied.at(-1)).toBe('@Покупатель Thanks for the trade!');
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
  it('marks sold only after delivery succeeds, keeping the request on delivery failure', async () => {
    const book = new OfferBook();
    const offer = book.ingest(event, 'a', 1)!.offer;
    const failing = makeController(book, () => { throw new Error('delivery failed'); });
    expect(await failing.perform(offer.id, 'sold')).toMatchObject({ ok: false });
    expect(book.get(offer.id)).not.toBeNull();
    const copied: string[] = [];
    const controller = makeController(book, text => { copied.push(text); });
    expect(await controller.perform(offer.id, 'sold')).toMatchObject({ ok: true, code: 'sent' });
    expect(copied).toEqual(['@Покупатель Sold, thanks!']);
    expect(book.get(offer.id)).toBeNull();
    expect(book.snapshot().history[0]?.status).toBe('sold');
    expect(await controller.perform(offer.id, 'invite')).toMatchObject({ ok: false, code: 'not-found' });
  });
  it('prevents double clicks while message delivery is pending', async () => {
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

it('refreshes an identical outgoing request without duplicating its card and deletes all grouped log keys',()=>{
 const book=new OfferBook();
 const text='Hi, I would like to buy your Iron Ring listed for 2 divine in Standard (stash tab "Sale"; position: left 1, top 2)';
 const request=parseSentWhisper('@To Seller: '+text)!;
 book.recordOutgoing(request,'first',100);const id=book.snapshot().outgoing[0]!.id;
 book.recordOutgoing({...request,recipient:'Other'},'other',150);
 expect(book.recordOutgoing(request,'repeat',200)).toBe(true);
 expect(book.snapshot().outgoing).toHaveLength(2);
 expect(book.snapshot().outgoing[0]).toMatchObject({id,sentAt:200,recipient:'Seller'});
 expect(book.snapshot().outgoing[0]).not.toHaveProperty('sourceKeys');
 expect(book.recordOutgoing(request,'repeat',200)).toBe(false);
 book.recordOutgoing(request,'older',90);expect(book.snapshot().outgoing[0]!.sentAt).toBe(200);
 const deleted:string[]=[];book.remove(id,key=>deleted.push(key));expect(deleted).toEqual(['first','repeat','older']);
});
it('keeps outgoing requests with another price or stash address separate',()=>{
 const book=new OfferBook();const text='Hi, I would like to buy your Iron Ring listed for 2 divine in Standard (stash tab "Sale"; position: left 1, top 2)';
 for(const [i,t] of [text,text.replace('2 divine','3 divine'),text.replace('left 1','left 2')].entries())book.recordOutgoing(parseSentWhisper('@To Seller: '+t)!,String(i),i);
 expect(book.snapshot().outgoing).toHaveLength(3);
});

it('does not close a sold request or report success when the native sender loses game focus',async()=>{const book=new OfferBook(),offer=book.ingest(event,'a',1)!.offer;const controller=new OfferController(book,{sendReply:async()=>({ok:false,code:'focus-lost'}),templates:()=>defaultSettings().quickReplies,now:()=>2000});expect(await controller.perform(offer.id,'sold')).toEqual({ok:false,code:'focus-lost'});expect(book.get(offer.id)).not.toBeNull();expect(book.snapshot().history).toHaveLength(0);});
