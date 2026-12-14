import type { Lang } from '../../../shared/types';
import type { ParsedItem } from '../price-check/item-parser';
import { propertyFilters } from '../price-check/item-properties';
import type { BaseCatalog } from './base-catalog';
import { bundledPseudoStats, validateSelectedStats, type ItemStatRow, type SelectedStat, type StatCatalog } from './stat-catalog';
import currencies from '../../../../data/currencies.json';
import categories from '../../../../data/item-categories.json';

export const marketCategories = categories;

export type MarketRarity = 'normal' | 'magic' | 'rare' | 'unique';
export type MarketFilter = { id: string; text: string; type: string; numeric: boolean };
export type MarketSearchDraft = {
  locale: Lang;
  league?: string;
  baseType: string;
  category?: string;
  rarity?: MarketRarity;
  status?: 'any' | 'online' | 'onlineleague';
  price?: { currency: string; min?: number; max?: number };
  match?: 'and' | 'count';
  minMatches?: number;
  filters: Array<{ id: string; min?: number; max?: number }>;
};

const properties: Record<string, readonly [ru: string, en: string]> = {
  ar: ['Броня', 'Armour'], ev: ['Уклонение', 'Evasion'], es: ['Энергетический щит', 'Energy Shield'],
  ward: ['Руническая защита', 'Runic Ward'], spirit: ['Дух', 'Spirit'], block: ['Шанс блока', 'Block Chance'],
  ilvl: ['Уровень предмета', 'Item Level'], quality: ['Качество', 'Quality'], lvl: ['Требуемый уровень', 'Required Level'],
  str: ['Требуемая сила', 'Required Strength'], dex: ['Требуемая ловкость', 'Required Dexterity'], int: ['Требуемый интеллект', 'Required Intelligence'],
  dps: ['УВС', 'DPS'], pdps: ['Физический УВС', 'Physical DPS'], edps: ['Стихийный УВС', 'Elemental DPS'],
  damage: ['Урон', 'Damage'], aps: ['Атак в секунду', 'Attacks per Second'], crit: ['Шанс критического удара', 'Critical Chance'],
  reload_time: ['Время перезарядки', 'Reload Time'], rune_sockets: ['Гнёзда рун', 'Rune Sockets'],
  total_augment_sockets: ['Гнёзда для усилителей', 'Total Augment Sockets'],
  gem_level: ['Уровень камня', 'Gem Level'], gem_sockets: ['Гнёзда поддержки', 'Support Sockets'],
  area_level: ['Уровень области', 'Area Level'], stack_size: ['Размер стопки', 'Stack Size'],
  map_tier: ['Уровень путевого камня', 'Waystone Tier'], map_packsize: ['Размер групп монстров', 'Pack Size'],
  map_iir: ['Редкость предметов в области', 'Area Item Rarity'], map_bonus: ['Шанс выпадения путевых камней', 'Waystone Drop Chance'],
  map_revives: ['Возрождения', 'Revives'],
};

export const marketRarities = ['normal', 'magic', 'rare', 'unique'] as const;
export function marketPropertyGroups(locale: Lang) {
  const index = locale === 'ru' ? 0 : 1;
  return ['type_filters', 'equipment_filters', 'req_filters', 'map_filters', 'misc_filters'].map(group => ({
    group, fields: Object.entries(propertyFilters).filter(([, [section]]) => section === group).map(([id]) => ({
      id: 'property.' + id, text: properties[id]?.[index] ?? id, type: 'property', numeric: true,
    })),
  }));
}
const normalized = (text: string) => text.normalize('NFC').trim().toLowerCase();

export function marketFilters(catalog: StatCatalog): MarketFilter[] {
  const builtIn = marketPropertyGroups(catalog.locale).flatMap(group => group.fields);
  return [...builtIn, ...[...bundledPseudoStats(catalog.locale), ...catalog.entries].map(entry => ({ ...entry, numeric: entry.text.includes('#') }))];
}

export function searchMarketCatalog(bases: BaseCatalog, stats: StatCatalog, query: string, kind: string): string[] | MarketFilter[] {
  const words = normalized(query).split(/\s+/u).filter(Boolean);
  const matches = (label: string) => words.every(word => normalized(label).includes(word));
  if (kind === 'base') return bases.types.filter(matches).slice(0, 40);
  return marketFilters(stats).filter(entry => (kind === 'all' || entry.type === kind) && matches(entry.text)).slice(0, 40);
}

export function prepareMarketSearch(draft: MarketSearchDraft, bases: BaseCatalog, stats: StatCatalog): {
  item: ParsedItem; rows: ItemStatRow[]; filters: SelectedStat[];
} {
  if (typeof draft.baseType !== 'string' || draft.locale !== bases.locale || draft.locale !== stats.locale ||
    (draft.category !== undefined && !marketCategories.some(entry => entry.id === draft.category)) ||
    (draft.rarity !== undefined && !marketRarities.includes(draft.rarity)) ||
    (draft.status !== undefined && !['any', 'online', 'onlineleague'].includes(draft.status)) ||
    (draft.match !== undefined && draft.match !== 'and' && draft.match !== 'count') ||
    !Array.isArray(draft.filters) || draft.filters.length > 64) throw new Error('Invalid market search');
  if (draft.price !== undefined) {
    const price = draft.price;
    if (!price || !currencies.entries.some(entry => entry.id === price.currency) ||
      [price.min, price.max].some(bound => bound !== undefined && (typeof bound !== 'number' || !Number.isFinite(bound) || bound < 0 || bound > 1e9)) ||
      (price.min === undefined && price.max === undefined) ||
      (price.min !== undefined && price.max !== undefined && price.min > price.max)) throw new Error('Invalid market price');
  }
  const baseType = draft.baseType.trim() ? bases.types.find(type => normalized(type) === normalized(draft.baseType)) : '';
  if (baseType === undefined || (!baseType && !draft.category && !draft.rarity && !draft.filters.length && !draft.price)) throw new Error('Unknown or empty market base');
  const catalog = new Map(marketFilters(stats).map(entry => [entry.id, entry]));
  const rows = draft.filters.map((filter, key): ItemStatRow => {
    const entry = catalog.get(filter?.id);
    if (!entry) throw new Error('Unknown market filter');
    return { key, text: entry.text, candidates: [{ ...entry, values: entry.numeric ? [0] : [] }] };
  });
  const filters = validateSelectedStats(rows, draft.filters.map((filter, row) => ({ ...filter, row })));
  if (draft.match === 'count' && (!Number.isInteger(draft.minMatches) || draft.minMatches! < 1 ||
    draft.minMatches! > filters.filter(filter => !filter.id.startsWith('property.')).length)) throw new Error('Invalid stat count');
  return { item: marketItem(draft.locale, baseType, draft.rarity), rows, filters };
}

export function marketItem(locale: Lang, baseType: string, rarity = ''): ParsedItem {
  return {
    locale, baseType, rarity, itemClass: 'market', name: null,
    ilvl: null, stackSize: null, properties: [], mods: [], groups: [], freeText: [], price: null, warnings: [], raw: '',
  };
}
