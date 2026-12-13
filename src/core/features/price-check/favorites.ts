import { parseItemString, normalizeRarity } from './item-parser';
import { matchItemStats, validateSelectedStats, type SelectedStat } from '../market-api/stat-catalog';
import type { PriceSort, PriceOrder } from '../market-api/query';
import type { Lang } from '../../../shared/types';

export const favoriteSorts: PriceSort[] = ['price', 'rarity', 'ilvl', 'dps', 'pdps', 'edps', 'indexed'];
export type SavedSearch = { id: string; name: string; itemText: string; baseType: string; locale: Lang; filters: SelectedStat[]; league: string; status: 'any' | 'online' | 'onlineleague'; sort: PriceSort; order: PriceOrder; savedAt: number };
export type SavedSearchSummary = Pick<SavedSearch, 'id' | 'name' | 'baseType' | 'league' | 'status' | 'sort' | 'order'> & { filters: Array<{ label: string; min?: number; max?: number }>; sorts: PriceSort[] };
export type FavoritePatch = Pick<SavedSearch, 'name' | 'league' | 'sort' | 'order'>;
export type FavoriteResult = { ok: boolean; code: 'saved' | 'ready' | 'updated' | 'deleted' | 'invalid' | 'not-found' | 'stale' | 'busy' | 'disabled' | 'unsupported' | 'error' };
const text = (value: unknown, max: number): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= max && !/[\r\n\0]/.test(value);
export function validFavoritePatch(value: unknown): value is FavoritePatch {
  if (!value || typeof value !== 'object') return false;
  const patch = value as FavoritePatch;
  return text(patch.name, 80) && text(patch.league, 200) && favoriteSorts.includes(patch.sort) && ['asc', 'desc'].includes(patch.order);
}
export function restoreSavedSearch(saved: SavedSearch, rows = matchItemStats(parseItemString(saved.itemText))) {
  const filters = saved.filters.map(filter => {
    const row = rows.find(row => row.candidates.some(candidate => candidate.id === filter.id));
    if (!row) throw new Error('unsupported');
    return { ...filter, row: row.key };
  });
  return { text: saved.itemText, baseType: saved.baseType, league: saved.league, status: saved.status, sort: saved.sort, order: saved.order, rows, filters: validateSelectedStats(rows, filters) };
}
export function validateSavedSearch(value: unknown): SavedSearch {
  if (!value || typeof value !== 'object') throw new Error('Invalid saved search');
  const saved = value as SavedSearch;
  if (!validFavoritePatch(saved) || !text(saved.id, 100) || !/^[\w-]+$/.test(saved.id) || !text(saved.baseType, 250)
    || !['ru', 'en'].includes(saved.locale) || !['any', 'online', 'onlineleague'].includes(saved.status)
    || typeof saved.itemText !== 'string' || saved.itemText.length > 32768 || !saved.itemText.trim() || saved.itemText.includes('\0')
    || !Array.isArray(saved.filters) || saved.filters.length > 64 || !Number.isSafeInteger(saved.savedAt) || saved.savedAt < 0) throw new Error('Invalid saved search');
  const item = parseItemString(saved.itemText);
  if (item.locale !== saved.locale || item.itemClass === 'unknown') throw new Error('Invalid saved item');
  const ids = new Set<string>();
  const filters = saved.filters.map(filter => {
    if (!filter || !Number.isSafeInteger(filter.row) || filter.row < 0 || typeof filter.id !== 'string' || filter.id.length > 200 || !/^[a-z]+\.[a-zA-Z0-9_]+$/.test(filter.id) || ids.has(filter.id)) throw new Error('Invalid saved filter');
    ids.add(filter.id);
    const result: SelectedStat = { row: filter.row, id: filter.id };
    for (const bound of ['min', 'max'] as const) if (filter[bound] !== undefined) {
      if (typeof filter[bound] !== 'number' || !Number.isFinite(filter[bound]) || Math.abs(filter[bound]!) > 1e9) throw new Error('Invalid saved bound');
      result[bound] = filter[bound];
    }
    if (result.min !== undefined && result.max !== undefined && result.min > result.max) throw new Error('Invalid saved range');
    return result;
  });
  if (filters.filter(filter => !filter.id.startsWith('property.')).length > 10) throw new Error('Invalid saved filters');
  return { id: saved.id, name: saved.name.trim(), itemText: saved.itemText, baseType: saved.baseType.trim(), locale: saved.locale, filters, league: saved.league.trim(), status: saved.status, sort: saved.sort, order: saved.order, savedAt: saved.savedAt };
}
export function savedSearchSummary(saved: SavedSearch): SavedSearchSummary {
  const item = parseItemString(saved.itemText), rows = matchItemStats(item);
  const filters = saved.filters.map(filter => {
    const row = rows.find(row => row.candidates.some(candidate => candidate.id === filter.id));
    const candidate = row?.candidates.find(candidate => candidate.id === filter.id);
    return { label: candidate ? filter.id.startsWith('property.') ? row!.text.split(':')[0]!.replace(/^[+-]?\d+(?:[.,]\d+)?\s*|\s*[+-]?\d+(?:[.,]\d+)?\s*%?$/g, '') : candidate.text.replace(/#/g, '…') : '—',
      ...(filter.min !== undefined ? { min: filter.min } : {}), ...(filter.max !== undefined ? { max: filter.max } : {}) };
  });
  const sorts: PriceSort[] = ['price', ...(['normal', 'magic', 'rare', 'unique'].includes(normalizeRarity(item.rarity)) ? ['rarity' as const] : []), 'ilvl', ...(rows.some(row => row.computed && row.candidates.length) ? ['dps', 'pdps', 'edps'] as PriceSort[] : []), 'indexed'];
  return { id: saved.id, name: saved.name, baseType: saved.baseType, league: saved.league, status: saved.status, sort: saved.sort, order: saved.order, filters, sorts };
}
