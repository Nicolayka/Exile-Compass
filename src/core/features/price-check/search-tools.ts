import type { ItemStatRow, SelectedStat } from '../market-api/stat-catalog';
import { statCandidateForId, validateSelectedStats } from '../market-api/stat-catalog';

export type SearchTemplate = { id: string; name: string; itemClass: string; filters: Array<{ id: string; label: string; min?: number; max?: number }> };
export type SearchTools = { excluded: string[]; templates: SearchTemplate[] };
export type SearchToolsAction = { kind: 'exclude' | 'restore'; account: string } | { kind: 'save'; checkId: string; version: number; name: string; filters: SelectedStat[] } | { kind: 'delete'; id: string };
export const accountKey = (name: string) => name.trim().normalize('NFC').toLowerCase();
export function applySearchTemplate(template: SearchTemplate, rows: ItemStatRow[]) {
  const filters: SelectedStat[] = [], missing: string[] = [], used = new Set<number>();
  for (const saved of template.filters) {
    const matches = rows.filter(row => statCandidateForId(row, saved.id));
    if (matches.length !== 1 || used.has(matches[0]!.key)) { missing.push(saved.label); continue; }
    const filter: SelectedStat = { row: matches[0]!.key, id: saved.id, ...(saved.min !== undefined ? { min: saved.min } : {}), ...(saved.max !== undefined ? { max: saved.max } : {}) };
    try { const validated = validateSelectedStats(rows, [filter])[0]!; filters.push({ ...filter, id: validated.id }); used.add(filter.row); }
    catch { missing.push(saved.label); }
  }
  return { filters, missing };
}
