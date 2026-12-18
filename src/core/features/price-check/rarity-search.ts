import type { SearchBody, TradeListing } from '../market-api/types';
import { normalizeRarity, type ParsedItem } from './item-parser';
export type PriceSearchResult = { id: string; result: string[]; total?: number | null; queryById?: Record<string,string> };
export type PagedTradeClient = {
  search: (body: SearchBody) => Promise<PriceSearchResult>;
  listings: (ids: string[], queryId: string) => Promise<TradeListing[]>;
};
export async function searchByRarity(client: PagedTradeClient, body: SearchBody, item: ParsedItem, direction: 'asc'|'desc', cancelled?: () => boolean): Promise<PriceSearchResult> {
  const rarity = normalizeRarity(item.rarity);
  if (!['normal','magic','rare','unique'].includes(rarity)) return client.search(body);
  const typeFilters = body.query.filters?.type_filters as { filters?: { rarity?: { option?: string } } } | undefined;
  const requested = typeFilters?.filters?.rarity?.option;
  const kinds = requested && ['normal', 'magic', 'rare', 'unique'].includes(requested)
    ? [requested] : rarity === 'unique' ? ['unique'] : ['normal','magic','rare','unique'];
  if (direction === 'desc') kinds.reverse();
  const result: PriceSearchResult = { id:'rarity',result:[],total:0,queryById:{} };
  for (const kind of kinds) {
    if (cancelled?.()) throw new Error('Search cancelled');
    const query = structuredClone(body);
    query.sort = {price:'asc'};
    const filters = query.query.filters ??= {};
    const type = filters.type_filters as {filters:Record<string,unknown>} | undefined;
    filters.type_filters = {filters:{...(type?.filters ?? {}),rarity:{option:kind}}};
    const found = await client.search(query);
    result.result.push(...found.result);
    for (const id of found.result) result.queryById![id] = found.id;
    result.total = result.total === null || found.total == null ? null : result.total! + found.total;
  }
  return result;
}
export async function fetchRarityPage(client: PagedTradeClient, search: PriceSearchResult, ids: string[], cancelled?: () => boolean): Promise<TradeListing[]> {
  const groups = new Map<string,string[]>();
  for (const id of ids) { const query = search.queryById?.[id]; if (!query) throw new Error('Missing rarity query'); const group = groups.get(query) ?? [];group.push(id);groups.set(query,group); }
  const found: TradeListing[] = [];
  for (const [query,group] of groups) {
    if (cancelled?.()) throw new Error('Search cancelled');
    found.push(...await client.listings(group,query));
  }
  const positions = new Map(ids.map((id,index)=>[id,index]));
  return found.sort((a,b)=>(positions.get(a.id)??Infinity)-(positions.get(b.id)??Infinity));
}
