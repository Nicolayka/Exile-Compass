import { normalizeRarity, parseItemString } from './price-check/item-parser';
export function inspectCraft(text: string) {
  const item = parseItemString(text);
  if (text.length > 24000 || item.itemClass === 'unknown' || item.rarity === 'unknown' || item.baseType === 'unknown') return null;
  const rarity = normalizeRarity(item.rarity);
  const corrupted = item.raw.split(/\r?\n/u).some(line => /^(?:Corrupted|Осквернено|Осквернён)$/iu.test(line.trim()));
  const prefixes = item.groups.filter(group => group.kind === 'prefix');
  const suffixes = item.groups.filter(group => group.kind === 'suffix');
  const supported = /^(?:Кольца|Амулеты|Пояса|Нательные доспехи|Шлемы|Перчатки|Сапоги|Щиты|Фокусы|Жезлы|Скипетры|Кинжалы|Луки|Колчаны|Копья|Посохи|Арбалеты|Rings|Amulets|Belts|Body Armours|Helmets|Gloves|Boots|Shields|Foci|Wands|Sceptres|Daggers|Bows|Quivers|Spears|Staves|Crossbows|.*(?:Maces|Axes|Swords|Булавы|Мечи|Топоры))$/iu.test(item.itemClass);
  const unclassified = item.mods.some(mod => !mod.group && !/\(implicit\)|\(enchant\)/iu.test(mod.text));
  const modifiedLimits = /(?:Prefix|Suffix) Modifiers? (?:allowed|Allowed)|(?:максимум|числ|количеств).*(?:префикс|суффикс)|(?:префикс|суффикс).*(?:допуска|максимум)/iu.test(item.raw);
  const known = supported && !modifiedLimits && (!item.mods.length || item.groups.length > 0) && !item.raw.includes('Unidentified') && !item.raw.includes('Неопознано');
  const limit = rarity === 'magic' ? 1 : rarity === 'rare' ? 3 : 0;
  let action = 'craft.inspect';
  if (corrupted || rarity === 'unique') action = 'craft.locked';
  else if (supported && rarity === 'normal') action = 'craft.transmute';
  else if (known && rarity === 'magic') action = prefixes.length + suffixes.length < 2 ? 'craft.augment' : 'craft.regal';
  else if (known && rarity === 'rare') action = prefixes.length + suffixes.length < 6 ? 'craft.exalt' : 'craft.full';
  return { item, rarity, corrupted, prefixes, suffixes, known, unclassified, limit, action };
}
