import type { SelectedStat } from '../market-api/stat-catalog';
import { valuesForStatText } from '../market-api/stat-values';
export type ComparisonMetric = { id: string; label: string; values: number[] | null; template?: string; text?: string; allowTextMatch?: boolean };
export type ComparisonModifier = { id?: string; kind: string; text: string };
export type ComparisonItem = { title: string[]; rarity: string; metrics: ComparisonMetric[]; modifiers?: ComparisonModifier[] };
export type ComparisonRow = {
  id: string; label: string; own: number[] | null; found: number[] | null; delta: number[] | null;
  selected: boolean; status: 'ok' | 'missing' | 'ambiguous'; tone: 'better' | 'worse' | 'neutral';
};
const finite = (values: number[] | null): values is number[] => !!values && values.every(Number.isFinite);
const round = (value: number) => Math.round(value * 1e6) / 1e6 || 0;
function direction(id: string): 'higher' | 'lower' | 'neutral' {
  if (/^property\.(lvl|str|dex|int|reload_time)$/.test(id)) return 'lower';
  if (/^property\.(dps|pdps|edps|ar|ev|es|ward|spirit|block|aps|crit|quality|gem_level|gem_sockets|rune_sockets|total_augment_sockets)$/.test(id)) return 'higher';
  return 'neutral';
}
function resolveMetric(item: ComparisonItem, metric: ComparisonMetric): { values: number[] | null; ambiguous: boolean } {
  const direct = item.metrics.filter(entry => entry.id === metric.id);
  if (direct.length > 1) return { values: null, ambiguous: true };
  if (direct.length === 1 && finite(direct[0]!.values)) return { values: direct[0]!.values, ambiguous: false };
  if (!metric.template || metric.id.startsWith('property.')) return { values: null, ambiguous: false };
  const matches = (item.modifiers ?? []).filter(mod => mod.id === metric.id || !mod.id && metric.allowTextMatch && mod.kind === metric.id.split('.')[0])
    .map(mod => valuesForStatText(metric.template!, mod.text)).filter(finite);
  return { values: matches.length === 1 ? matches[0]! : null, ambiguous: matches.length > 1 };
}
export function compareItems(own: ComparisonItem, found: ComparisonItem, selected: SelectedStat[] = []): ComparisonRow[] {
  const ids = [...new Set([...own.metrics, ...found.metrics].map(metric => metric.id))];
  return ids.map(id => {
    const metric = own.metrics.find(entry => entry.id === id) ?? found.metrics.find(entry => entry.id === id)!;
    const left = resolveMetric(own, metric), right = resolveMetric(found, metric);
    const comparable = finite(left.values) && finite(right.values) && left.values.length === right.values.length;
    const difference = comparable ? right.values!.map((value, index) => round(value - left.values![index]!)) : null;
    const delta = finite(difference) ? difference : null;
    const preference = direction(id), sign = preference === 'lower' ? -1 : 1;
    const gains = delta?.map(value => value * sign) ?? [];
    const tone = preference !== 'neutral' && gains.some(value => value > 0) && gains.every(value => value >= 0) ? 'better'
      : preference !== 'neutral' && gains.some(value => value < 0) && gains.every(value => value <= 0) ? 'worse' : 'neutral';
    return { id, label: metric.label, own: left.values, found: right.values, delta, selected: selected.some(filter => filter.id === id),
      status: left.ambiguous || right.ambiguous ? 'ambiguous' : delta !== null ? 'ok' : 'missing', tone };
  });
}
