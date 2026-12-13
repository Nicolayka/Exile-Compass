import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { normalizeRarity, parseItemString } from '../../../../src/core/features/price-check/item-parser';

const dir = path.join('fixtures', 'clipboard');
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => name.endsWith('.txt')) : [];

function load(name: string): string {
  return fs.readFileSync(path.join(dir, name), 'utf8');
}

describe('парсер строки предмета на живых фикстурах', () => {
  it('образцов ровно 31: 13 русских и 18 английских', () => {
    expect(files.length).toBe(31);
    const locales = files.map((name) => parseItemString(load(name)).locale);
    expect(locales.filter((locale) => locale === 'ru').length).toBe(13);
    expect(locales.filter((locale) => locale === 'en').length).toBe(18);
  });

  it('каждый образец даёт класс, редкость и базовый тип', () => {
    const problems: string[] = [];

    for (const name of files) {
      const item = parseItemString(load(name));
      if (item.itemClass === 'unknown') problems.push(`${name}: класс не определён`);
      if (item.rarity === 'unknown') problems.push(`${name}: редкость не определена`);
      if (item.baseType === 'unknown') problems.push(`${name}: базовый тип не определён`);
      if (item.warnings.length > 0) problems.push(`${name}: ${item.warnings.join('; ')}`);
    }

    expect(problems).toEqual([]);
  });

  it('редкий RU-предмет: группы аффиксов с ярусом и значения в диапазоне', () => {
    const item = parseItemString(load('2026-12-12T21-15-03__003-Нательные доспехи.txt'));

    expect(item.itemClass).toBe('Нательные доспехи');
    expect(normalizeRarity(item.rarity)).toBe('rare');
    expect(item.name).toBe('Катастрофический бастион');
    expect(item.baseType).toBe('Вощёный плащ');
    expect(item.ilvl).toBe(17);

    expect(item.groups.length).toBeGreaterThanOrEqual(4);
    expect(item.groups[0]).toMatchObject({ kind: 'prefix', affix: 'Выслеживающий', tier: 5 });
    expect(item.groups.map((group) => group.kind)).toEqual(['prefix', 'suffix', 'suffix', 'suffix']);

    const evasion = item.mods.find((mod) => mod.text.includes('к уклонению'));
    expect(evasion?.value).toBe(5);
    expect(evasion?.min).toBe(4);
    expect(evasion?.max).toBe(14);
    expect(evasion?.group?.affix).toBe('Выслеживающий');
  });

  it('редкий EN-предмет: Prefix Modifier и Tier читаются так же, как RU Префикс и Уровень', () => {
    const item = parseItemString(load('2026-12-12T22-02-57__010-Body Armours.txt'));

    expect(item.itemClass).toBe('Body Armours');
    expect(normalizeRarity(item.rarity)).toBe('rare');
    expect(item.name).toBe('Hypnotic Ward');
    expect(item.baseType).toBe('Fur Plate');
    expect(item.ilvl).toBe(12);
    expect(item.groups.map((group) => [group.kind, group.affix, group.tier])).toEqual([
      ['prefix', 'Reinforced', 8],
      ['prefix', 'Studded', 10],
      ['suffix', 'of the Lizard', 10],
      ['suffix', 'of Thick Skin', 10],
    ]);
    expect(item.groups[0]?.tags).toEqual(['Armour']);
  });

  it('примечание с ценой разбирается в сумму и валюту', () => {
    const item = parseItemString(load('2026-12-12T22-02-57__010-Body Armours.txt'));

    expect(item.price?.amount).toBe(2);
    expect(item.price?.currency).toBe('exalted');
    expect(item.warnings).toEqual([]);
  });

  it('валюта даёт размер стопки, а не список модификаторов', () => {
    const item = parseItemString(load('2026-12-12T21-15-03__006-Валюта.txt'));

    expect(normalizeRarity(item.rarity)).toBe('currency');
    expect(item.stackSize).toEqual({ current: 12, max: 40 });
    expect(item.name).toBeNull();
    expect(item.baseType).toBe('Сфера превращения');
    expect(item.groups).toEqual([]);
  });

  it('свойства с пометками сохраняют значение без пометки', () => {
    const item = parseItemString(load('2026-12-12T21-15-03__003-Нательные доспехи.txt'));
    const armour = item.properties.find((property) => property.label === 'Энергетический щит');

    expect(armour?.value).toBe('36');
    expect(armour?.flags).toEqual(['augmented']);
  });

  it('камень умения остаётся читаемым: длинные описания уходят в freeText', () => {
    const item = parseItemString(load('2026-12-12T21-15-03__011-Камни умений.txt'));

    expect(normalizeRarity(item.rarity)).toBe('gem');
    expect(item.baseType).toBe('Скелет-снайпер');
    expect(item.groups).toEqual([]);
    expect(item.freeText.length).toBeGreaterThan(5);
    expect(item.properties.map((property) => property.label)).toContain('Уровень');
  });

  it('мусор на входе не роняет разбор, а даёт предупреждение', () => {
    const item = parseItemString('просто текст без структуры');

    expect(item.itemClass).toBe('unknown');
    expect(item.warnings[0]).toContain('не строка предмета');
  });
});
