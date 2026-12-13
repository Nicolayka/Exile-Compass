import { expect, it, vi } from 'vitest';
import { runPriceCheck } from '../../../../src/core/features/price-check/price-check';
import { matchItemStats, validateSelectedStats } from '../../../../src/core/features/market-api/stat-catalog';
import { parseItemString } from '../../../../src/core/features/price-check/item-parser';
import { buildSearchQuery } from '../../../../src/core/features/market-api/query';
const text = 'Item Class: Rings\nRarity: Normal\nIron Ring\n--------\nItem Level: 18';
it('fetches exactly one configured page and reuses the saved search on the next page', async () => {
  const search = { id: 'query', result: Array.from({ length: 25 }, (_, i) => 'listing-' + i), total: 25 };
  const client = { search: vi.fn().mockResolvedValue(search), listings: vi.fn().mockResolvedValue([]) };
  const first = await runPriceCheck({ client, readClipboard: () => text, now: () => 0, maxListings: 10 });
  expect(first).toMatchObject({ kind: 'ok', page: 0, pages: 3, available: 25 });
  expect(client.listings.mock.calls[0]![0]).toEqual(search.result.slice(0, 10));
  await runPriceCheck({ client, readClipboard: () => text, now: () => 0, maxListings: 10, page: 1, search });
  expect(client.search).toHaveBeenCalledOnce(); expect(client.listings.mock.calls[1]).toEqual([search.result.slice(10, 20), 'query']);
  await runPriceCheck({ client, readClipboard: () => text, now: () => 0, maxListings: 10, page: 2, search });
  expect(client.listings.mock.calls[2]![0]).toEqual(search.result.slice(20));
});
it('supports backwards navigation and smaller pages while respecting the API result window', async () => {
  const search = { id: 'query', result: ['a','b','c','d','e'], total: 10000 };
  const client = { search: vi.fn(), listings: vi.fn().mockResolvedValue([]) };
  const result = await runPriceCheck({ client, readClipboard: () => text, now: () => 0, maxListings: 2, page: 0, search });
  expect(result).toMatchObject({ kind: 'ok', page: 0, pages: 3, available: 5, total: 10000 });
  expect(client.listings).toHaveBeenCalledWith(['a','b'], 'query');
});
it('passes sorting to search before slicing pages, including descending listed time', async () => {
  const client = { search: vi.fn().mockResolvedValue({ id:'query', result:[], total:0 }), listings: vi.fn() };
  for (const sort of ['price','ilvl','dps','pdps','edps','indexed'] as const) {
    await runPriceCheck({ client, readClipboard: () => text, now: () => 0, sort, order: 'desc' });
    expect(client.search.mock.lastCall![0].sort).toEqual({ [sort]: 'desc' });
  }
});
it('makes the intrinsic unlevelled trap skill selectable without inventing an API stat ID', () => {
  const item = parseItemString('Класс предмета: Ловушки\nРедкость: Редкий\nСимволический прибор\nЛовушка в кувшине\n--------\nФизический урон: 22-34 (augmented)\nУрон от холода: 6-12 (cold)\nАтак в секунду: 1.75\n--------\nДарует умение: Ловушка со шрапнелью\nДарует умение: Высвобождение токсинов 6 уровня');
  const rows = matchItemStats(item);
  const intrinsic = rows.find(row => row.text === 'Дарует умение: Ловушка со шрапнелью')!;
  const toxin = rows.find(row => row.candidates.some(candidate => candidate.id === 'skill.release_toxins'))!;
  expect(intrinsic.candidates[0]?.type).toBe('base-skill'); expect(toxin.candidates[0]?.values).toEqual([6]);
  const selected = validateSelectedStats(rows, [{ row:intrinsic.key, id:intrinsic.candidates[0]!.id }, { row:toxin.key, id:'skill.release_toxins', min:6 }]);
  const query = buildSearchQuery(item, { selectedStats:selected }).body.query;
  expect(query.type).toBe('Ловушка в кувшине');
  expect(query.stats?.[0]?.filters).toEqual([{ id:'skill.release_toxins', value:{min:6}, disabled:false }]);
  expect(rows.find(row => row.candidates[0]?.id === 'property.dps')?.candidates[0]?.values).toEqual([64.75]);
});
