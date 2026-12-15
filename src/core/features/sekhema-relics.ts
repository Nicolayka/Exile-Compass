import { parseItemString } from './price-check/item-parser';
import { itemTextSegments } from './price-check/item-text';

export type SavedRelic = { title: string; mods: string[]; width?: number; height?: number };

const normalized = (value: string) => value.toLocaleLowerCase().replace(/ё/gu, 'е').trim();
const bounded = (value: unknown, size: number): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= size;

export function validRelics(value: unknown): value is SavedRelic[] {
  return Array.isArray(value) && value.length <= 100 && value.every(relic => relic &&
    bounded(relic.title, 180) && [relic.width, relic.height].every(n => n === undefined || (Number.isInteger(n) && n >= 1 && n <= 8)) && Array.isArray(relic.mods) &&
    relic.mods.length > 0 && relic.mods.length <= 20 && relic.mods.every((mod: unknown) => bounded(mod, 300)));
}

export function readRelic(text: string): SavedRelic | null {
  if (!text || text.length > 24_000) return null;
  const item = parseItemString(text);
  if (!/^(?:relics?|реликвии|реликвия)$/iu.test(item.itemClass)) return null;
  const mods = [...new Set([...item.mods.map(mod => mod.text), ...item.freeText.filter(line => /^\d+(?:[.,]\d+)?%\s/u.test(line))]
    .map(mod => itemTextSegments(mod).map(segment => segment.text).join('')))];
  const relic = { title: [item.name, item.baseType].filter(Boolean).join(' / '), mods };
  return validRelics([relic]) ? relic : null;
}

export function matchesRelic(relic: SavedRelic, search: string): boolean {
  const searchable = normalized([relic.title, ...relic.mods].join(' '));
  return normalized(search).split(/\s+/u).every(term => searchable.includes(term));
}
