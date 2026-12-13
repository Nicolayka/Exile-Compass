import { parseClientLine } from './line';
/**
 * Разбор строки входящего торгового запроса из лога клиента (F-20).
 *
 * Формат подтверждён реальной строкой от 13.12.2026 (ник покупателя замаскирован):
 *
 *   2026-12-13 00:31:08 23292281 3ef23181 [INFO Client 13712] @От кого ***: Здравствуйте,
 *   хочу купить у вас Прохладный Гремящий скипетр за 999 exalted в лиге Conquerors of Wraeclast
 *   (секция "~price 10 exalted"; позиция: 1 столбец, 1 ряд)
 *
 * Английский вариант не подтверждён: шаблон для него добавляется отдельной строкой в PATTERNS,
 * а не догадкой.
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
};

const PATTERNS: RegExp[] = [
  /^@От кого\s+(.+?):\s+.*?купить у вас\s+(.+?)\s+за\s+(\d+(?:[.,]\d+)?)\s+(\S+)\s+в лиге\s+(.+?)\s*\(секция\s+"([^"]+)"\s*;\s*позиция:\s*(\d+)\s+столбец,\s*(\d+)\s+ряд\)/,
];

export function parseTradeRequest(line: string): TradeRequestEvent | null {
  if (line.length > 8192) return null;
  for (const pattern of PATTERNS) {
    const match = pattern.exec(parseClientLine(line)?.message ?? line);
    if (!match) {
      continue;
    }

    const [, buyer, item, amount, currency, league, section, column, row] = match;
    if (!buyer || !item || !amount || !currency || !league || !section) {
      continue;
    }

    if (buyer.length > 120 || item.length > 512 || section.length > 200 || league.length > 200 || currency.length > 40) continue;
    const col = Number(column);
    const rowNumber = Number(row);
    const price = Number(amount.replace(',', '.'));
    if (!Number.isSafeInteger(col) || !Number.isSafeInteger(rowNumber) || col < 1 || rowNumber < 1 || col > 1000 || rowNumber > 1000 || !Number.isFinite(price) || price <= 0) continue;

    return {
      buyer: buyer.trim().replace(/^<[^>]+>\s*/, ''),
      item: item.trim(),
      amount: price,
      currency: currency.trim(),
      league: league.trim(),
      section: section.trim(),
      column: col,
      row: rowNumber,
      raw: line,
    };
  }

  return null;
}

/**
 * Отличает запрос на покупку от прочих строк канала торговли. Быстрая проверка перед полным разбором:
 * шаблон дорогой, а сообщений в логе много.
 */
export function looksLikeTradeRequest(line: string): boolean {
  return line.includes('@От кого') || line.includes('секция "') || line.includes('позиция:');
}
