import { gunzipSync } from 'node:zlib';
import type { Lang } from '../../../shared/types';
import type { SearchBody } from './types';
import { marketCategories, marketFilters, marketRarities, type MarketFilter, type MarketSearchDraft } from './manual-search';
import type { StatCatalog } from './stat-catalog';
import { propertyFilters } from '../price-check/item-properties';

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

export type ImportedMarketFields = Omit<MarketSearchDraft, 'locale' | 'filters'> & {
  filters: Array<MarketFilter & { min?: number; max?: number }>;
};

function bounds(value: unknown): { min?: number; max?: number } {
  if (!record(value)) return {};
  const { min, max } = value;
  return {
    ...(typeof min === 'number' && Number.isFinite(min) ? { min } : {}),
    ...(typeof max === 'number' && Number.isFinite(max) ? { max } : {}),
  };
}

export function importedMarketFields(body: SearchBody, league: string, catalog: StatCatalog): ImportedMarketFields {
  const { query } = body;
  const sections = query.filters;
  const section = (key: string) => {
    const entry = sections?.[key];
    return record(entry) && !entry.disabled && record(entry.filters) ? entry.filters : {};
  };
  const categoryFilter = section('type_filters').category;
  const category = record(categoryFilter) ? marketCategories.find(value => value.id === categoryFilter.option)?.id : undefined;
  const rarity = marketRarities.find(value => {
    const filter = section('type_filters').rarity;
    return record(filter) && filter.option === value;
  });
  const price = section('trade_filters').price;
  const filtersById = new Map(marketFilters(catalog).map(filter => [filter.id, filter]));
  const filters: ImportedMarketFields['filters'] = [];
  for (const [id, [group, key]] of Object.entries(propertyFilters)) {
    const range = bounds(section(group)[key]);
    const filter = filtersById.get('property.' + id);
    if (filter && (range.min !== undefined || range.max !== undefined)) filters.push({ ...filter, ...range });
  }
  const groups = query.stats?.filter(group => !group.disabled && group.filters.length > 0) ?? [];
  const group = groups.length === 1 ? groups[0] : undefined;
  if (group?.type === 'and' || group?.type === 'count') {
    for (const stat of group.filters) {
      if (!record(stat) || stat.disabled || typeof stat.id !== 'string') continue;
      if (record(stat.value) && Object.keys(stat.value).some(key => key !== 'min' && key !== 'max')) continue;
      const filter = filtersById.get(stat.id);
      if (filter && !filters.some(entry => entry.id === filter.id)) filters.push({ ...filter, ...bounds(stat.value) });
    }
  }
  return {
    league, baseType: query.type ?? '', category, rarity, status: query.status.option, filters,
    price: record(price) && typeof price.option === 'string' ? { currency: price.option, ...bounds(price) } : undefined,
    match: group?.type === 'count' ? 'count' : 'and', minMatches: bounds(group?.value).min,
  };
}

export function marketQueryBody(decoded: unknown): SearchBody {
  if (!record(decoded)) throw new Error('Invalid trade query');
  const query = decoded.query ?? decoded;
  if (!record(query) || !record(query.status) || !['any', 'online', 'onlineleague'].includes(String(query.status.option))
    || (query.stats !== undefined && (!Array.isArray(query.stats) || !query.stats.every(group => record(group) && Array.isArray(group.filters))))
    || (query.filters !== undefined && !record(query.filters))
    || (query.type !== undefined && (typeof query.type !== 'string' || query.type.length > 300))) throw new Error('Invalid trade query');
  const sort = decoded.query && record(decoded.sort) ? decoded.sort : { price: 'asc' };
  if (!Object.values(sort).every(direction => direction === 'asc' || direction === 'desc')) throw new Error('Invalid trade sort');
  return { query, sort } as SearchBody;
}

export function parseMarketLink(link: string): { league: string; locale: Lang } & ({ body: SearchBody } | { id: string }) {
  if (typeof link !== 'string' || link.length > 20000) throw new Error('Invalid trade link');
  const url = new URL(link.trim());
  if (!['https://www.pathofexile.com', 'https://ru.pathofexile.com'].includes(url.origin)
    || url.username || url.password || url.search || url.hash) throw new Error('Invalid trade origin');
  const path = /^\/trade2\/search\/poe2\/([^/]+)\/([A-Za-z0-9_-]+)\/?$/u.exec(url.pathname);
  if (!path) throw new Error('Unsupported trade link');
  const league = decodeURIComponent(path[1]!);
  const token = path[2]!;
  if (!league.trim() || league.length > 200 || /[\x00-\x1f\x7f/\\]/u.test(league)) throw new Error('Invalid league');
  const locale: Lang = url.hostname === 'ru.pathofexile.com' ? 'ru' : 'en';
  if (!token.startsWith('H4sI')) {
    if (token.length > 64) throw new Error('Invalid search ID');
    return { league, locale, id: token };
  }
  const decoded: unknown = JSON.parse(gunzipSync(Buffer.from(token, 'base64url'), { maxOutputLength: 65536 }).toString('utf8'));
  return { league, locale, body: marketQueryBody(decoded) };
}
