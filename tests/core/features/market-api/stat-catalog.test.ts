import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { bundledStats, matchItemStats, parseStatCatalog, validateSelectedStats } from '../../../../src/core/features/market-api/stat-catalog';
import { parseItemString } from '../../../../src/core/features/price-check/item-parser';
import { buildSearchQuery } from '../../../../src/core/features/market-api/query';
import { runPriceCheck } from '../../../../src/core/features/price-check/price-check';
const text = fs.readFileSync('tests/fixtures/magic-wand-ru.txt', 'utf8');
describe('official stat matching and selected query filters', () => {
  it('searches equivalent unique spell-damage IDs as alternatives, keeping other filters required', () => {
    const item = parseItemString('Класс предмета: Жезлы\nРедкость: Уникальный\nАлый прорицатель\nКостяной жезл\n--------\nУровень предмета: 47\n--------\n{ Уникальное свойство }\nНа 41(35-45)% больше урона от чар\n{ Уникальное свойство — Здоровье }\nДарует 15(10-15) здоровья за каждого убитого врага');
    const rows = matchItemStats(item);
    const row = rows.find(row => row.text.startsWith('На 41'))!;
    expect(row.candidates).toHaveLength(1);
    expect(row.candidates[0]!.alternativeIds).toHaveLength(3);
    expect(row.preferredId).toBe(row.candidates[0]!.id);
    const level = rows.find(row => row.preferredId === 'property.ilvl')!;
    const selectedStats = validateSelectedStats(rows, [{ row: row.key, id: row.preferredId!, min: 30 }, { row: level.key, id: 'property.ilvl', min: 40 }]);
    const query = buildSearchQuery(item, { selectedStats }).body.query;
    expect(query.name).toBe('Алый прорицатель');
    expect(query.stats).toEqual([{ type: 'count', disabled: false, value: { min: 1 }, filters: row.candidates[0]!.alternativeIds!.map(id => ({ id, disabled: false, value: { min: 30 } })) }]);
    expect(query.filters?.type_filters).toEqual({ filters: { ilvl: { min: 40 } } });
    expect(buildSearchQuery(item, { selectedStats: [] }).body.query.stats).toBeUndefined();
  });
  it.each(['Осквернено', 'Осквернён', 'Corrupted'])('uses %s as a presence-only search filter', marker => {
    const item = parseItemString(text + '\n--------\n' + marker);
    const rows = matchItemStats(item);
    const row = rows.find(row => row.text === marker)!;
    expect(row.lineIndex).toBe(item.raw.split(/\r?\n/).length - 1);
    expect(row.candidates).toEqual([{ id: 'property.corrupted', type: 'corrupted', text: marker, values: [] }]);
    const selection = { row: row.key, id: 'property.corrupted' };
    const selectedStats = validateSelectedStats(rows, [selection]);
    const query = buildSearchQuery(item, { selectedStats }).body.query;
    expect(query.filters?.misc_filters).toEqual({ filters: { corrupted: { option: 'true' } } });
    expect(query.stats).toBeUndefined();
    expect(buildSearchQuery(item, { selectedStats: [] }).body.query.filters?.misc_filters).toBeUndefined();
    expect(() => validateSelectedStats(rows, [{ ...selection, min: 1 }])).toThrow();
  });
  it('resolves both reported wand modifiers to official IDs with rolled values', () => {
    const rows = matchItemStats(parseItemString(text));
    const fire = rows.find(row => row.text.startsWith('Наносит'))!;
    expect(fire.candidates.find(c => c.id === 'explicit.stat_3015669065')?.values).toEqual([17]);
    expect(rows.find(row => row.text.startsWith('28'))?.candidates.find(c => c.id === 'explicit.stat_737908626')?.values).toEqual([28]);
  });
  it('recognizes plain percentages without advanced group headers and supports English', () => {
    const item = parseItemString('Item Class: Wands\nRarity: Magic\nSiphoning Wand\n--------\n28% increased Critical Hit Chance for Spells');
    const catalog = parseStatCatalog({ result: [{ entries: [{ id: 'explicit.stat_test', text: '#% increased Critical Hit Chance for Spells', type: 'explicit' }] }] }, 'en', 0);
    expect(matchItemStats(item, catalog).find(row => row.candidates.some(candidate => candidate.id === 'explicit.stat_test'))?.candidates[0]?.values).toEqual([28]);
  });
  it('keeps negative values and refuses fuzzy matches or an unknown property', () => {
    const catalog = parseStatCatalog({ result: [{ entries: [{ id: 'explicit.stat_test', text: '# to maximum Life', type: 'explicit' }] }] }, 'en', 0);
    const item = parseItemString('Item Class: Rings\nRarity: Magic\nIron Ring\n--------\n-12 to maximum Life\n+33 unknown property');
    const rows = matchItemStats(item, catalog);
    expect(rows[0]?.candidates[0]?.values).toEqual([-12]);
    expect(rows[1]?.candidates).toEqual([]);
  });
  it('preserves ambiguous IDs and rejects forged IDs, duplicate IDs and invalid ranges', () => {
    const rows = [{ key: 0, text: '+12 Life', candidates: [{ id: 'explicit.a', type: 'explicit', text: '# Life', values: [12] }, { id: 'implicit.a', type: 'implicit', text: '# Life', values: [12] }] }];
    expect(validateSelectedStats(rows, [{ row: 0, id: 'explicit.a', min: 10, max: 20 }])).toHaveLength(1);
    for (const filters of [[{ row: 0, id: 'forged' }], [{ row: 0, id: 'explicit.a', min: 20, max: 10 }], [{ row: 0, id: 'explicit.a', min: NaN }], [{ row: 0, id: 'explicit.a' }, { row: 0, id: 'explicit.a' }]]) expect(() => validateSelectedStats(rows, filters)).toThrow();
  });
  it('supports presence-only multi-value properties and excludes pseudo stats', () => {
    const rows = [{ key: 0, text: 'Adds 1 to 5 Damage', candidates: [{ id: 'explicit.a', type: 'explicit', text: 'Adds # to # Damage', values: [1, 5] }] }];
    expect(validateSelectedStats(rows, [{ row: 0, id: 'explicit.a' }])).toHaveLength(1);
    expect(() => validateSelectedStats(rows, [{ row: 0, id: 'explicit.a', min: 2 }])).toThrow();
    expect(bundledStats('ru').entries.every(entry => !entry.id.startsWith('pseudo.'))).toBe(true);
  });
  it('turns granted skill and item-level properties into selectable, separate numeric filters', async () => {
    const item = parseItemString('Класс предмета: Скипетры\nРедкость: Волшебный\nГремящий скипетр\n--------\nУровень предмета: 23\n--------\nДарует умение: Приспешник скелет-воин 7 уровня');
    const rows = matchItemStats(item); const skill = rows.find(row => row.candidates.some(candidate => candidate.id === 'skill.summon_skeleton_warrior'))!;
    const level = rows.find(row => row.candidates.some(candidate => candidate.id === 'property.ilvl'))!;
    expect(skill.propertyIndex).toBe(1); expect(skill.candidates[0]?.values).toEqual([7]); expect(level.propertyIndex).toBe(0);
    const filters = validateSelectedStats(rows, [{ row: skill.key, id: 'skill.summon_skeleton_warrior', min: 7, max: 9 }, { row: level.key, id: 'property.ilvl', min: 23, max: 30 }]);
    const client = { search: vi.fn().mockResolvedValue({ id: 'query', result: [] }), listings: vi.fn() };
    await runPriceCheck({ client, selectedStats: filters, readClipboard: () => item.raw, now: () => 0 });
    const query = client.search.mock.calls[0]![0].query;
    expect(query.stats[0].filters).toEqual([{ id: 'skill.summon_skeleton_warrior', value: { min: 7, max: 9 }, disabled: false }]);
    expect(query.filters.type_filters.filters.ilvl).toEqual({ min: 23, max: 30 });
    expect(() => validateSelectedStats(rows, [{ row: skill.key, id: 'skill.summon_skeleton_warrior', min: 7.5 }])).toThrow();
    expect(() => validateSelectedStats(rows, [{ row: level.key, id: 'property.ilvl', min: 0 }])).toThrow();
  });
  it('matches the English granted-skill level property', () => {
    const rows = matchItemStats(parseItemString('Item Class: Sceptres\nRarity: Magic\nSceptre\n--------\nGrants Skill: Level 7 Skeletal Warrior Minion'));
    expect(rows.find(row => row.candidates.some(candidate => candidate.id === 'skill.summon_skeleton_warrior'))?.candidates.find(candidate => candidate.id === 'skill.summon_skeleton_warrior')?.values).toEqual([7]);
  });
  it('preserves copied modifier order rather than grouping parsed mods before free-text stats', () => {
    const catalog = parseStatCatalog({ result: [{ entries: [
      { id: 'explicit.speed', text: '#% increased Speed', type: 'explicit' },
      { id: 'explicit.life', text: '# Life', type: 'explicit' },
      { id: 'fractured.life', text: '# Life', type: 'fractured' },
    ] }] }, 'en', 0);
    const item = parseItemString('Item Class: Rings\nRarity: Magic\nIron Ring\n--------\n20% increased Speed\n+23 Life');
    const rows = matchItemStats(item, catalog);
    expect(rows.map(row => row.text)).toEqual(['20% increased Speed', '+23 Life']);
    expect(rows[1]?.preferredId).toBe('explicit.life');
  });
  it('groups identically worded IDs as alternatives while retaining distinct source rows', () => {
    const catalog = parseStatCatalog({ result: [{ entries: [ { id: 'explicit.a', text: '# Life', type: 'explicit' }, { id: 'explicit.b', text: '# Life', type: 'explicit' } ] }] }, 'en', 0);
    const rows = matchItemStats(parseItemString('Item Class: Rings\nRarity: Magic\nIron Ring\n--------\n+23 Life\n+23 Life'), catalog);
    expect(rows).toHaveLength(2); expect(rows[0]?.candidates[0]?.alternativeIds).toEqual(['explicit.a','explicit.b']); expect(rows[0]?.lineIndex).not.toBe(rows[1]?.lineIndex);
  });
  it('keeps an unmet granted skill searchable while rendering its level as unmet', () => {
    const rows = matchItemStats(parseItemString('Класс предмета: Скипетры\nРедкость: Волшебный\nГремящий скипетр\n--------\nДарует умение: Приспешник скелет-воин 7 (unmet) уровня'));
    const skill = rows.find(row => row.candidates.some(candidate => candidate.id === 'skill.summon_skeleton_warrior'))!;
    expect(skill.text).toBe('Дарует умение: Приспешник скелет-воин 7 уровня');
    expect(skill.segments?.find(segment => segment.tone === 'unmet')?.text).toBe('7');
    expect(skill.candidates[0]?.values).toEqual([7]);
  });
  it('sends only selected ID and numeric bounds through the full price-check path', async () => {
    const rows = matchItemStats(parseItemString(text)); const row = rows.find(r => r.text.startsWith('Наносит'))!;
    const selected = validateSelectedStats(rows, [{ row: row.key, id: 'explicit.stat_3015669065', min: 15, max: 20 }]);
    const client = { search: vi.fn().mockResolvedValue({ id: 'query', result: [] }), listings: vi.fn() };
    await runPriceCheck({ client, selectedStats: selected, readClipboard: () => text, now: () => 0 });
    expect(client.search.mock.calls[0]![0].query.stats).toEqual([{ type: 'and', disabled: false, filters: [{ id: selected[0]!.id, value: { min: 15, max: 20 }, disabled: false }] }]);
    await runPriceCheck({ client, selectedStats: [], readClipboard: () => text, now: () => 0 });
    expect(client.search.mock.calls[1]![0].query.stats).toBeUndefined();
  });
});

it('uses implicit API identity from the advanced-copy group even when an explicit stat has identical text', () => {
  const item = parseItemString('Item Class: Rings\nRarity: Magic\nIron Ring\n--------\n{ Implicit Modifier }\n+12 to maximum Life');
  const catalog = parseStatCatalog({ result: [{ entries: ['explicit', 'implicit'].map(type => ({ id: type + '.life', text: '# to maximum Life', type })) }] }, 'en', 0);
  const row = matchItemStats(item, catalog).find(row => row.text.includes('Life'))!;
  expect(row.sourceKind).toBe('implicit');
  expect(row.preferredId).toBe('implicit.life');
  expect(row.candidates.map(candidate => candidate.id)).toEqual(['implicit.life']);
});

it('offers support socket count even without a copied socket line and validates only gem searches', async () => {
  const item = parseItemString('Item Class: Skill Gems\nRarity: Gem\nSkeletal Sniper\n--------\nLevel: 2');
  const rows = matchItemStats(item); const socket = rows.find(row => row.preferredId === 'property.gem_sockets')!;
  expect(socket.text).toBe('Support sockets (search)');
  const selected = validateSelectedStats(rows, [{ row: socket.key, id: 'property.gem_sockets', min: 4, max: 4 }]);
  expect(selected[0]?.kind).toBe('gem-sockets');
  const client = { search: vi.fn().mockResolvedValue({ id: 'query', result: [] }), listings: vi.fn() };
  await runPriceCheck({ client, selectedStats: selected, readClipboard: () => item.raw, now: () => 0 });
  expect(client.search.mock.calls[0]![0].query.filters.misc_filters.filters.gem_sockets).toEqual({ min: 4, max: 4 });
  expect(client.search.mock.calls[0]![0].query.stats).toBeUndefined();
  for (const min of [-1, 6, 2.5]) expect(() => validateSelectedStats(rows, [{ row: socket.key, id: 'property.gem_sockets', min }])).toThrow();
  expect(() => validateSelectedStats(rows, [{ row: socket.key, id: 'property.gem_sockets' }])).toThrow();
});
