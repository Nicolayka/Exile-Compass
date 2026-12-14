import type { SavedRelic } from './sekhema-relics';

export type RelicSet = { name: string; relics: SavedRelic[] };
export function validRelicSets(value: unknown): value is RelicSet[] {
  return Array.isArray(value) && value.length <= 20 && value.every(set => set &&
    typeof set.name === 'string' && set.name.trim().length > 0 && set.name.length <= 80 &&
    Array.isArray(set.relics) && set.relics.length <= 100 && set.relics.every((relic: SavedRelic) =>
      relic && typeof relic.title === 'string' && relic.title.length <= 180 && Array.isArray(relic.mods) &&
      relic.mods.length <= 20 && relic.mods.every(mod => typeof mod === 'string' && mod.length <= 300)));
}
export function relicTotals(relics: readonly SavedRelic[]) {
  const totals = new Map<string, { text: string; value: number | null }>();
  for (const relic of relics) for (const mod of relic.mods) {
    const clean = mod.replace(/(?<=\d)\([^)]*\)/gu, '');
    const numbers = [...clean.matchAll(/[+-]?\d+(?:[.,]\d+)?/gu)];
    const numeric = numbers.length === 1;
    const text = numeric ? clean.replace(/[+-]?\d+(?:[.,]\d+)?/u, '#') : clean;
    const key = text.toLowerCase().replace(/ё/gu, 'е').replace(/\s+/gu, ' ').trim();
    const previous = totals.get(key);
    totals.set(key, { text, value: numeric ? (previous?.value ?? 0) + Number(numbers[0]![0].replace(',', '.')) : null });
  }
  return totals;
}
