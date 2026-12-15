import {parseMinimapIcon,type MinimapIcon} from './filter-minimap-icon';
export const neverSinkPresetIds = ['0-SOFT', '1-REGULAR', '2-SEMI-STRICT', '3-STRICT', '4-VERY-STRICT', '5-UBER-STRICT', '6-UBER-PLUS-STRICT'] as const;
export const filterPresetIds = [...neverSinkPresetIds, 'community-market'] as const;
export type FilterPresetId = typeof filterPresetIds[number];
export const filterProviders = ['neversink','path-of-filter'] as const;
export type FilterProvider = typeof filterProviders[number];
export const presetProvider=(id:FilterPresetId):FilterProvider=>id==='community-market'?'path-of-filter':'neversink';
export const presetAuthor=(id:FilterPresetId)=>id==='community-market'?'Path of Filter':'NeverSink';
export type FilterPreset = { id: FilterPresetId; version: string; publishedAt: string; text: string };
export type FilterSample = { minimapIcon?:MinimapIcon|false; en: string; ru: string; visible: boolean; approximate: boolean; color: string; border: string; background: string; size: number };
type Item = { en: string; ru: string; Class: string; Rarity: number; [key: string]: string | number | boolean };
const samples: Item[] = [
  { en: 'Mirror of Kalandra', ru: 'Зеркало Каландры', Class: 'Stackable Currency', Rarity: 0 },
  { en: 'Divine Orb', ru: 'Божественная сфера', Class: 'Stackable Currency', Rarity: 0 },
  { en: 'Exalted Orb', ru: 'Сфера возвышения', Class: 'Stackable Currency', Rarity: 0 },
  { en: 'Chaos Orb', ru: 'Сфера хаоса', Class: 'Stackable Currency', Rarity: 0 },
  { en: 'Orb of Transmutation', ru: 'Сфера превращения', Class: 'Stackable Currency', Rarity: 0 },
  { en: 'Scroll of Wisdom', ru: 'Свиток мудрости', Class: 'Stackable Currency', Rarity: 0 },
  { en: 'Crossblade Spear', ru: 'Крестообразное копьё · Неопознано (2 уровень)', Class: 'Spears', Rarity: 1, Identified: false, UnidentifiedItemTier: 2 },
  { en: 'Iron Ring', ru: 'Железное кольцо', Class: 'Rings', Rarity: 2 },
  { en: 'Waystone', ru: 'Путевой камень', Class: 'Waystones', Rarity: 2, WaystoneTier: 15, MapTier: 15 },
];
const actions = /^(?:Set\w+|Play\w+|CustomAlertSound\w*|MinimapIcon|Disable\w+|Enable\w+|Continue)$/u;
function condition(line: string, item: Item): boolean | null {
  const [key, ...rest] = line.split(/\s+/u);
  if (!key || actions.test(key)) return true;
  const value = rest.join(' ');
  if (key === 'BaseType' || key === 'Class') {
    const names = [...value.matchAll(/"([^"]+)"/gu)].map(match => match[1]!);
    if (!names.length) return null;
    const actual = key === 'BaseType' ? item.en : item.Class;
    const match = names.some(name => value.startsWith('==') ? actual === name : actual.includes(name));
    return value.startsWith('!') ? !match : match;
  }
  const input = key === 'BaseType' ? item.en : item[key];
  if (typeof input === 'boolean') return value === 'True' ? input : value === 'False' ? !input : null;
  if (typeof input !== 'number') return null;
  if (key === 'Rarity' && /^(?:Normal|Magic|Rare|Unique)(?:\s+(?:Normal|Magic|Rare|Unique))*$/u.test(value)) {
    return value.split(' ').some(name => ['Normal','Magic','Rare','Unique'].indexOf(name) === input);
  }
  const match = /^(>=|<=|==|!=|>|<|=)?\s*(-?\d+|Normal|Magic|Rare|Unique)$/u.exec(value);
  if (!match) return null;
  const rarities: Record<string,number> = { Normal: 0, Magic: 1, Rare: 2, Unique: 3 };
  const expected = rarities[match[2]!] ?? Number(match[2]);
  switch (match[1]) { case '>=': return input >= expected; case '<=': return input <= expected; case '>': return input > expected; case '<': return input < expected; case '!=': return input !== expected; default: return input === expected; }
}
/** Small sample scene, not a full implementation of the game's filter engine. */
export function previewFilter(text: string): FilterSample[] {
  const blocks: Array<{ visible: boolean; lines: string[] }> = [];
  for (const raw of text.split(/\r?\n/u)) {
    const line = raw.replace(/#.*$/u,'').trim();
    if (!line) continue;
    if (/^(Show|Hide|Minimal)$/u.test(line)) blocks.push({ visible: line === 'Show', lines: [] });
    else blocks.at(-1)?.lines.push(line);
  }
  return samples.map(sample => {
    const item: Item = { ItemLevel: 82, AreaLevel: 80, DropLevel: 1, StackSize: 1, Width: 1, Height: 1, Quality: 0, Sockets: 0, Corrupted: false, TwiceCorrupted: false, Identified: true, Mirrored: false, ...sample };
    const result: FilterSample = { en: sample.en, ru: sample.ru, visible: true, approximate: false, color: '#c8c8c8', border: 'transparent', background: 'rgba(0,0,0,.8)', size: 32 };
    for (const block of blocks) {
      const outcomes = block.lines.map(line => condition(line,item));
      if (outcomes.includes(false)) continue;
      if (outcomes.includes(null)) { result.approximate = true; continue; }
      result.visible = block.visible;
      for (const line of block.lines) {
        const icon=parseMinimapIcon(line);if(icon!==undefined)result.minimapIcon=icon;
        const color = /^Set(Text|Border|Background)Color\s+(\d+)\s+(\d+)\s+(\d+)(?:\s+(\d+))?$/u.exec(line);
        if (color && color.slice(2).filter(Boolean).every(value => Number(value) <= 255)) {
          const value = `rgba(${color[2]},${color[3]},${color[4]},${Number(color[5] ?? 255) / 255})`;
          if (color[1] === 'Text') result.color = value; else if (color[1] === 'Border') result.border = value; else result.background = value;
        }
        const size = /^SetFontSize\s+(\d+)$/u.exec(line);
        if (size) result.size = Math.min(45,Math.max(1,Number(size[1])));
      }
      if (!block.lines.includes('Continue')) break;
    }
    return result;
  });
}
