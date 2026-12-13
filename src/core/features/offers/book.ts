import type { TradeRequestEvent } from '../../platform/client-log/trade-line';
import { validReplyLanguage, type ReplyLanguageMode } from './reply-language';

export type Offer = Omit<TradeRequestEvent, 'raw'> & {
  id: string; receivedAt: number; lastReceivedAt: number; repeats: number;
  status: 'pending' | 'sold' | 'dismissed' | 'overflow'; closedAt?: number;
  replyLanguage?: ReplyLanguageMode;
};
export type OfferSnapshot = { active: Offer[]; history: Offer[]; selectedId: string | null; overflow: number };

/** Session-only queue. Raw log lines are not retained in cards or sent to the renderer. */
export class OfferBook {
  private active: Offer[] = [];
  private history: Offer[] = [];
  private selectedId: string | null = null;
  private seen = new Set<string>();
  private nextId = 1;
  private overflow = 0;
  constructor(private readonly limit = 100, private readonly historyLimit = 200) {}

  ingest(event: TradeRequestEvent, sourceKey: string, at: number): { offer: Offer; repeated: boolean } | null {
    if (this.seen.has(sourceKey)) return null;
    this.seen.add(sourceKey);
    if (this.seen.size > 2000) this.seen.delete(this.seen.values().next().value!);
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
    const offer = this.active.find(entry => entry.id === id);
    if (!offer || !validReplyLanguage(language)) return false;
    offer.replyLanguage = language;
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
  snapshot(): OfferSnapshot { return { active: this.active.map(offer => ({ ...offer })), history: this.history.map(offer => ({ ...offer })), selectedId: this.selectedId, overflow: this.overflow }; }
}
