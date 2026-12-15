export type RiskCombination = { name: string; terms: string[] };
export function validRiskCombinations(value: unknown): value is RiskCombination[] {
  return Array.isArray(value) && value.length <= 30 && value.every(r => r && typeof r.name === 'string' && !!r.name.trim() && r.name.length <= 100 && Array.isArray(r.terms) && r.terms.length >= 2 && r.terms.length <= 6 && r.terms.every((t: unknown) => typeof t === 'string' && !!t.trim() && t.length <= 120));
}
const normalize = (s: string) => s.toLowerCase().replace(/ё/gu,'е').replace(/\s+/gu,' ').trim();
export function combinedRisks(lines: readonly string[], rules: readonly RiskCombination[]) {
  return rules.flatMap(rule => {
    const groups = rule.terms.map(term => lines.filter(line => normalize(line).includes(normalize(term))));
    return groups.every(group => group.length) ? [{ name: rule.name, lines: [...new Set(groups.flat())] }] : [];
  });
}
