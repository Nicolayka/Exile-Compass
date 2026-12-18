import type { Lang } from '../../../shared/types';
import { normalizeRarity, type ParsedItem, type ItemProperty } from './item-parser';
import { propertyKey, firstNumber, meanDamage, requirementProperties, weaponDamage } from './item-properties';
import { bundledStats, type ItemStatRow, type SelectedStat } from '../market-api/stat-catalog';
import { valuesForStatText } from '../market-api/stat-values';
import { buildTooltip, listingAffix, stripBilingual, type ItemTooltip, type TooltipLine } from './tooltip';
import type { ComparisonAffix, ComparisonItem, ComparisonMetric, ComparisonModifier } from './comparison';
import { sourceItemView } from './source-item-view';
const finite = (values: number[] | null): values is number[] => !!values && values.every(Number.isFinite);
const round = (value: number) => Math.round(value * 100) / 100;
const propertyLabel = (label: string) => label.split(':')[0]!.trim();

/** Keep the captured description, including non-searchable lines, for comparison previews. */
function copiedTooltip(item: ParsedItem, rows: ItemStatRow[]): ItemTooltip {
  const source = sourceItemView(item);
  const lines: TooltipLine[] = source.title.map((text, index) => ({ text, kind: index === source.title.length - 1 ? 'type' : 'name' }));
  if (item.itemClass) lines.push({ text: item.itemClass, kind: 'property' });
  const absorbed = new Set(rows.flatMap(row => row.contributions?.slice(1).map(part => part.lineIndex) ?? []));
  for (const line of source.lines ?? []) {
    if (line.separator || absorbed.has(line.lineIndex)) continue;
    const row = rows.find(row => row.lineIndex === line.lineIndex);
    const affix = row?.affix?.kind ?? (line.sourceKind === 'implicit' ? 'implicit' : undefined);
    const kind = /^(Требуется|Requires)\s*:/u.test(line.text) ? 'requirement'
      : /^(Дарует умение|Grants Skill)/u.test(line.text) ? 'skill'
      : row?.candidates.some(candidate => candidate.id.startsWith('property.')) ? 'property'
      : affix || row || line.sourceKind ? 'mod' : 'meta';
    lines.push({ text: row?.contributions ? row.text : line.text, kind, ...(affix ? { affix } : {}),
      ...(kind !== 'mod' && !row?.contributions && line.segments ? { segments: line.segments.map(segment => ({ ...segment, tone: segment.tone === 'normal' ? 'value' as const : segment.tone })) } : {}) });
  }
  const rarity = normalizeRarity(item.rarity);
  return { lines, frameType: rarity.charAt(0).toUpperCase() + rarity.slice(1), width: null, height: null, ...(source.sockets !== undefined ? { sockets: source.sockets } : {}) };
}

export function copiedComparison(item: ParsedItem, rows: ItemStatRow[], selected: SelectedStat[] = []): ComparisonItem {
  const metrics: ComparisonMetric[] = [];
  for (const row of rows) {
    const choice = selected.find(filter => filter.row === row.key)?.id ?? row.preferredId;
    const candidate = row.candidates.find(entry => entry.id === choice) ?? (row.candidates.length === 1 ? row.candidates[0] : undefined);
    if (!candidate) continue;
    const label = candidate.id.startsWith('property.')
      ? propertyLabel(row.text).replace(/\s*[+-]?\d+(?:[.,]\d+)?\s*%?\s*$/u, '').trim()
      : candidate.text.replace(/#/g, '…');
    metrics.push({ id: candidate.id, label, values: finite(candidate.values) ? [...candidate.values] : null, template: candidate.text, text: row.text,
      allowTextMatch: row.candidates.filter(entry => entry.type === candidate.type).length === 1,
      affix: row.affix?.kind ?? (row.sourceKind === 'implicit' ? 'implicit' : undefined), tier: row.affix?.tier ?? undefined });
  }
  return { title: sourceItemView(item).title, rarity: normalizeRarity(item.rarity), metrics, tooltip: copiedTooltip(item, rows) };
}

/** Builds comparison data from the fetch response already in memory; no additional API requests. */
export function listingComparison(item: Record<string, any>, lang: Lang): ComparisonItem {
  const metrics: ComparisonMetric[] = [];
  const properties: ItemProperty[] = [];
  const valueText = (values: unknown) => Array.isArray(values) ? values.map(pair => Array.isArray(pair) ? String(pair[0]) : '').filter(Boolean).join(', ') : '';
  const addProperty = (id: string, label: string, value: number | undefined) => {
    if (value !== undefined && Number.isFinite(value)) metrics.push({ id: 'property.' + id, label, values: [value] });
  };
  for (const property of Array.isArray(item.properties) ? item.properties : []) {
    if (!property || typeof property.name !== 'string') continue;
    const label = stripBilingual(property.name, lang), value = stripBilingual(valueText(property.values), lang);
    properties.push({ label, value, flags: [] });
    const key = propertyKey(label);
    if (key) addProperty(key, label, key === 'damage' ? meanDamage(value) : firstNumber(value));
  }
  for (const requirement of Array.isArray(item.requirements) ? item.requirements : []) {
    if (!requirement || typeof requirement.name !== 'string') continue;
    const label = stripBilingual(requirement.name, lang), value = valueText(requirement.values);
    for (const part of requirementProperties(label + ' ' + value)) addProperty(part.key, label, part.value);
  }
  if (typeof item.ilvl === 'number') addProperty('ilvl', lang === 'ru' ? 'Уровень предмета' : 'Item Level', item.ilvl);
  const damage = weaponDamage({ properties });
  if (damage) for (const [index, key] of ['dps', 'pdps', 'edps'].entries()) {
    const labels = lang === 'ru' ? ['УВС', 'Физический УВС', 'Стихийный УВС'] : ['DPS', 'Physical DPS', 'Elemental DPS'];
    addProperty(key!, labels[index]!, round(damage[key as 'dps' | 'pdps' | 'edps']));
  }
  const rarity = normalizeRarity(String(item.rarity ?? item.frameTypeId ?? ''));
  if (rarity === 'gem' && Array.isArray(item.sockets) && item.sockets.length <= 5) addProperty('gem_sockets', lang === 'ru' ? 'Гнёзда поддержки' : 'Support sockets', item.sockets.length);
  const modifiers: ComparisonModifier[] = [];
  const catalog = new Map(bundledStats(lang).entries.map(entry => [entry.id, entry]));
  for (const [field, kind] of [['implicitMods', 'implicit'], ['explicitMods', 'explicit'], ['craftedMods', 'crafted'], ['fracturedMods', 'fractured'], ['desecratedMods', 'desecrated'], ['enchantMods', 'enchant'], ['grantedSkills', 'skill']] as const) {
    for (const mod of Array.isArray(item[field]) ? item[field] : []) {
      const description = typeof mod === 'string' ? mod : typeof mod?.description === 'string' ? mod.description
        : field === 'grantedSkills' && mod?.values ? `${mod.name ?? (lang === 'ru' ? 'Дарует умение' : 'Grants Skill')}: ${valueText(mod.values)}` : '';
      if (!description) continue;
      const text = stripBilingual(description, lang);
      const hash = typeof mod?.hash === 'string' ? mod.hash.replace(/^stat\./, '') : undefined;
      const id = hash && /^[a-z]+\.[a-zA-Z0-9_]+$/.test(hash) ? hash : undefined;
      const details = listingAffix(Array.isArray(mod?.mods) ? mod.mods : []);
      const affix: ComparisonAffix | undefined = kind === 'implicit' ? 'implicit' : details?.kind;
      const tier = kind === 'implicit' ? undefined : details?.tier;
      modifiers.push({ id, kind, text, affix, tier });
      const entry = id && catalog.get(id);
      if (entry) metrics.push({ id: entry.id, label: entry.text.replace(/#/g, '…'), template: entry.text, text, values: valuesForStatText(entry.text, text), affix, tier });
    }
  }
  const title = [item.name, item.typeLine ?? item.baseType].filter((value): value is string => typeof value === 'string' && !!value.trim()).map(text => stripBilingual(text, lang));
  const tooltip = buildTooltip(item, null, lang);
  tooltip.frameType ??= rarity.charAt(0).toUpperCase() + rarity.slice(1);
  return { title, rarity, metrics, modifiers, tooltip };
}
