import ru from '../../../../data/item-bases.ru.json';
import en from '../../../../data/item-bases.en.json';
import type { Lang } from '../../../shared/types';
export type BaseCatalog = { locale: Lang; updatedAt: number; types: string[]; groups?: Array<{ id: string; types: string[] }> };
const normalized = (value: string) => value.normalize('NFC').replace(/\s+/gu, ' ').trim().toLowerCase();
const indexes = new WeakMap<BaseCatalog, Array<{ type: string; key: string; groups: string[] }>>();
const classGroups: Record<string, string> = {};
for (const [group, names] of Object.entries({
  accessory: ['Кольца', 'Амулеты', 'Пояса', 'Rings', 'Amulets', 'Belts'],
  armour: ['Нательные доспехи', 'Шлемы', 'Перчатки', 'Сапоги', 'Щиты', 'Фокусы', 'Body Armours', 'Helmets', 'Gloves', 'Boots', 'Shields', 'Foci'],
  weapon: ['Жезлы', 'Скипетры', 'Талисманы', 'Wands', 'Sceptres', 'Talismans'],
  flask: ['Флаконы жизни', 'Флаконы маны', 'Обереги', 'Life Flasks', 'Mana Flasks', 'Charms'],
  jewel: ['Самоцветы', 'Jewels'],
})) for (const name of names) classGroups[name] = group;

export function parseBaseCatalog(payload: unknown, locale: Lang, updatedAt: number): BaseCatalog {
  const result = (payload as { result?: unknown })?.result;
  if (!Array.isArray(result)) throw new Error('Invalid item catalog');
  const types = new Set<string>();
  const groups: NonNullable<BaseCatalog['groups']> = [];
  for (const group of result) {
    if (!Array.isArray(group?.entries)) continue;
    const groupTypes = new Set<string>();
    for (const entry of group.entries) {
      if (typeof entry?.type === 'string' && entry.type.trim() && entry.type.length <= 300 && !entry.name && !entry.flags?.unique) { types.add(entry.type.trim()); groupTypes.add(entry.type.trim()); }
    }
    if (typeof group.id === 'string' && groupTypes.size) groups.push({ id: group.id, types: [...groupTypes] });
  }
  if (!types.size || types.size > 50000) throw new Error('Empty or oversized item catalog');
  return { locale, updatedAt, types: [...types], ...(groups.length ? { groups } : {}) };
}
export function bundledCatalog(locale: Lang): BaseCatalog { return bundled[locale]; }
const bundled: Record<Lang, BaseCatalog> = {
  ru: { locale: 'ru', updatedAt: Date.parse(ru.retrievedOn + 'T00:00:00Z'), types: ru.groups.flatMap(group => group.types), groups: ru.groups },
  en: { locale: 'en', updatedAt: Date.parse(en.retrievedOn + 'T00:00:00Z'), types: en.groups.flatMap(group => group.types), groups: en.groups },
};
/** Exact words only. Nested shorter bases lose to the containing base; disjoint matches are ambiguous. */
export function resolveBaseType(title: string, catalog: BaseCatalog, itemClass?: string): string | null {
  let index = indexes.get(catalog);
  if (!index) {
    const memberships = new Map<string, string[]>();
    for (const group of catalog.groups ?? []) for (const type of group.types) memberships.set(type, [...(memberships.get(type) ?? []), group.id]);
    index = catalog.types.map(type => ({ type, key: normalized(type), groups: memberships.get(type) ?? [] }));
    indexes.set(catalog, index);
  }
  if (itemClass && catalog.groups?.length) {
    const category = classGroups[itemClass];
    index = index.filter(entry => category ? entry.groups.includes(category) : entry.groups.some(group => group !== 'gem' && group !== 'currency'));
  }
  const text = normalized(title);
  const exact = index.find(entry => entry.key === text);
  if (exact) return exact.type;
  const matches: Array<{ type: string; start: number; end: number }> = [];
  for (const entry of index) {
    let from = 0;
    while (from <= text.length - entry.key.length) {
      const start = text.indexOf(entry.key, from);
      if (start < 0) break;
      const end = start + entry.key.length;
      if ((start === 0 || text[start - 1] === ' ') && (end === text.length || text[end] === ' ')) matches.push({ type: entry.type, start, end });
      from = start + 1;
    }
  }
  const maximal = matches.filter(match => !matches.some(other => other !== match && other.start <= match.start && other.end >= match.end && other.end - other.start > match.end - match.start));
  const candidates = [...new Set(maximal.map(match => match.type))];
  return candidates.length === 1 ? candidates[0]! : null;
}
