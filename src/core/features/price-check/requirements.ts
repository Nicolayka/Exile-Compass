export type CharacterStats = { level: number | null; strength: number | null; dexterity: number | null; intelligence: number | null };
export const emptyCharacterStats = (): CharacterStats => ({ level: null, strength: null, dexterity: null, intelligence: null });
export function validCharacterStats(value: unknown): value is CharacterStats {
  if (!value || typeof value !== 'object') return false;
  return Object.keys(emptyCharacterStats()).every(key => {
    const n = (value as Record<string, unknown>)[key];
    return n === null || typeof n === 'number' && Number.isInteger(n) && n >= (key === 'level' ? 1 : 0) && n <= (key === 'level' ? 100 : 20000);
  });
}
function statKey(label: string): keyof CharacterStats | null {
  const value = label.toLowerCase();
  if (/^(level|уров)/.test(value)) return 'level';
  if (/^(str|сил)/.test(value)) return 'strength';
  if (/^(dex|лов)/.test(value)) return 'dexterity';
  if (/^(int|инт)/.test(value)) return 'intelligence';
  return null;
}
/** Retain game-provided unmet annotations; compare only explicitly supplied character values. */
export function highlightRequirements<T extends string>(segments: Array<{ text: string; tone: T }>, stats?: CharacterStats): Array<{ text: string; tone: T | 'unmet' }> {
  if (!stats) return segments;
  const text = segments.map(segment => segment.text).join('');
  const chars: Array<{ text: string; tone: T | 'unmet' }> = segments.flatMap(segment => segment.text.split('').map(text => ({ text, tone: segment.tone })));
  const labels = 'Intelligence|Dexterity|Strength|Level|Int|Dex|Str|Интеллект(?:а)?|Ловкость|Ловкости|Сила|Силы|Уровень|Инт|Ловк|Сил';
  const expression = new RegExp('(' + labels + ')\\s*:?\\s*(\\d+)|(\\d+)\\s*(' + labels + ')', 'giu');
  for (const match of text.matchAll(expression)) {
    const label = match[1] ?? match[4]!; const value = match[2] ?? match[3]!;
    const key = statKey(label); if (!key || stats[key] === null || stats[key]! >= Number(value)) continue;
    const start = match.index! + (match[2] ? match[0].lastIndexOf(value) : 0);
    for (let index = start; index < start + value.length; index++) chars[index]!.tone = 'unmet';
  }
  const result: Array<{ text: string; tone: T | 'unmet' }> = [];
  for (const char of chars) { const last = result.at(-1); if (last?.tone === char.tone) last.text += char.text; else result.push({ ...char }); }
  return result;
}
