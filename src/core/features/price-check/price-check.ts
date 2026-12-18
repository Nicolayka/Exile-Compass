import { searchByRarity, fetchRarityPage, type PriceSearchResult, type PagedTradeClient } from './rarity-search';
import type { SelectedStat } from '../market-api/stat-catalog';
import type { BaseCatalog } from '../market-api/base-catalog';
import { buildSearchQuery, type BuildOptions, type PriceSort, type PriceOrder } from '../market-api/query';
import type { SearchBody, TradeListing } from '../market-api/types';
import { TradeApiError } from '../market-api/client';
import { priceStats, type PriceStats } from './price-stats';
import { parseItemString, type ParsedItem } from './item-parser';
import {questItemHint} from '../quest-items';
import { accountKey } from './search-tools';

export type PriceCheckClient = PagedTradeClient;

export type PriceCheckOutcome =
  | {kind:'quest-item';item:ParsedItem}
  | {
      kind: 'ok';
      search?: PriceSearchResult;
      page?: number;
      pages?: number;
      available?: number;
      total: number | null;
      item: ParsedItem;
      body: SearchBody;
      listings: TradeListing[];
      summaries: Array<{ currency: string; stats: PriceStats }>;
      stats: PriceStats;
      currency: string | null;
      unresolved: string[];
      assumptions: string[];
      tookMs: number;
    }
  | { kind: 'empty-clipboard' }
  | { kind: 'not-an-item'; preview: string }
  | { kind: 'no-results'; item: ParsedItem; body: SearchBody; total: number | null }
  | { kind: 'rate-limited'; retryAfterMs: number }
  | { kind: 'error'; where: 'search' | 'listings'; message: string };

export type PriceCheckOptions = {
  excludedAccounts?: string[];
  baseType?: string;
  cancelled?: () => boolean;
  page?: number;
  sort?: PriceSort;
  order?: PriceOrder;
  search?: PriceSearchResult;
  selectedStats?: SelectedStat[];
  catalog?: BaseCatalog;
  marketItem?: ParsedItem;
  rarity?: BuildOptions['rarity'];
  category?: BuildOptions['category'];
  price?: BuildOptions['price'];
  priceCurrency?: BuildOptions['priceCurrency'];
  statMatch?: BuildOptions['statMatch'];
  minStatMatches?: BuildOptions['minStatMatches'];
  marketBody?: SearchBody;
  client: PriceCheckClient;
  /** В Electron 45 чтение буфера асинхронное, поэтому разрешён и синхронный вариант — так ядро тестируется без Electron. */
  readClipboard: () => string | Promise<string>;
  now: () => number;
  /** Сколько объявлений забирать деталями. Больше — дороже по лимитам. */
  maxListings?: number;
  status?: 'any' | 'online' | 'onlineleague';
};

/**
 * Полный путь прайс-чека: буфер обмена → парсер → запрос → объявления → сводка (F-10…F-12).
 * Исключений не выбрасывает: любая ошибка превращается в вариант `PriceCheckOutcome`, чтобы панель
 * показала состояние, а не молча пропала.
 */
export async function runPriceCheck(options: PriceCheckOptions): Promise<PriceCheckOutcome> {
  const started = options.now();
  const text = options.marketItem ? '' : (await options.readClipboard()).trim();

  if (!options.marketItem && text === '') {
    return { kind: 'empty-clipboard' };
  }

  const item = options.marketItem ?? parseItemString(text, options.catalog);
  if (options.baseType) item.baseType = options.baseType;
  if(questItemHint(item))return {kind:'quest-item',item};
  if(options.statMatch==='count'&&options.selectedStats?.some(stat=>stat.alternativeIds?.length))return {kind:'error',where:'search',message:item.locale==='ru'?'Для объединённых вариантов свойств используйте поиск по всем выбранным свойствам.':'Use match-all for grouped modifier alternatives.'};
  if (item.itemClass === 'unknown' || item.baseType === 'unknown') {
    return { kind: 'not-an-item', preview: text.slice(0, 120) };
  }

  const built = options.marketBody ? {
    body: { ...options.marketBody, sort: options.sort ? { [options.sort]: options.order ?? 'asc' } : options.marketBody.sort },
    unresolved: [], assumptions: [],
  } : buildSearchQuery(item, { status: options.status ?? 'online', selectedStats: options.selectedStats, sort: options.sort,
    order: options.order, rarity: options.rarity, category: options.category, price: options.price, priceCurrency: options.priceCurrency, statMatch: options.statMatch, minStatMatches: options.minStatMatches });

  let search;
  try {
    search = options.search ?? (options.sort === 'rarity' ? await searchByRarity(options.client,built.body,item,options.order ?? 'asc',options.cancelled) : await options.client.search(built.body));
  } catch (error) {
    return mapError(error, 'search');
  }

  const size = Math.min(10, Math.max(1, Math.floor(options.maxListings ?? 10)));
  const pages = Math.ceil(search.result.length / size);
  const page = Math.min(Math.max(0, Math.floor(options.page ?? 0)), Math.max(0, pages - 1));
  const ids = search.result.slice(page * size, (page + 1) * size);
  if (ids.length === 0) {
    return { kind: 'no-results', item, body: built.body, total: search.total ?? null };
  }

  let listings: TradeListing[];
  try {
    listings = search.queryById ? await fetchRarityPage(options.client, search, ids, options.cancelled) : await options.client.listings(ids, search.id);
  } catch (error) {
    return mapError(error, 'listings');
  }

  const excluded = new Set((options.excludedAccounts ?? []).map(accountKey));
  listings = listings.filter(listing => !listing.account || !excluded.has(accountKey(listing.account.name)));
  const groups = new Map<string, number[]>();
  for (const { price } of listings) {
    if (!price || !price.currency || !Number.isFinite(price.amount) || price.amount < 0) continue;
    const amounts = groups.get(price.currency) ?? [];
    amounts.push(price.amount);
    groups.set(price.currency, amounts);
  }
  const summaries = [...groups].map(([currency, amounts]) => ({ currency, stats: priceStats(amounts) }));
  // Legacy summary is meaningful only when all priced listings use one currency.
  const single = summaries.length === 1 ? summaries[0] : undefined;

  return {
    kind: 'ok',
    search, page, pages, available: search.result.length,
    total: search.total ?? null,
    item,
    body: built.body,
    listings,
    summaries,
    stats: single?.stats ?? priceStats([]),
    currency: single?.currency ?? null,
    unresolved: built.unresolved,
    assumptions: built.assumptions,
    tookMs: options.now() - started,
  };
}

function mapError(error: unknown, where: 'search' | 'listings'): PriceCheckOutcome {
  if (error instanceof TradeApiError) {
    if (error.kind === 'rate') {
      return { kind: 'rate-limited', retryAfterMs: error.retryAfterMs ?? 5000 };
    }
    return { kind: 'error', where, message: `${error.kind}: ${error.message}` };
  }
  return { kind: 'error', where, message: (error as Error).message };
}
