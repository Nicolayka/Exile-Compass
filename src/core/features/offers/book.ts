import type { ReceivedWhisperEvent, SentWhisperEvent, TradeRequestEvent } from '../../platform/client-log/trade-line';
import { detectConversationLanguage, validReplyLanguage, type ReplyLanguageMode } from './reply-language';
import type { ItemTooltip } from '../price-check/tooltip';
import type {TradeLanguage} from '../../platform/client-log/trade-languages';

export type Offer = Omit<TradeRequestEvent, 'raw'> & {
  id: string; receivedAt: number; lastReceivedAt: number; repeats: number;
  status: 'pending' | 'sold' | 'dismissed' | 'overflow'; closedAt?: number;
  replyLanguage?: ReplyLanguageMode;
  detectedReplyLanguage?:TradeLanguage; languageDetectedAt?:number;
  conversation?: TradeMessage[];
};
export type TradeMessage = { id: string; direction: 'received' | 'sent'; text: string; at: number };
export type SentWhisper = Omit<SentWhisperEvent, 'text'> & { id: string; sentAt: number; conversation?: TradeMessage[]; tooltip?: ItemTooltip; sellerLanguage?: TradeLanguage;replyLanguage?:ReplyLanguageMode;detectedReplyLanguage?:TradeLanguage;languageDetectedAt?:number };
export type ReceivedWhisper = ReceivedWhisperEvent & { id: string; receivedAt: number; conversation?: TradeMessage[] };
export type OfferSnapshot = { active: Offer[]; history: Offer[]; outgoing: SentWhisper[]; incomingMessages?: ReceivedWhisper[]; selectedId: string | null; overflow: number };

/** Session-only queue. Raw log lines are not retained in cards or sent to the renderer. */
export class OfferBook {
  private active: Offer[] = [];
  private history: Offer[] = [];
  private outgoing: (SentWhisper & { text: string; sourceKey: string; sourceKeys: string[] })[] = [];
  private incomingMessages: ReceivedWhisper[] = [];
  private outgoingKeys = new Set<string>();
  private listingPreviews = new Map<string, { tooltip?: ItemTooltip; language?: TradeLanguage }>();
  private selectedId: string | null = null;
  private seen = new Set<string>();
  private nextId = 1;
  private overflow = 0;
  private conversationKeys = new Set<string>();
  constructor(private readonly limit = 100, private readonly historyLimit = 200) {}

  rememberListingPreview(whisper: string, tooltip: ItemTooltip, language?: TradeLanguage): void {
    const match = /^@([^\s]+)\s+([^\r\n]+)$/u.exec(whisper);
    if (!match || (!tooltip.lines.length && !language)) return;
    const key = this.previewKey(match[1]!, match[2]!);
    this.listingPreviews.delete(key);
    this.listingPreviews.set(key, { tooltip: tooltip.lines.length ? tooltip : undefined, language });
    if (this.listingPreviews.size > this.historyLimit) this.listingPreviews.delete(this.listingPreviews.keys().next().value!);
  }
  private previewKey(recipient: string, text: string): string {
    return JSON.stringify([recipient.toLowerCase(), text.trim().replace(/\s+/gu, ' ')]);
  }
  recordOutgoing(event: SentWhisperEvent, sourceKey: string, sentAt: number): boolean {
    if (this.outgoingKeys.has(sourceKey)) return false;
    this.outgoingKeys.add(sourceKey);
    if (this.outgoingKeys.size > 2000) this.outgoingKeys.delete(this.outgoingKeys.values().next().value!);
    const listing = this.listingPreviews.get(this.previewKey(event.recipient, event.text));
    const key=this.previewKey(event.recipient,event.text);
    const existing=this.outgoing.find(entry=>this.previewKey(entry.recipient,entry.text)===key);
    if(existing){
      existing.sourceKeys.push(sourceKey);
      if(existing.sourceKeys.length>2000)existing.sourceKeys.shift();
      if(sentAt>=existing.sentAt){existing.sentAt=sentAt;existing.sourceKey=sourceKey;existing.text=event.text;}
      if(listing?.tooltip)existing.tooltip=listing.tooltip;
      if(listing?.language)existing.sellerLanguage=listing.language;
    } else this.outgoing.unshift({ ...event, sourceKey, sourceKeys:[sourceKey], sentAt, id: `sent-${this.nextId++}`, tooltip: listing?.tooltip, sellerLanguage: listing?.language });
    this.outgoing.sort((a, b) => b.sentAt - a.sentAt);
    this.outgoing.length = Math.min(this.outgoing.length, this.historyLimit);
    return true;
  }
  recordIncoming(event: ReceivedWhisperEvent, sourceKey: string, receivedAt: number): boolean {
    if (!this.remember(sourceKey)) return false;
    this.incomingMessages.unshift({ ...event, receivedAt, id: `received-${this.nextId++}` });
    this.incomingMessages.length = Math.min(this.incomingMessages.length, this.historyLimit);
    return true;
  }
  playerFor(id: string): string | undefined {
    return this.active.find(entry => entry.id === id)?.buyer ?? this.history.find(entry => entry.id === id)?.buyer
      ?? this.outgoing.find(entry => entry.id === id)?.recipient ?? this.incomingMessages.find(entry => entry.id === id)?.sender;
  }
  sentRequest(id: string): (SentWhisperEvent & { sellerLanguage?: TradeLanguage;replyLanguage?:ReplyLanguageMode;detectedReplyLanguage?:TradeLanguage }) | undefined {
    const entry = this.outgoing.find(message => message.id === id);
    return entry && { recipient: entry.recipient, text: entry.text, item: entry.item, amount: entry.amount, currency: entry.currency, priceUnspecified:entry.priceUnspecified, sellerLanguage: entry.sellerLanguage,replyLanguage:entry.replyLanguage,detectedReplyLanguage:entry.detectedReplyLanguage };
  }
  remove(id: string, rememberOutgoingDeletion: (key: string) => void): boolean {
    const outgoing = this.outgoing.findIndex(entry => entry.id === id);
    if (outgoing >= 0) {
      for(const key of this.outgoing[outgoing]!.sourceKeys)rememberOutgoingDeletion(key);
      this.outgoing.splice(outgoing, 1);
      return true;
    }
    const incoming = this.incomingMessages.findIndex(entry => entry.id === id);
    if (incoming >= 0) {
      this.incomingMessages.splice(incoming, 1);
      return true;
    }
    const active = this.active.findIndex(entry => entry.id === id);
    if (active < 0) return false;
    this.active.splice(active, 1);
    if (this.selectedId === id) this.selectedId = this.active[0]?.id ?? null;
    return true;
  }

  private remember(sourceKey: string): boolean {
    if (this.seen.has(sourceKey)) return false;
    this.seen.add(sourceKey);
    if (this.seen.size > 2000) this.seen.delete(this.seen.values().next().value!);
    return true;
  }
  ingest(event: TradeRequestEvent, sourceKey: string, at: number): { offer: Offer; repeated: boolean } | null {
    if (!this.remember(sourceKey)) return null;
    const existing = this.active.find(offer => offer.buyer === event.buyer && offer.item === event.item &&
      offer.section === event.section && offer.column === event.column && offer.row === event.row &&
      offer.league === event.league && offer.currency === event.currency && offer.amount === event.amount);
    if (existing) {
      existing.repeats += 1; existing.lastReceivedAt = at;
      if (event.requestLanguage) existing.requestLanguage = event.requestLanguage;
      return { offer: { ...existing }, repeated: true };
    }
    if (this.active.length >= this.limit) { this.close(this.active[0]!.id, 'overflow', at); this.overflow += 1; }
    const { raw: _raw, ...fields } = event;
    const offer: Offer = { ...fields, id: `offer-${this.nextId++}`, receivedAt: at, lastReceivedAt: at, repeats: 1, status: 'pending' };
    this.active.push(offer);
    this.selectedId ??= offer.id;
    return { offer: { ...offer }, repeated: false };
  }
  select(id: string): boolean {
    if (!this.active.some(offer => offer.id === id)) return false;
    this.selectedId = id; return true;
  }
  get(id: string): Offer | null { const offer = this.active.find(offer => offer.id === id); return offer ? { ...offer } : null; }
  setReplyLanguage(id: string, language: ReplyLanguageMode): boolean {
    const offer = this.active.find(entry => entry.id === id)??this.outgoing.find(entry=>entry.id===id);
    if (!offer || !validReplyLanguage(language)) return false;
    offer.replyLanguage = language;
    return true;
  }
  observePeerMessage(player:string,text:string,at:number):boolean {
    const language=detectConversationLanguage(text);if(!language||!Number.isFinite(at))return false;
    let changed=false;const key=player.toLocaleLowerCase();
    const records=[...this.active.filter(o=>o.buyer.toLocaleLowerCase()===key&&at>=o.lastReceivedAt),...this.outgoing.filter(o=>o.recipient.toLocaleLowerCase()===key&&at>=o.sentAt)];
    for(const entry of records){if(at<(entry.languageDetectedAt??0))continue;if(entry.detectedReplyLanguage!==language)changed=true;entry.detectedReplyLanguage=language;entry.languageDetectedAt=at;}
    return changed;
  }
  /** Ordinary whispers belong only to the most recent open request for that peer. */
  recordConversation(player: string, text: string, direction: TradeMessage['direction'], sourceKey: string, at: number): boolean {
    if (!Number.isFinite(at) || !text.trim() || this.conversationKeys.has(sourceKey)) return false;
    const key = player.trim().normalize('NFC').toLowerCase();
    const candidates = [
      ...this.active.map(entry => ({ entry, player: entry.buyer, at: entry.lastReceivedAt })),
      ...this.outgoing.map(entry => ({ entry, player: entry.recipient, at: entry.sentAt })),
      ...this.incomingMessages.map(entry => ({ entry, player: entry.sender, at: entry.receivedAt })),
    ].filter(candidate => candidate.player.normalize('NFC').toLowerCase() === key && at >= candidate.at)
      .sort((a, b) => b.at - a.at || Number(b.entry.id.split('-').at(-1)) - Number(a.entry.id.split('-').at(-1)));
    const target = candidates[0]?.entry;
    if (!target) return false;
    this.conversationKeys.add(sourceKey);
    if (this.conversationKeys.size > 2000) this.conversationKeys.delete(this.conversationKeys.values().next().value!);
    const messages = target.conversation ??= [];
    messages.push({ id: `message-${this.nextId++}`, direction, text: text.trim().slice(0, 2048), at });
    messages.sort((a, b) => a.at - b.at);
    if (messages.length > 30) messages.splice(0, messages.length - 30);
    if (direction === 'received') this.observePeerMessage(player, text, at);
    return true;
  }
  close(id: string, status: 'sold' | 'dismissed' | 'overflow', at: number): boolean {
    const index = this.active.findIndex(offer => offer.id === id);
    if (index < 0) return false;
    const [offer] = this.active.splice(index, 1);
    this.history.unshift({ ...offer!, status, closedAt: at });
    this.history.length = Math.min(this.history.length, this.historyLimit);
    if (this.selectedId === id) this.selectedId = this.active[0]?.id ?? null;
    return true;
  }
  snapshot(): OfferSnapshot {
    const copy = <T extends { conversation?: TradeMessage[] }>(entry: T): T => ({ ...entry, ...(entry.conversation ? { conversation: entry.conversation.map(message => ({ ...message })) } : {}) });
    return { active: this.active.map(copy), history: this.history.map(copy), outgoing: this.outgoing.map(({ sourceKey: _key, sourceKeys: _keys, text: _text, ...message }) => copy(message)), incomingMessages: this.incomingMessages.map(copy), selectedId: this.selectedId, overflow: this.overflow };
  }
}
