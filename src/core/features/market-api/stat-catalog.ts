import { propertyKey, firstNumber, meanDamage, requirementProperties, weaponDamage, isWeapon, propertyFilters } from '../price-check/item-properties';
import { copiedGemSockets } from '../price-check/gem-sockets';
import { normalizeRarity, type ItemModGroup } from '../price-check/item-parser';
import { itemSourceKinds, type ItemSourceKind } from '../price-check/item-sources';
import { itemTextSegments, type ItemTextSegment } from '../price-check/item-text';
import ru from '../../../../data/item-stats.ru.json';
import en from '../../../../data/item-stats.en.json';
import type { Lang } from '../../../shared/types';
import type { ParsedItem } from '../price-check/item-parser';
import { stripBilingual } from '../price-check/tooltip';
export type StatEntry = { id: string; text: string; type: string };
export type StatCatalog = { locale: Lang; updatedAt: number; entries: StatEntry[] };
export type StatCandidate = StatEntry & { values: number[] };
export type ItemStatRow = { key: number; text: string; candidates: StatCandidate[]; propertyIndex?: number; lineIndex?: number; preferredId?: string; segments?: ItemTextSegment[]; sourceKind?: ItemSourceKind; affix?: ItemModGroup; computed?: boolean };
export type SelectedStat = { row: number; id: string; min?: number; max?: number; kind?: 'item-level' | 'gem-sockets' | 'property' | 'base-skill' };
const normalized = (text: string) => text.normalize('NFC').replace(/\s+/gu, ' ').trim().toLowerCase();
const snapshots = { ru, en };
const bundled = new Map<Lang, StatCatalog>();
export function parseStatCatalog(payload: unknown, locale: Lang, updatedAt: number): StatCatalog {
  const groups = (payload as { result?: unknown })?.result;
  if (!Array.isArray(groups)) throw new Error('Invalid stat catalog');
  const entries = new Map<string, StatEntry>();
  for (const group of groups) for (const entry of Array.isArray(group?.entries) ? group.entries : []) {
    if (typeof entry?.id !== 'string' || typeof entry.text !== 'string' || !entry.text.trim() || entry.text.length > 5000 || !/^[a-z]+\.[a-zA-Z0-9_]+$/.test(entry.id) || entry.option) continue;
    if (entry.id.startsWith('pseudo.') || entry.id.startsWith('property.')) continue;
    entries.set(entry.id, { id: entry.id, text: stripBilingual(entry.text, locale), type: typeof entry.type === 'string' ? entry.type : entry.id.split('.')[0] });
  }
  if (!entries.size || entries.size > 50000) throw new Error('Empty or oversized stat catalog');
  return { locale, updatedAt, entries: [...entries.values()] };
}
export function bundledStats(locale: Lang): StatCatalog {
  if (!bundled.has(locale)) {
    const source = snapshots[locale];
    bundled.set(locale, parseStatCatalog({ result: source.groups }, locale, Date.parse(source.retrievedOn + 'T00:00:00Z')));
  }
  return bundled.get(locale)!;
}
type Pattern = { entry: StatEntry; pattern?: RegExp };
const compiled = new WeakMap<StatCatalog, Map<string, Pattern[]>>();
const shape = (text: string) => text.replace(/\+#/g, '#').replace(/[+-]?\d+(?:[.,]\d+)?/g, '#');
function patterns(catalog: StatCatalog) {
  let result = compiled.get(catalog);
  if (!result) {
    result = new Map();
    for (const entry of catalog.entries) {
      const key = shape(normalized(entry.text));
      const bucket = result.get(key) ?? []; bucket.push({ entry }); result.set(key, bucket);
    }
    compiled.set(catalog, result);
  }
  return result;
}
function compile(template: string): RegExp {
  let expression = '', start = 0;
  for (let index = 0; index < template.length; index++) if (template[index] === '#') {
    let literal = template.slice(start, index);
    if (literal.endsWith('+')) literal = literal.slice(0, -1);
    expression += literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([+-]?\\d+(?:[.,]\\d+)?)';
    start = index + 1;
  }
  expression += template.slice(start).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('^' + expression + '$', 'u');
}
export function matchItemStats(item: ParsedItem, catalog: StatCatalog = bundledStats(item.locale)): ItemStatRow[] {
  if (catalog.locale !== item.locale) catalog = bundledStats(item.locale);
  const index = patterns(catalog);
  type Source = { text: string; known: boolean; propertyIndex?: number; level?: boolean; explicitGroup?: boolean; property?: string; value?: number; affix?: ItemModGroup; requirement?: boolean };
  const properties: Source[] = item.properties.flatMap((property, propertyIndex): Source[] => {
    if (/^(Требуется|Requires)$/iu.test(property.label)) return requirementProperties(property.value).map(part => ({ text: part.text, known: true, propertyIndex, property: part.key, value: part.value, requirement: true }));
    const key = propertyKey(property.label);
    return [{ text: `${property.label}: ${property.value}`, known: true, propertyIndex, property: key, value: key === 'damage' ? meanDamage(property.value) : firstNumber(property.value), level: key === 'ilvl' }];
  });
  const sources: Source[] = [...properties, ...item.mods.map(mod => ({ text: mod.text, known: true, explicitGroup: !!mod.group, ...(mod.group ? { affix: mod.group } : {}) })), ...item.freeText.map(text => ({ text, known: false }))];
  const original = item.raw.split(/\r?\n/).map(line => normalized(line));
  const sourceKinds = itemSourceKinds(item.raw);
  const bodyStart = original.findIndex(line => /^-{4,}$/.test(line));
  const usedLines = new Set<number>(); const rows: ItemStatRow[] = [];
  for (const source of sources) {
    const segments = itemTextSegments(source.text);
    const displayText = segments.map(segment => segment.text).join('');
    const clean = normalized(displayText.replace(/(?<=\d)\(\s*[+-]?\d+(?:[.,]\d+)?\s*[-–]\s*[+-]?\d+(?:[.,]\d+)?\s*\)/g, ''));
    let candidates: StatCandidate[] = [];
    if (source.property && source.value !== undefined) candidates.push({ id: 'property.' + source.property, text: source.text, type: source.level ? 'item-level' : 'property', values: [source.value] });
    for (const candidate of source.property ? [] : index.get(shape(clean)) ?? []) {
      const { entry } = candidate;
      candidate.pattern ??= compile(normalized(entry.text));
      const match = candidate.pattern.exec(clean);
      if (match) candidates.push({ ...entry, values: match.slice(1).map(value => Number(value.replace(',', '.'))) });
    }
    if (!candidates.length && /^(Дарует умение|Grants Skill):/iu.test(source.text) && !/(?:\d+\s*уровня|Level\s*\d+)/iu.test(source.text)) candidates.push({ id: 'property.base_skill_' + source.propertyIndex, text: source.text, type: 'base-skill', values: [] });
    if (!source.known && !candidates.length) continue;
    const lineIndex = original.findIndex((line, index) => index > bodyStart && (source.requirement || !usedLines.has(index)) && (source.propertyIndex !== undefined
      ? line.startsWith(normalized(item.properties[source.propertyIndex]!.label) + ':') : line === normalized(source.text)));
    if (lineIndex >= 0) usedLines.add(lineIndex);
    const sourceKind = sourceKinds.get(lineIndex);
    if (sourceKind === 'implicit') candidates = candidates.filter(candidate => candidate.type === 'implicit');
    const explicit = candidates.filter(candidate => candidate.type === 'explicit');
    const preferred = candidates.length === 1 ? candidates[0] : explicit.length === 1 && (source.explicitGroup || candidates.every(candidate => ['explicit', 'fractured', 'crafted', 'desecrated'].includes(candidate.type) && candidate.id.split('.').slice(1).join('.') === explicit[0]!.id.split('.').slice(1).join('.'))) ? explicit[0] : undefined;
    rows.push({ key: rows.length, text: displayText, segments, sourceKind, candidates, ...(source.affix ? { affix: source.affix } : {}), ...(preferred ? { preferredId: preferred.id } : {}), ...(lineIndex >= 0 ? { lineIndex } : {}), ...(source.propertyIndex !== undefined ? { propertyIndex: source.propertyIndex } : {}) });
  }
  if (isWeapon(item)) {
    const damage = weaponDamage(item);
    const labels = item.locale === 'ru' ? ['УВС', 'Физический УВС', 'Стихийный УВС'] : ['DPS', 'Physical DPS', 'Elemental DPS'];
    for (const [position, key] of ['dps', 'pdps', 'edps'].entries()) {
      const value = damage ? Math.round(damage[key as 'dps' | 'pdps' | 'edps'] * 100) / 100 : undefined;
      const text = labels[position] + ': ' + (value === undefined ? '—' : value);
      rows.push({ key: rows.length, text, computed: true, lineIndex: -3 + position,
        candidates: value === undefined ? [] : [{ id: 'property.' + key, type: 'property', text: labels[position]!, values: [value] }],
        ...(value === undefined ? {} : { preferredId: 'property.' + key }) });
    }
  }
  if (normalizeRarity(item.rarity) === 'gem' && !/support|поддерж/i.test(item.itemClass)) {
    const count = copiedGemSockets(item.raw);
    const lineIndex = item.raw.split(/\r?\n/).findIndex(line => /^(?:Sockets|Support Gem Sockets|Гн[её]зда|Гн[её]зда поддержки)\s*:/iu.test(line));
    const text = item.locale === 'ru' ? 'Гнёзда поддержки' : 'Support sockets';
    rows.push({ key: rows.length, text: count === undefined ? text + (item.locale === 'ru' ? ' (поиск)' : ' (search)') : text + ': ' + count,
      ...(lineIndex >= 0 ? { lineIndex } : {}), preferredId: 'property.gem_sockets',
      candidates: [{ id: 'property.gem_sockets', text, type: 'gem-sockets', values: [count ?? 2] }] });
  }
  rows.sort((a, b) => (a.lineIndex ?? Infinity) - (b.lineIndex ?? Infinity));
  return rows.map((row, key) => ({ ...row, key }));
}
/** Validate against this item's candidates; renderer never supplies arbitrary API filters. */
export function validateSelectedStats(rows: ItemStatRow[], raw: unknown): SelectedStat[] {
  if (!Array.isArray(raw) || raw.length > 64) throw new Error('Invalid stat filters');
  if (raw.filter(selection => typeof selection?.id === 'string' && !selection.id.startsWith('property.')).length > 10) throw new Error('Too many modifiers');
  const seen = new Set<string>();
  return raw.map(selection => {
    if (!selection || !Number.isInteger(selection.row) || typeof selection.id !== 'string') throw new Error('Invalid stat filter');
    const candidate = rows.find(row => row.key === selection.row)?.candidates.find(candidate => candidate.id === selection.id);
    if (!candidate || seen.has(selection.id)) throw new Error('Unknown or duplicate stat filter');
    seen.add(selection.id);
    const result: SelectedStat = { row: selection.row, id: selection.id, ...(candidate.type === 'base-skill' ? { kind: 'base-skill' as const } : candidate.id === 'property.ilvl' ? { kind: 'item-level' as const } : candidate.id === 'property.gem_sockets' ? { kind: 'gem-sockets' as const } : candidate.id.startsWith('property.') && propertyFilters[candidate.id.slice(9)] ? { kind: 'property' as const } : {}) };
    for (const bound of ['min', 'max'] as const) if (selection[bound] !== undefined) {
      if (candidate.values.length !== 1 || typeof selection[bound] !== 'number' || !Number.isFinite(selection[bound]) || Math.abs(selection[bound]) > 1e9) throw new Error('Invalid stat range');
      if (candidate.id.startsWith('property.') && selection[bound] < 0) throw new Error('Invalid property range');
      if ((candidate.type === 'skill' || /^property\.(ilvl|gem_level|lvl|area_level|map_tier)$/.test(candidate.id)) && (!Number.isInteger(selection[bound]) || selection[bound] < 1)) throw new Error('Invalid level range');
      if (candidate.type === 'gem-sockets' && (!Number.isInteger(selection[bound]) || selection[bound] < 0 || selection[bound] > 5)) throw new Error('Invalid support socket count');
      result[bound] = selection[bound];
    }
    if (result.min !== undefined && result.max !== undefined && result.min > result.max) throw new Error('Invalid stat range');
    if ((result.kind === 'item-level' || result.kind === 'gem-sockets' || result.kind === 'property') && result.min === undefined && result.max === undefined) throw new Error('An item level bound is required');
    return result;
  });
}
