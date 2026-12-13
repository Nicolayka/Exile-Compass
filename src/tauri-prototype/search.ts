import { invoke } from '@tauri-apps/api/core';
import { TradeClient, type FetchLike } from '../core/features/market-api/client';
import { runPriceCheck } from '../core/features/price-check/price-check';
import { matchItemStats, validateSelectedStats, type SelectedStat } from '../core/features/market-api/stat-catalog';
import { parseItemString } from '../core/features/price-check/item-parser';
import { sourceItemView } from '../core/features/price-check/source-item-view';
import { formatPrice } from '../core/features/price-check/price-stats';
import type { PriceCheckView } from '../shared/ipc';
import type { Lang } from '../shared/types';
const clients = new Map<string, TradeClient>();
const nativeFetch: FetchLike = async (url, init) => {
  const result = await invoke<{ status: number; headers: Record<string, string>; body: unknown }>('trade_request', { url, method: init.method, body: init.body ?? null });
  return { status: result.status, headers: { get: key => result.headers[key.toLowerCase()] ?? null }, json: async () => result.body };
};
let version = 0;
export async function searchItem(text: string, league: string, selections: SelectedStat[] = []): Promise<PriceCheckView> {
  const item = parseItemString(text), rows = matchItemStats(item);
  const filters = validateSelectedStats(rows, selections);
  const key = item.locale + ':' + league;
  if (!clients.has(key)) clients.set(key, new TradeClient({ league, lang: item.locale, fetchImpl: nativeFetch }));
  const outcome = await runPriceCheck({ client: clients.get(key)!, readClipboard: () => text, now: Date.now, selectedStats: filters, maxListings: 8, status: 'online' });
  const view: PriceCheckView = { state: 'empty', checkId: key + ':' + text, searchVersion: ++version, ranAt: Date.now(), sourceItem: sourceItemView(item), modifiers: rows, selectedStats: filters, appliedStats: filters.length };
  if (outcome.kind === 'ok') { view.state = 'ok'; view.totalMatches = outcome.total; view.summaries = outcome.summaries; view.listings = outcome.listings.map(listing => ({ id: listing.id, amount: listing.price?.amount, currency: listing.price?.currency, price: formatPrice(listing.price?.amount ?? null, listing.price?.currency ?? null), account: listing.account?.name ?? null, online: listing.account?.online ?? false, tab: listing.tabName, column: listing.column, row: listing.row, tooltip: listing.item.tooltip })); }
  else if (outcome.kind === 'no-results') { view.state = 'no-results'; view.totalMatches = outcome.total; }
  else { view.state = 'error'; view.message = outcome.kind === 'error' ? outcome.message : outcome.kind; }
  return view;
}
export async function fetchLeagues(lang: Lang) { return invoke<Array<{ id: string; text: string; realm: string }>>('league_list', { lang }); }
