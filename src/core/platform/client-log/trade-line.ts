import { parseClientLine } from './line';
import type { Lang } from '../../../shared/types';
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
  currency: string;
  league: string;
  /** Имя секции тайника продавца — совпадает с listing.stash.name из API сайта торговли. */
  section: string;
  /** Отсчёт от 1, как в логе. В ответе API тот же адрес приходит нулевым (x:0 ↔ «1 столбец»). */
  column: number;
  row: number;
  raw: string;
  requestLanguage?: Lang | null;
};

type TradePrice = Pick<TradeRequestEvent, 'item' | 'amount' | 'currency'>;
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

function parseWhisper(line: string, direction: 'sent' | 'received'): { player: string; text: string } | null {
  if (line.length > 8192) return null;
  const parsed = parseClientLine(line);
  if (parsed && parsed.level !== 'INFO') return null;
  const pattern = direction === 'sent' ? /^@(?:Кому|To)\s+([^:\r\n]+):\s+([^\r\n]+)$/iu
    : /^@(?:От кого|From)\s+([^:\r\n]+):\s+([^\r\n]+)$/iu;
  const match = pattern.exec(parsed?.message ?? line);
  if (!match) return null;
  const player = match[1]!.trim().replace(/^<[^>]+>\s*/u, '');
  const text = match[2]!.trim();
  return player && player.length <= 120 && !/[\r\n\t/@]/u.test(player) && text ? { player, text } : null;
}

const PATTERNS: Array<{ language: Lang; pattern: RegExp }> = [
  { language: 'ru', pattern: /^.*?купить у вас\s+(.+?)\s+за\s+(\d+(?:[.,]\d+)?)\s+(\S+)\s+в лиге\s+(.+?)\s*\(секция\s+"([^"]+)"\s*;\s*позиция:\s*(\d+)\s+столбец,\s*(\d+)\s+ряд\)/i },
  { language: 'en', pattern: /^(?:Hi|Hello),?\s+I would like to buy your\s+(.+?)\s+listed for\s+(\d+(?:[.,]\d+)?)\s+(\S+)\s+in\s+(.+?)\s*\(stash tab\s+"([^"]+)"\s*;\s*position:\s*left\s+(\d+),\s*top\s+(\d+)\)/i },
];

const TRADE_WITHOUT_COORDINATES = [
  /^(?:Hi|Hello),?\s+I would like to buy your\s+(.+?)\s+listed for\s+(\d+(?:[.,]\d+)?)\s+(\S+)\s+in\s+.+$/iu,
  /^(?:Здравствуйте|Привет),?\s+хочу купить у вас\s+(.+?)\s+за\s+(\d+(?:[.,]\d+)?)\s+(\S+)\s+в лиге\s+.+$/iu,
];

function priceFromMatch(match: RegExpExecArray): TradePrice | null {
  const [, item, amount, currency] = match;
  if (!item || item.length > 512 || !amount || !currency || currency.length > 40) return null;
  const price = Number(amount.replace(',', '.'));
  return Number.isFinite(price) && price > 0 ? { item: item.trim(), amount: price, currency } : null;
}

function parseTradePrice(text: string): TradePrice | null {
  for (const pattern of [...PATTERNS.map(entry => entry.pattern), ...TRADE_WITHOUT_COORDINATES]) {
    const match = pattern.exec(text);
    if (match) return priceFromMatch(match);
  }
  return null;
}

export function parseTradeRequest(line: string): TradeRequestEvent | null {
  const incoming = parseWhisper(line, 'received');
  if (!incoming) return null;
  const buyer = incoming.player;
  for (const { language, pattern } of PATTERNS) {
    const match = pattern.exec(incoming.text);
    if (!match) {
      continue;
    }

    const [, , , , league, section, column, row] = match;
    const price = priceFromMatch(match);
    if (!price || !league || !section || section.length > 200 || league.length > 200) continue;
    const col = Number(column);
    const rowNumber = Number(row);
    if (!Number.isSafeInteger(col) || !Number.isSafeInteger(rowNumber) || col < 1 || rowNumber < 1 || col > 1000 || rowNumber > 1000) continue;

    return {
      buyer,
      ...price,
      league: league.trim(),
      section: section.trim(),
      column: col,
      row: rowNumber,
      raw: line,
      requestLanguage: language,
    };
  }

  return null;
}

/**
 * Отличает запрос на покупку от прочих строк канала торговли. Быстрая проверка перед полным разбором:
 * шаблон дорогой, а сообщений в логе много.
 */
export function looksLikeTradeRequest(line: string): boolean {
  return /@(?:От кого|From)\s/i.test(line);
}
