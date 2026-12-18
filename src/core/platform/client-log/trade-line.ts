import { parseClientLine } from './line';
import {localizedTrade,incomingWhisperPrefixes,outgoingWhisperPrefixes,type TradeLanguage} from './trade-languages';
/**
 * Разбор строки входящего торгового запроса из лога клиента (F-20).
 *
 * Формат подтверждён реальной строкой от 13.12.2026 (ник покупателя замаскирован):
 *
 *   2026-12-13 00:31:08 23292281 3ef23181 [INFO Client 13712] @От кого ***: Здравствуйте,
 *   хочу купить у вас Прохладный Гремящий скипетр за 999 exalted в лиге Conquerors of Wraeclast
 *   (секция "~price 10 exalted"; позиция: 1 столбец, 1 ряд)
 *
 * Язык текста запроса определяется отдельно от локализованного префикса входящего сообщения.
 * Язык игры покупателя в журнале не передаётся.
 */

export type TradeRequestEvent = {
  buyer: string;
  /** Название предмета так, как его видит покупатель, включая префикс качества. */
  item: string;
  amount: number;
  /** Amount/currency are not supplied by this whisper; zero is not a quoted price. */
  priceUnspecified?: true;
  currency: string;
  league: string;
  /** Имя секции тайника продавца — совпадает с listing.stash.name из API сайта торговли. */
  section: string;
  /** Отсчёт от 1, как в логе. В ответе API тот же адрес приходит нулевым (x:0 ↔ «1 столбец»). */
  column: number;
  row: number;
  raw: string;
  requestLanguage?: TradeLanguage | null;
};

type TradePrice = Pick<TradeRequestEvent, 'item' | 'amount' | 'currency' | 'requestLanguage' | 'priceUnspecified'>;
export type SentWhisperEvent = TradePrice & { recipient: string; text: string };
export type ReceivedWhisperEvent = TradePrice & { sender: string };

export function parseSentWhisper(line: string): SentWhisperEvent | null {
  const whisper = parseWhisper(line, 'sent');
  const price = whisper && parseTradePrice(whisper.text);
  return whisper && price ? { ...price, recipient: whisper.player, text: whisper.text } : null;
}

export function parseReceivedWhisper(line: string): ReceivedWhisperEvent | null {
  const whisper = parseWhisper(line, 'received');
  const price = whisper && parseTradePrice(whisper.text);
  return whisper && price ? { ...price, sender: whisper.player } : null;
}

export function parseWhisper(line: string, direction: 'sent' | 'received'): { player: string; text: string } | null {
  if (line.length > 8192) return null;
  const parsed = parseClientLine(line);
  if (parsed && parsed.level !== 'INFO') return null;
  const pattern = new RegExp('^@(?:'+(direction==='sent'?outgoingWhisperPrefixes:incomingWhisperPrefixes)+')\\s+([^:\\r\\n]+):\\s+([^\\r\\n]+)$','iu');
  const match = pattern.exec(parsed?.message ?? line);
  if (!match) return null;
  const player = match[1]!.trim().replace(/^<[^>]+>\s*/u, '');
  const text = match[2]!.trim();
  return player && player.length <= 120 && !/[\r\n\t/@]/u.test(player) && text ? { player, text } : null;
}

function parseTradePrice(text:string):TradePrice|null {
 const match=localizedTrade(text);if(!match)return null;
 if(!match.amount&&!match.currency){
  const location=match.location;
  if(!location?.section||location.section.length>200||match.item.length>512||match.league.length>200||/\s(?:listed for|(?:not\s+)?priced at|за)\s/iu.test(match.item)||
    ![Number(location.column),Number(location.row)].every(n=>Number.isSafeInteger(n)&&n>=1&&n<=1000))return null;
  return {item:match.item,amount:0,currency:'',priceUnspecified:true,requestLanguage:match.language};
 }
 const amount=Number(match.amount.replace(',','.'));
 if(!Number.isFinite(amount)||amount<=0||match.item.length>512||match.currency.length>40)return null;
 return {item:match.item,amount,currency:match.currency,requestLanguage:match.language};
}
export function parseTradeRequest(line:string):TradeRequestEvent|null {
 const incoming=parseWhisper(line,'received');if(!incoming)return null;
 const match=localizedTrade(incoming.text),price=parseTradePrice(incoming.text),location=match?.location;
 if(!match||!price||!location||match.league.length>200||!location.section||location.section.length>200)return null;
 const column=Number(location.column),row=Number(location.row);
 if(!Number.isSafeInteger(column)||!Number.isSafeInteger(row)||column<1||row<1||column>1000||row>1000)return null;
 return {buyer:incoming.player,...price,league:match.league,section:location.section.trim(),column,row,raw:line};
}

/**
 * Отличает запрос на покупку от прочих строк канала торговли. Быстрая проверка перед полным разбором:
 * шаблон дорогой, а сообщений в логе много.
 */
export function looksLikeTradeRequest(line: string): boolean {
  return new RegExp('@(?:'+incomingWhisperPrefixes+')\\s','iu').test(line);
}
