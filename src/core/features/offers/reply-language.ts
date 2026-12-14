import type { Lang } from '../../../shared/types';

export type ReplyLanguageMode = 'auto' | Lang;
export function validReplyLanguage(value: unknown): value is ReplyLanguageMode {
  return value === 'auto' || value === 'ru' || value === 'en';
}
/** Request text is a language hint, not the buyer's client language. */
export function offerReplyLanguage(offer: { requestLanguage?: Lang | null; replyLanguage?: ReplyLanguageMode }): Lang {
  if (offer.replyLanguage === 'ru' || offer.replyLanguage === 'en') return offer.replyLanguage;
  return offer.requestLanguage === 'ru' ? 'ru' : 'en';
}

export function sellerReplyLanguage(request: { sellerLanguage?: Lang; text: string }): Lang {
  if (request.sellerLanguage) return request.sellerLanguage;
  return /купить у вас/iu.test(request.text) ? 'ru' : 'en';
}
