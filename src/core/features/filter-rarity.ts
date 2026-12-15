export const filterRarities = ['Normal', 'Magic', 'Rare', 'Unique'] as const;
export type FilterRarity = typeof filterRarities[number];
export type RaritySelection = { rarity: '' | FilterRarity; rarities?: FilterRarity[] };
export function selectedRarities(value: RaritySelection): FilterRarity[] {
  return value.rarities?.length ? filterRarities.filter(r => value.rarities!.includes(r)) : value.rarity ? [value.rarity] : [];
}
export function validRarities(value: unknown): boolean {
  return value === undefined || (Array.isArray(value) && value.length <= 4 && new Set(value).size === value.length && value.every(r => filterRarities.includes(r)));
}
export function rarityCondition(value: RaritySelection): string {
  const selected = selectedRarities(value);
  return selected.length ? 'Rarity ' + selected.join(' ') : '';
}
export function setRarities(value: RaritySelection, selected: FilterRarity[]): void {
  value.rarity = selected.length === 1 ? selected[0]! : '';
  value.rarities = selected.length > 1 ? [...selected] : undefined;
}
