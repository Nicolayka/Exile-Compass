import {tradeLanguages,localizedTrade,type TradeLanguage} from '../../platform/client-log/trade-languages';
export type ReplyLanguageMode='auto'|TradeLanguage;
export type ReplyLanguageHints={replyLanguage?:ReplyLanguageMode;detectedReplyLanguage?:TradeLanguage;requestLanguage?:TradeLanguage|null;sellerLanguage?:TradeLanguage};
export function validReplyLanguage(value:unknown):value is ReplyLanguageMode{return value==='auto'||tradeLanguages.includes(value as TradeLanguage);}
/** Generated trade templates identify neither the speaker nor their preferred reply language. */
export function offerReplyLanguage(offer:ReplyLanguageHints):TradeLanguage {
 if(offer.replyLanguage&&offer.replyLanguage!=='auto')return offer.replyLanguage;
 return offer.detectedReplyLanguage??'en';
}
export function sellerReplyLanguage(request:ReplyLanguageHints&{text?:string}):TradeLanguage {
 if(request.replyLanguage&&request.replyLanguage!=='auto')return request.replyLanguage;
 return request.detectedReplyLanguage??request.sellerLanguage??'en';
}
/** Conservative local hints from a peer's own words. Ambiguous acknowledgements keep the previous choice. */
export function detectConversationLanguage(text:string):TradeLanguage|null {
 if(!text||text.length>8192||localizedTrade(text)||/^(?:авто[ -]?ответ|auto[ -]?reply|automatic reply)/iu.test(text))return null;
 const value=text.toLocaleLowerCase().replace(/https?:\/\/\S+/gu,' ').replace(/@\S+/gu,' ');
 if(/[가-힣]/u.test(value))return 'ko';if(/[ぁ-んァ-ン]/u.test(value))return 'ja';if(/[ก-๙]/u.test(value))return 'th';
 if(/[\p{Script=Han}]/u.test(value))return /[謝這們請買賣來傳]/u.test(value)?'zh-TW':'zh-CN';
 const words=value.match(/[\p{L}]+/gu)??[];
 const has=(items:string[])=>words.some(w=>items.includes(w));
 if(has(['спасибо','привет','подожди','пожалуйста','можешь','могу','нужно','нужен','телепорт','портал','пригласи','покупаю','готов','сейчас','погоди','возьму','здравствуй']))return 'ru';
 if(has(['danke','bitte','kaufen','kannst','warten']))return 'de';
 if(has(['merci','bonjour','attendez','acheter','pouvez']))return 'fr';
 if(has(['gracias','hola','comprar','puedes','espera']))return 'es';
 if(has(['obrigado','obrigada','olá','voce','você','aguarde']))return 'pt';
 if(has(['thanks','thank','hello','teleport','please','waiting']))return 'en';
 const english=new Set(['i','you','can','could','would','have','dont','don','the','to','me','my','your','need','want','am','is','are','not','no','yes','it','for','will','with','buy']);
 return words.filter(w=>english.has(w)).length>=2?'en':null;
}
