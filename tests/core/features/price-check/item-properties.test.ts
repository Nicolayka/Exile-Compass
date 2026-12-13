import { expect, it } from 'vitest';
import { parseItemString } from '../../../../src/core/features/price-check/item-parser';
import { weaponDamage } from '../../../../src/core/features/price-check/item-properties';
import { matchItemStats, validateSelectedStats } from '../../../../src/core/features/market-api/stat-catalog';
import { buildSearchQuery } from '../../../../src/core/features/market-api/query';
const weapon = (body: string) => parseItemString('Item Class: Daggers\nRarity: Rare\nSynthetic\nDagger\n--------\n' + body);
it('calculates total, physical and elemental DPS from displayed damage and attack speed', () => {
  const item = weapon('Physical Damage: 28-40 (augmented)\nElemental Damage: 16-32\nAttacks per Second: 1.75\n--------\n100% increased Physical Damage');
  expect(weaponDamage(item)).toMatchObject({ pdps: 59.5, edps: 42, dps: 101.5 });
  // The local increase is already reflected by the copied damage; it must not double the result.
  const row = matchItemStats(item).find(row => row.candidates[0]?.id === 'property.dps')!;
  const selected = validateSelectedStats([row], [{ row: row.key, id: 'property.dps', min: 100 }]);
  expect(buildSearchQuery(item, { selectedStats: selected }).body.query.filters?.equipment_filters).toEqual({ filters: { dps: { min: 100 } } });
});
it('sums multiple elemental ranges and includes chaos in total DPS', () => {
  expect(weaponDamage(weapon('Physical Damage: 10-20\nElemental Damage: 2-4, 6-10\nChaos Damage: 1-3\nAttacks per Second: 2,5'))).toMatchObject({ dps: 70, pdps: 37.5, edps: 27.5, chaosDps: 5 });
});
it('does not fabricate zero DPS for caster weapons without attack data', () => {
  const item = parseItemString('Класс предмета: Жезлы\nРедкость: Волшебный\nЖезл\n--------\nДарует умение: Умение 7 уровня');
  expect(weaponDamage(item)).toBeNull();
  expect(matchItemStats(item).filter(row => row.computed)).toEqual([]);
  expect(matchItemStats(weapon('Physical Damage: 10-20')).filter(row => row.computed)).toEqual([]);
  expect(matchItemStats(weapon('Physical Damage: unknown\nAttacks per Second: 2')).filter(row => row.computed)).toEqual([]);
});
it('routes defences, quality and separate requirements to official filter groups', () => {
  const item = parseItemString('Класс предмета: Нательные доспехи\nРедкость: Редкий\nSynthetic\nОдеяние аскета\n--------\nКачество: +20%\nУклонение: 197\nЭнергетический щит: 63\nТребуется: Уровень 51, 65 Ловк, 65 Инт');
  const rows = matchItemStats(item);
  const ids = ['property.quality','property.ev','property.es','property.lvl','property.dex','property.int'];
  const selected = validateSelectedStats(rows, ids.map(id => { const row = rows.find(row => row.candidates.some(c => c.id === id))!; return { row: row.key, id, min: row.candidates[0]!.values[0] }; }));
  const query = buildSearchQuery(item, { selectedStats: selected }).body.query;
  expect(query.stats).toBeUndefined();
  expect(query.filters?.equipment_filters).toEqual({ filters: { ev: { min: 197 }, es: { min: 63 } } });
  expect(query.filters?.req_filters).toEqual({ filters: { lvl: { min: 51 }, dex: { min: 65 }, int: { min: 65 } } });
  expect(query.filters?.type_filters).toEqual({ filters: { quality: { min: 20 } } });
});
it('retains the actual affix kind, name and tier from advanced item text', () => {
  const item = weapon('{ Prefix Modifier "Healthy" (Tier: 3) }\n+23 to maximum Life\n{ Suffix Modifier "of Speed" (Tier: 4) }\n10% increased Attack Speed');
  const rows = matchItemStats(item);
  expect(rows.find(row => row.text.startsWith('+23'))?.affix).toMatchObject({ kind: 'prefix', affix: 'Healthy', tier: 3 });
  expect(rows.find(row => row.text.startsWith('10%'))?.affix).toMatchObject({ kind: 'suffix', affix: 'of Speed', tier: 4 });
});
it('rejects forged property IDs and invalid property ranges', () => {
  const item = weapon('Attacks per Second: 1.75'); const rows = matchItemStats(item); const row = rows.find(row => row.candidates[0]?.id === 'property.aps')!;
  expect(() => validateSelectedStats(rows, [{ row: row.key, id: 'property.forged', min: 2 }])).toThrow();
  expect(() => validateSelectedStats(rows, [{ row: row.key, id: 'property.aps', min: 2, max: 1 }])).toThrow();
});
