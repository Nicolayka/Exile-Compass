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

const PATTERNS: Array<{ language: Lang; pattern: RegExp }> = [
  { language: 'ru', pattern: /^.*?купить у вас\s+(.+?)\s+за\s+(\d+(?:[.,]\d+)?)\s+(\S+)\s+в лиге\s+(.+?)\s*\(секция\s+"([^"]+)"\s*;\s*позиция:\s*(\d+)\s+столбец,\s*(\d+)\s+ряд\)/i },
  { language: 'en', pattern: /^(?:Hi|Hello),?\s+I would like to buy your\s+(.+?)\s+listed for\s+(\d+(?:[.,]\d+)?)\s+(\S+)\s+in\s+(.+?)\s*\(stash tab\s+"([^"]+)"\s*;\s*position:\s*left\s+(\d+),\s*top\s+(\d+)\)/i },
];

export function parseTradeRequest(line: string): TradeRequestEvent | null {
  if (line.length > 8192) return null;
  const incoming = /^@(?:От кого|From)\s+([^:\r\n]+):\s+([^\r\n]+)$/i.exec(parseClientLine(line)?.message ?? line);
  if (!incoming) return null;
  const buyer = incoming[1]!.trim().replace(/^<[^>]+>\s*/, '');
  if (!buyer || buyer.length > 120 || /[\r\n\t/@]/.test(buyer)) return null;
  for (const { language, pattern } of PATTERNS) {
    const match = pattern.exec(incoming[2]!);
    if (!match) {
      continue;
    }

    const [, item, amount, currency, league, section, column, row] = match;
    if (!buyer || !item || !amount || !currency || !league || !section) {
      continue;
    }

    if (buyer.length > 120 || item.length > 512 || section.length > 200 || league.length > 200 || currency.length > 40) continue;
    const col = Number(column);
    const rowNumber = Number(row);
    const price = Number(amount.replace(',', '.'));
    if (!Number.isSafeInteger(col) || !Number.isSafeInteger(rowNumber) || col < 1 || rowNumber < 1 || col > 1000 || rowNumber > 1000 || !Number.isFinite(price) || price <= 0) continue;

    return {
      buyer,
      item: item.trim(),
      amount: price,
      currency: currency.trim(),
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
