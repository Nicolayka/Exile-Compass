import {tradeLanguages,localizedTrade,type TradeLanguage} from '../../platform/client-log/trade-languages';
export type ReplyLanguageMode='auto'|TradeLanguage;
export function validReplyLanguage(value:unknown):value is ReplyLanguageMode{return value==='auto'||tradeLanguages.includes(value as TradeLanguage);}
/** Request language is a hint, not proof of the sender's game language. */
export function offerReplyLanguage(offer:{requestLanguage?:TradeLanguage|null;replyLanguage?:ReplyLanguageMode}):TradeLanguage {
 if(offer.replyLanguage&&offer.replyLanguage!=='auto')return offer.replyLanguage;
 return offer.requestLanguage??'en';
}
export function sellerReplyLanguage(request:{sellerLanguage?:TradeLanguage;requestLanguage?:TradeLanguage|null;text:string}):TradeLanguage {
 return request.sellerLanguage??request.requestLanguage??localizedTrade(request.text)?.language??'en';
}
