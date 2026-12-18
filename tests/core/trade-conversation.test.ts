import { describe, it, expect } from 'vitest';
import { OfferBook } from '../../src/core/features/offers/book';
import { recordTradeConversation } from '../../src/core/features/offers/conversation';
import { parseTradeRequest, parseSentWhisper, parseReceivedWhisper } from '../../src/core/platform/client-log/trade-line';
const request = 'Hi, I would like to buy your Iron Ring listed for 2 divine in Standard (stash tab "Trade"; position: left 1, top 2)';
const event = parseTradeRequest('@From Buyer: ' + request)!;
const line = (message: string, second = 2, level = 'INFO') => `2026-12-18 00:30:${String(second).padStart(2, '0')} ${second} ab12 [${level} Client 42] ${message}`;
const at = new Date(2026, 11, 18, 0, 30, 0).getTime();
describe('trade conversation log routing', () => {
  it('records both directions, including short replies without a detectable language', () => {
    const book = new OfferBook(); book.ingest(event, 'trade', at);
    expect(recordTradeConversation(book, line('@From Buyer: ok'))).toBe(true);
    expect(recordTradeConversation(book, line('@To Buyer: please wait for me', 3))).toBe(true);
    expect(book.snapshot().active[0]!.conversation?.map(message => [message.direction, message.text])).toEqual([['received', 'ok'], ['sent', 'please wait for me']]);
    expect(book.snapshot()).toMatchObject({ outgoing: [], incomingMessages: [], history: [] });
  });
  it('does not turn unrelated whispers, old lines, channels, commands or requests into conversations', () => {
    const book = new OfferBook(); book.ingest(event, 'trade', at + 1000);
    for (const raw of [line('@From Stranger: hello'), line('@From Buyer: old', 0), line('#Buyer: hello'), line('/invite Buyer'), line('@From Buyer: ' + request), line('@To Buyer: ' + request), line('@From Buyer: hello', 2, 'DEBUG')]) {
      expect(recordTradeConversation(book, raw), raw).toBe(false);
    }
    expect(book.snapshot().active[0]!.conversation).toBeUndefined();
  });
  it('attaches once to the latest request for the same peer across incoming and outgoing cards', () => {
    const book = new OfferBook(); book.ingest(event, 'first', at);
    book.ingest({ ...event, item: 'Second Ring', column: 3 }, 'second', at + 1000);
    expect(recordTradeConversation(book, line('@From <Guild> BUYER: I will buy two', 2))).toBe(true);
    let snapshot = book.snapshot();
    expect(snapshot.active[0]!.conversation).toBeUndefined();
    expect(snapshot.active[1]!.conversation).toHaveLength(1);
    book.recordOutgoing(parseSentWhisper('@To Buyer: ' + request)!, 'sent', at + 3000);
    expect(recordTradeConversation(book, line('@From Buyer: ready', 4))).toBe(true);
    snapshot = book.snapshot();
    expect(snapshot.outgoing[0]!.conversation).toHaveLength(1);
    expect(snapshot.active[1]!.conversation).toHaveLength(1);
  });
  it('supports trade cards without stash coordinates', () => {
    const book = new OfferBook();
    book.recordIncoming(parseReceivedWhisper('@From Buyer: ' + request)!, 'trade', at);
    expect(recordTradeConversation(book, line('@To Buyer: thanks'))).toBe(true);
    expect(book.snapshot().incomingMessages?.[0]!.conversation?.[0]!.text).toBe('thanks');
  });
  it('deduplicates replayed lines but retains genuinely repeated messages', () => {
    const book = new OfferBook(); book.ingest(event, 'trade', at);
    expect(recordTradeConversation(book, line('@From Buyer: ok'))).toBe(true);
    expect(recordTradeConversation(book, line('@From Buyer: ok'))).toBe(false);
    expect(recordTradeConversation(book, line('@From Buyer: ok', 3))).toBe(true);
    expect(book.snapshot().active[0]!.conversation).toHaveLength(2);
  });
  it('keeps bounded copies in history, ignores closed or removed requests, and does not persist across app sessions', () => {
    const book = new OfferBook(); const id = book.ingest(event, 'trade', at)!.offer.id;
    for (let index = 0; index < 35; index++) book.recordConversation('Buyer', 'x'.repeat(3000), 'received', 'message-' + index, at + index);
    let snapshot = book.snapshot();
    expect(snapshot.active[0]!.conversation).toHaveLength(30);
    expect(snapshot.active[0]!.conversation?.[0]!.text.length).toBe(2048);
    snapshot.active[0]!.conversation![0]!.text = 'mutated';
    book.close(id, 'sold', at + 50);
    expect(recordTradeConversation(book, line('@From Buyer: later'))).toBe(false);
    snapshot = book.snapshot();
    expect(snapshot.history[0]!.conversation).toHaveLength(30);
    expect(snapshot.history[0]!.conversation?.[0]!.text).not.toBe('mutated');
    expect(new OfferBook().snapshot().history).toEqual([]);
  });
  it('updates detected reply language from incoming messages only', () => {
    const book = new OfferBook(); book.ingest(event, 'trade', at);
    recordTradeConversation(book, line('@To Buyer: спасибо'));
    expect(book.snapshot().active[0]!.detectedReplyLanguage).toBeUndefined();
    recordTradeConversation(book, line('@From Buyer: could you teleport to me?', 3));
    expect(book.snapshot().active[0]!.detectedReplyLanguage).toBe('en');
  });
});
