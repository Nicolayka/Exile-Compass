import { corruptedProperty, propertyFilters } from '../price-check/item-properties';
import type { SelectedStat } from './stat-catalog';
import { normalizeRarity, type ItemMod, type ParsedItem } from '../price-check/item-parser';
import type { QueryBuildResult, SearchBody } from './types';

export type StatResolver = (mod: ItemMod, item: ParsedItem) => string | null;

/** Base-only default: matching catalog entries never enables filters without user selection. */
export const noStats: StatResolver = () => null;

export type PriceSort = 'price' | 'ilvl' | 'dps' | 'pdps' | 'edps' | 'indexed' | 'rarity';
export type PriceOrder = 'asc' | 'desc';
export type BuildOptions = {
  sort?: PriceSort;
  order?: PriceOrder;
  status?: 'any' | 'online' | 'onlineleague';
  selectedStats?: SelectedStat[];
  resolver?: StatResolver;
  maxStats?: number;
  /** Валюта прайс-фильтра. Подтверждена живым запросом как `exalted` для этой лиги. */
  priceCurrency?: string;
  collapse?: boolean;
  price?: { min?: number; max?: number };
  rarity?: 'normal' | 'magic' | 'rare' | 'unique';
  category?: string;
  statMatch?: 'and' | 'count';
  minStatMatches?: number;
};

/**
 * Сборка тела поиска из разобранного предмета (F-11).
 *
 * Base/name selection and explicit user-selected stat IDs with optional bounds.
 * Without selected filters the default remains base-only; unknown modifiers are never guessed.
 */
export function buildSearchQuery(item: ParsedItem, options: BuildOptions = {}): QueryBuildResult {
  const resolver = options.resolver ?? noStats;
  const maxStats = options.maxStats ?? 10;
  const assumptions: string[] = [];
  const unresolved: string[] = [];

  const filters: NonNullable<NonNullable<SearchBody['query']['stats']>[number]['filters']> = [];
  for (const mod of item.mods) {
    const id = resolver(mod, item);
    if (!id) {
      unresolved.push(mod.text);
      continue;
    }
    if (filters.length >= maxStats) {
      unresolved.push(mod.text);
      continue;
    }
    const min = mod.value ?? mod.min;
    filters.push({ id, value: min === null ? undefined : { min }, disabled: false });
  }

  if (options.selectedStats !== undefined) {
    filters.length = 0;
    for (const selected of options.selectedStats.filter(filter => !filter.id.startsWith('property.'))) filters.push({ id: selected.id, ...(selected.min !== undefined || selected.max !== undefined ? { value: { ...(selected.min !== undefined ? { min: selected.min } : {}), ...(selected.max !== undefined ? { max: selected.max } : {}) } } : {}), disabled: false });
  }

  const query: SearchBody['query'] = {
    status: { option: options.status ?? 'any' },
    ...(item.baseType ? { type: item.baseType } : {}),
  };

  // Живая проверка 13.12.2026: `name` вместе с `type` сайт отвергает как «Unknown item name» (HTTP 400, code 2).
  // Поле name уместно только для уникальных предметов, где имя и есть то, что ищут.
  if (item.name && normalizeRarity(item.rarity) === 'unique') {
    query.name = item.name;
  } else if (item.name) {
    assumptions.push(`имя «${item.name}» в запрос не попало: для редкости «${item.rarity}» сайт принимает только type`);
  }
  if (filters.length > 0) {
    query.stats = [options.statMatch === 'count'
      ? { type: 'count', filters, disabled: false, value: { min: options.minStatMatches ?? 1 } }
      : { type: 'and', filters, disabled: false }];
  }
  if (options.selectedStats?.length) {
    const alternatives = options.selectedStats.flatMap(selected => {
      return selected.alternativeIds?.length ? [{ selected, ids: selected.alternativeIds }] : [];
    });
    if(alternatives.length && options.statMatch==='count')throw new Error('Alternative stat IDs cannot be counted independently');
    if (alternatives.length) {
      const ids = new Set(alternatives.map(entry => entry.selected.id));
      const ordinary = filters.filter(filter => !ids.has(filter.id));
      query.stats = [
        ...(ordinary.length ? [{ type: 'and' as const, filters: ordinary, disabled: false }] : []),
        ...alternatives.map(({ selected, ids }) => ({ type: 'count' as const, value: { min: 1 }, disabled: false,
          filters: ids.map(id => ({ id, disabled: false, ...(selected.min !== undefined || selected.max !== undefined ? { value: { min: selected.min, max: selected.max } } : {}) })) })),
      ];
    }
  }

  const tradeFilters: Record<string, unknown> = {
    sale_type: { option: 'any' },
    collapse: { option: String(options.collapse ?? true) },
  };
  if (options.price) {
    tradeFilters.price = { option: options.priceCurrency ?? 'exalted', ...options.price };
  }
  query.filters = { trade_filters: { filters: tradeFilters } };
  if (options.category || options.rarity) query.filters.type_filters = { filters: {
    ...(options.category ? { category: { option: options.category } } : {}),
    ...(options.rarity ? { rarity: { option: options.rarity } } : {}),
  } };
  for (const selected of options.selectedStats ?? []) {
    if (!selected.id.startsWith('property.') || selected.kind === 'base-skill') continue;
    const mapping = selected.id === corruptedProperty ? ['misc_filters', 'corrupted'] as const : propertyFilters[selected.id.slice(9)];
    if (!mapping) throw new Error('Unsupported item property');
    const [group, field] = mapping;
    const target = query.filters[group] as { filters: Record<string, unknown> } | undefined;
    const value = selected.id === corruptedProperty ? { option: 'true' } : { ...(selected.min !== undefined ? { min: selected.min } : {}), ...(selected.max !== undefined ? { max: selected.max } : {}) };
    if (target) target.filters[field] = value; else query.filters[group] = { filters: { [field]: value } };
  }

  if (item.rarity.toLowerCase() === 'currency' || item.rarity.toLowerCase() === 'валюта') {
    assumptions.push('для валюты подтверждённой формы пакетного запроса нет — ищем только по базовому типу');
  }

  return { body: { query, sort: options.sort === 'rarity' ? { price: 'asc' } : { [options.sort ?? 'price']: options.order ?? 'asc' } }, unresolved, assumptions };
}
