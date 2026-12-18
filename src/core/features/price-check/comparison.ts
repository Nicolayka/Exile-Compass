import type { SelectedStat } from '../market-api/stat-catalog';
import { valuesForStatText } from '../market-api/stat-values';
import type { ItemTooltip } from './tooltip';
export type ComparisonAffix = 'prefix' | 'suffix' | 'implicit';
type AffixDetails = { affix?: ComparisonAffix; tier?: number };
export type ComparisonMetric = { id: string; label: string; values: number[] | null; template?: string; text?: string; allowTextMatch?: boolean } & AffixDetails;
export type ComparisonModifier = { id?: string; kind: string; text: string } & AffixDetails;
export type ComparisonItem = { title: string[]; rarity: string; metrics: ComparisonMetric[]; modifiers?: ComparisonModifier[]; tooltip?: ItemTooltip };
export type ComparisonEntry = { id: string; item: ComparisonItem; seller?: string | null; whisperText?: string };
export type ComparisonRow = {
  id: string; label: string; own: number[] | null; found: number[] | null; delta: number[] | null;
  selected: boolean; status: 'ok' | 'missing' | 'ambiguous'; tone: 'better' | 'worse' | 'neutral';
  ownAffix?: ComparisonAffix; foundAffix?: ComparisonAffix;
  ownTier?: number; foundTier?: number;
  range: boolean;
};
const finite = (values: number[] | null): values is number[] => !!values && values.every(Number.isFinite);
const round = (value: number) => Math.round(value * 1e6) / 1e6 || 0;
const statGroup = /^(?:explicit|implicit|fractured|crafted|desecrated|enchant|rune|augment|sanctum|corrupted)\.(stat_\d+)$/u;
export function comparisonKey(id: string): string {
  return statGroup.exec(id)?.[1] ?? id;
}

function direction(id: string): 'higher' | 'lower' | 'neutral' {
  if (/^property\.(lvl|str|dex|int|reload_time)$/.test(id)) return 'lower';
  if (/^property\.(dps|pdps|edps|ar|ev|es|ward|spirit|block|aps|crit|quality|gem_level|gem_sockets|rune_sockets|total_augment_sockets)$/.test(id)) return 'higher';
  return 'neutral';
}
function resolveMetric(item: ComparisonItem, metric: ComparisonMetric): { values: number[] | null; ambiguous: boolean } & AffixDetails {
  const key = comparisonKey(metric.id);
  const direct = item.metrics.filter(entry => comparisonKey(entry.id) === key);
  if (direct.length > 1) return { values: null, ambiguous: true };
  const match = direct[0];
  if (match && finite(match.values)) return { values: match.values, ambiguous: false, affix: match.affix, tier: match.tier };
  if (!metric.template || metric.id.startsWith('property.')) return { values: null, ambiguous: false, affix: match?.affix, tier: match?.tier };
  const matches = (item.modifiers ?? []).filter(mod => mod.id ? comparisonKey(mod.id) === key
    : metric.allowTextMatch && mod.kind === metric.id.split('.')[0])
    .map(mod => ({ values: valuesForStatText(metric.template!, mod.text), affix: mod.affix, tier: mod.tier })).filter(mod => finite(mod.values));
  const only = matches.length === 1 ? matches[0] : undefined;
  return { values: only?.values ?? null, ambiguous: matches.length > 1, affix: only?.affix ?? match?.affix, tier: only?.tier ?? match?.tier };
}
export function compareItems(own: ComparisonItem, found: ComparisonItem, selected: SelectedStat[] = []): ComparisonRow[] {
  const metrics = new Map<string, ComparisonMetric>();
  for (const metric of [...own.metrics, ...found.metrics]) {
    const key = comparisonKey(metric.id);
    if (!metrics.has(key)) metrics.set(key, metric);
  }
  return [...metrics.values()].map(metric => {
    const { id } = metric;
    const left = resolveMetric(own, metric), right = resolveMetric(found, metric);
    const comparable = finite(left.values) && finite(right.values) && left.values.length === right.values.length;
    const difference = comparable ? right.values!.map((value, index) => round(value - left.values![index]!)) : null;
    const delta = finite(difference) ? difference : null;
    const preference = direction(id), sign = preference === 'lower' ? -1 : 1;
    const gains = delta?.map(value => value * sign) ?? [];
    const tone = preference !== 'neutral' && gains.some(value => value > 0) && gains.every(value => value >= 0) ? 'better'
      : preference !== 'neutral' && gains.some(value => value < 0) && gains.every(value => value <= 0) ? 'worse' : 'neutral';
    return { id, label: metric.label, own: left.values, found: right.values, delta, selected: selected.some(filter => comparisonKey(filter.id) === comparisonKey(id)),
      status: left.ambiguous || right.ambiguous ? 'ambiguous' : delta !== null ? 'ok' : 'missing', tone,
      ownAffix: left.affix, foundAffix: right.affix,
      ownTier: left.tier, foundTier: right.tier,
      range: /#\s*(?:to|до|[-–])\s*#/iu.test((metric.template ?? metric.label).replace(/…/gu, '#')) };
  });
}
