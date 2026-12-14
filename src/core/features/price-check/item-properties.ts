import type { ParsedItem } from './item-parser';
import propertyCatalog from '../../../../data/item-property-filters.json';

/** Official trade2/data/filters numeric fields. The controller resolves IDs, never the renderer. */
export const corruptedProperty = 'property.corrupted';

export const propertyFilters: Record<string, readonly [string, string]> = {
  ilvl: ['type_filters', 'ilvl'], quality: ['type_filters', 'quality'],
  ar: ['equipment_filters', 'ar'], ev: ['equipment_filters', 'ev'], es: ['equipment_filters', 'es'], ward: ['equipment_filters', 'ward'],
  block: ['equipment_filters', 'block'], spirit: ['equipment_filters', 'spirit'], aps: ['equipment_filters', 'aps'], crit: ['equipment_filters', 'crit'],
  dps: ['equipment_filters', 'dps'], pdps: ['equipment_filters', 'pdps'], edps: ['equipment_filters', 'edps'], damage: ['equipment_filters', 'damage'],
  reload_time: ['equipment_filters', 'reload_time'], rune_sockets: ['equipment_filters', 'rune_sockets'], total_augment_sockets: ['equipment_filters', 'total_augment_sockets'],
  lvl: ['req_filters', 'lvl'], str: ['req_filters', 'str'], dex: ['req_filters', 'dex'], int: ['req_filters', 'int'],
  gem_level: ['misc_filters', 'gem_level'], gem_sockets: ['misc_filters', 'gem_sockets'], area_level: ['misc_filters', 'area_level'], stack_size: ['misc_filters', 'stack_size'],
  map_tier: ['map_filters', 'map_tier'], map_packsize: ['map_filters', 'map_packsize'], map_iir: ['map_filters', 'map_iir'], map_bonus: ['map_filters', 'map_bonus'], map_revives: ['map_filters', 'map_revives'],
};
const labels: Array<[RegExp, string]> = [
  [/^(Physical Damage|Физический урон)$/iu, 'damage'],
  [/^(Armour|Броня)$/iu, 'ar'], [/^(Evasion Rating|Уклонение|Рейтинг уклонения)$/iu, 'ev'], [/^(Energy Shield|Энергетический щит)$/iu, 'es'],
  [/^(Runic Ward|Рунический покров|Руническая защита)$/iu, 'ward'], [/^(Quality|Качество)$/iu, 'quality'], [/^(Spirit|Дух)$/iu, 'spirit'],
  [/^(Attacks per Second|Атак в секунду|Атаки в секунду)$/iu, 'aps'], [/^(Critical (?:Hit |Strike )?Chance|Шанс критического удара|Шанс крит\. попадания)$/iu, 'crit'],
  [/^(Block Chance|Chance to Block|Шанс блока|Шанс блокирования)$/iu, 'block'], [/^(Reload Time|Время перезарядки)$/iu, 'reload_time'],
  [/^(Item Level|Уровень предмета)$/iu, 'ilvl'], [/^(Level|Уровень)$/iu, 'gem_level'],
  [/^(Sockets|Rune Sockets|Гн[её]зда|Гн[её]зда рун)$/iu, 'rune_sockets'],
  [/^(Area Level|Уровень области)$/iu, 'area_level'], [/^(Stack Size|Размер стопки)$/iu, 'stack_size'],
  [/^(Waystone Tier|Map Tier|Уровень путевого камня|Уровень карты)$/iu, 'map_tier'],
  [/^(Waystone Packsize|Размер групп монстров)$/iu, 'map_packsize'], [/^(Waystone Drop Chance|Шанс выпадения путевых камней)$/iu, 'map_bonus'],
];
export function propertyKey(label: string): string | undefined {
  return labels.find(([pattern]) => pattern.test(label))?.[1]
    ?? (propertyCatalog.aliases as Record<string, string>)[label.trim().toLowerCase()];
}
export function firstNumber(text: string): number | undefined {
  const found = text.replace(/\([^)]*\)/g, '').match(/[+-]?\d+(?:[.,]\d+)?/u);
  return found ? Number(found[0].replace(',', '.')) : undefined;
}
export function meanDamage(text: string): number | undefined {
  const clean = text.replace(/\([^)]*\)/g, '');
  const ranges = Array.from(clean.matchAll(/(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)/gu));
  if (!ranges.length) return undefined;
  return ranges.reduce((sum, match) => sum + (Number(match[1]!.replace(',', '.')) + Number(match[2]!.replace(',', '.'))) / 2, 0);
}
export type WeaponDamage = { dps: number; pdps: number; edps: number; chaosDps: number; damage: number; aps: number };
export function isWeapon(item: ParsedItem): boolean {
  return /(?:wands?|sceptres?|scepters?|warstaves|staves|staff|bows?|crossbows?|daggers?|claws?|swords?|axes?|maces?|spears?|flails?|quarterstaves|traps?|ловушк|жезл|скипетр|посох|луки|арбалет|кинжал|когт|меч|топор|булав|копь|цепи)/iu.test(item.itemClass);
}
/** Displayed damage already includes local modifiers/quality. Do not apply them a second time. */
export function weaponDamage(item: Pick<ParsedItem, 'properties'>): WeaponDamage | null {
  const apsProperty = item.properties.find(p => propertyKey(p.label) === 'aps');
  const aps = apsProperty && firstNumber(apsProperty.value);
  if (!aps || aps <= 0) return null;
  let present = false; const values = { physical: 0, elemental: 0, chaos: 0 };
  for (const property of item.properties) {
    const type = /^(Physical Damage|Физический урон)$/iu.test(property.label) ? 'physical'
      : /^(Elemental Damage|Урон от стихий|Стихийный урон|Fire Damage|Cold Damage|Lightning Damage|Урон от огня|Урон от холода|Урон от молнии)$/iu.test(property.label) ? 'elemental'
      : /^(Chaos Damage|Урон хаосом|Урон от хаоса)$/iu.test(property.label) ? 'chaos' : null;
    if (!type) continue;
    const value = meanDamage(property.value); if (value === undefined) return null;
    present = true; values[type] += value;
  }
  if (!present) return null;
  const damage = values.physical + values.elemental + values.chaos;
  return { aps, damage, dps: damage * aps, pdps: values.physical * aps, edps: values.elemental * aps, chaosDps: values.chaos * aps };
}
export function requirementProperties(value: string): Array<{ key: string; text: string; value: number }> {
  const parts: Array<{ key: string; text: string; value: number }> = [];
  for (const part of value.split(/[,;]\s*/u)) {
    const key = /Level|Уровень/iu.test(part) ? 'lvl' : /\bStr(?:ength)?\b|Сил/iu.test(part) ? 'str'
      : /\bDex(?:terity)?\b|Ловк/iu.test(part) ? 'dex' : /\bInt(?:elligence)?\b|Инт|Интеллект/iu.test(part) ? 'int' : undefined;
    const number = firstNumber(part);
    if (key && number !== undefined) parts.push({ key, text: part.trim(), value: number });
  }
  return parts;
}
