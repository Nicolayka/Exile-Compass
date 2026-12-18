import type {WhisperResult} from '../price-check/whisper';
import { offerReplyLanguage, validReplyLanguage, type ReplyLanguageMode } from './reply-language';
import { OfferBook } from './book';
import { offerReply, replyActions, type OfferAction, type ReplyAction } from './actions';
import type { QuickReplyTemplate } from './quick-replies';

export type OfferActionResult = { ok: boolean; code: 'sent' | 'focus-lost' | 'invalid' | 'updated' | 'not-found' | 'busy' | 'error'; text?: string };
export class OfferController {
  private busy = new Set<string>();
  constructor(private readonly book: OfferBook, private readonly dependencies: {
    sendReply: (text:string)=>Promise<WhisperResult>;
    templates: () => QuickReplyTemplate[];
    now: () => number;
  }) {}
  async perform(id: string, action: OfferAction, language?: ReplyLanguageMode): Promise<OfferActionResult> {
    if (this.busy.has(id)) return { ok: false, code: 'busy' };
    if (action === 'reply-language') {
      if (!validReplyLanguage(language)) return { ok: false, code: 'error' };
      return this.book.setReplyLanguage(id, language) ? { ok: true, code: 'updated' } : { ok: false, code: 'not-found' };
    }
    if (!this.book.get(id)) return { ok: false, code: 'not-found' };
    if (language !== undefined) return { ok: false, code: 'error' };
    if (action === 'select') { this.book.select(id); return { ok: true, code: 'updated' }; }
    if (action === 'dismiss') { this.book.close(id, 'dismissed', this.dependencies.now()); return { ok: true, code: 'updated' }; }
    if (!replyActions.includes(action as ReplyAction)) return { ok: false, code: 'error' };
    this.busy.add(id);
    try {
      const offer = this.book.get(id)!;
      const text = offerReply(offer, action, offerReplyLanguage(offer), this.dependencies.templates());
      const delivered=await this.dependencies.sendReply(text);
      if(!delivered.ok)return{ok:false,code:delivered.code==='focus-lost'||delivered.code==='busy'||delivered.code==='invalid'?delivered.code:'error'};
      if (action === 'sold') this.book.close(id, 'sold', this.dependencies.now());
      return { ok: true, code: 'sent' };
    } catch { return { ok: false, code: 'error' }; }
    finally { this.busy.delete(id); }
  }
}
