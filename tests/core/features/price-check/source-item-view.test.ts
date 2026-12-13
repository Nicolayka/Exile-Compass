import { itemTextSegments } from '../../../../src/core/features/price-check/item-text';
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseItemString } from '../../../../src/core/features/price-check/item-parser';
import { sourceItemView } from '../../../../src/core/features/price-check/source-item-view';
import { matchItemStats } from '../../../../src/core/features/market-api/stat-catalog';
import { buildTooltip } from '../../../../src/core/features/price-check/tooltip';

it.each([['S', 1], ['S S', 2], ['S S S', 3], ['2', 2]])('renders socket count %s numerically', (value, count) => {
  const item = parseItemString('Класс предмета: Фокусы\nРедкость: Волшебный\nФокус\n--------\nГнёзда: ' + value);
  expect(sourceItemView(item).lines?.some(line => line.text === 'Гнёзда: ' + count)).toBe(true);
  expect(matchItemStats(item).some(row => row.text === 'Гнёзда: ' + count)).toBe(true);
  const line = buildTooltip({ properties: [{ name: 'Гнёзда', values: [[value, 0]] }] }, null, 'ru').lines[0]!;
  expect(line.text).toBe('Гнёзда: ' + count);
  expect(line.segments?.map(segment => segment.text).join('')).toBe(line.text);
});
describe('copied item presentation', () => {
  it('keeps the original magic title and requirement instead of replacing it with the resolved base', () => {
    const item = parseItemString(fs.readFileSync('tests/fixtures/magic-wand-ru.txt', 'utf8'));
    expect(item.baseType).toBe('Вытягивающий жезл');
    const source = sourceItemView(item);
    expect(source.title).toEqual(['Пылкий Вытягивающий жезл угрозы']);
    expect(source.rarity).toBe('magic');
    expect(source.properties).toContainEqual(expect.objectContaining({ label: 'Требуется', value: 'Уровень 12' }));
  });
  it('marks only the unmet requirement value and removes the annotation', () => {
    const source = sourceItemView(parseItemString('Класс предмета: Перчатки\nРедкость: Волшебный\nКрепкие Обмотанные наручи\n--------\nТребуется: Уровень 16, 22 (unmet) Ловк'));
    const requirement = source.lines!.find(line => line.text.startsWith('Требуется'))!;
    expect(requirement.text).toBe('Требуется: Уровень 16, 22 Ловк');
    expect(requirement.segments?.filter(segment => segment.tone === 'unmet').map(segment => segment.text)).toEqual(['22']);
    expect(requirement.segments?.filter(segment => segment.tone === 'normal').map(segment => segment.text).join('')).toContain('Уровень 16');
  });
  it('keeps ranges unchanged and handles multiple value annotations in English', () => {
    const segments = itemTextSegments('Requires: Level 16 (unmet), 22 (unmet) Dex; Shield 42 (augmented); 35(34-39)%');
    expect(segments.filter(segment => segment.tone === 'unmet').map(segment => segment.text)).toEqual(['16', '22']);
    expect(segments.find(segment => segment.tone === 'augmented')?.text).toBe('42');
    expect(segments.map(segment => segment.text).join('')).toContain('35(34-39)%');
  });
  it('keeps two rare title lines and copies display properties without mutating parsed item data', () => {
    const item = parseItemString('Item Class: Wands\nRarity: Rare\nRare Name\nSiphoning Wand\n--------\nSpirit: 100 (augmented)');
    const source = sourceItemView(item);
    expect(source.title).toEqual(['Rare Name', 'Siphoning Wand']); source.properties[0]!.flags.push('test');
    expect(item.properties[0]!.flags).not.toContain('test');
  });
});

it.each(['{ Собственное свойство }', '{ Implicit Modifier }'])('hides source header %s and scopes implicit styling to its section', header => {
  const source = sourceItemView(parseItemString('Item Class: Rings\nRarity: Magic\nIron Ring\n--------\n' + header + '\n+12 to maximum Life\n--------\n+20 to maximum Mana'));
  expect(source.lines!.some(line => line.text.includes('{'))).toBe(false);
  expect(source.lines!.find(line => line.text.includes('Life'))?.sourceKind).toBe('implicit');
  expect(source.lines!.find(line => line.text.includes('Mana'))?.sourceKind).toBeUndefined();
});

it.each([['Sockets: S S', 2], ['Гнёзда: S S S', 3], ['Гнёзда поддержки: 5', 5]])('shows explicitly copied gem sockets: %s', (socketLine, count) => {
  const source = sourceItemView(parseItemString('Item Class: Skill Gems\nRarity: Gem\nSkeletal Sniper\n--------\n' + socketLine));
  expect(source.rarity).toBe('gem'); expect(source.sockets).toBe(count);
});
it('does not invent gem sockets when the copied text does not include them', () => {
  expect(sourceItemView(parseItemString('Item Class: Skill Gems\nRarity: Gem\nSkeletal Sniper\n--------\nLevel: 2')).sockets).toBeUndefined();
});

it('compares the copied item requirement with explicitly supplied character stats', () => {
  const item = parseItemString('Класс предмета: Скипетры\nРедкость: Волшебный\nСкипетр стоика\n--------\nТребуется: Уровень 8, Инт 12');
  const line = sourceItemView(item, { level: 8, strength: null, dexterity: null, intelligence: 11 }).lines!.find(line => line.text.startsWith('Требуется'))!;
  expect(line.segments?.filter(segment => segment.tone === 'unmet').map(segment => segment.text)).toEqual(['12']);
});
