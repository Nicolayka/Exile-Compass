import catalog from '../../../data/chaos-modifiers';
export const chaosModifiers = catalog;
export type ChaosId = keyof typeof catalog;
export const chaosIds = Object.keys(catalog) as ChaosId[];
const normalize = (text: string) => text.toLowerCase().replace(/ё/gu, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export function recognizedChaos(lines: readonly string[]): ChaosId[] {
  const text = lines.map(normalize);
  return chaosIds.filter(id => catalog[id].name.some(name => text.includes(normalize(name))));
}
export function chaosRisk(id: ChaosId, rules: string): string[] {
  const text = normalize([...catalog[id].name, ...catalog[id].description].join(' '));
  return rules.split(/\r?\n/u).map(line => line.trim()).filter(line => line && text.includes(normalize(line)));
}
