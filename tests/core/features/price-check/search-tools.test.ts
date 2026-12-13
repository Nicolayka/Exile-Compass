import { expect, it } from 'vitest';
import { applySearchTemplate, accountKey, type SearchTemplate } from '../../../../src/core/features/price-check/search-tools';
import { matchItemStats } from '../../../../src/core/features/market-api/stat-catalog';
import { parseItemString } from '../../../../src/core/features/price-check/item-parser';
import { runPriceCheck } from '../../../../src/core/features/price-check/price-check';
import { parseListings } from '../../../../src/core/features/market-api/client';
const text = 'Item Class: Body Armours\nRarity: Rare\nName\nSilk Robe\n--------\nEnergy Shield: 80';
const template: SearchTemplate = { id: 'one', name: 'Shield', itemClass: 'Body Armours', filters: [{ id: 'property.es', label: 'Energy Shield', min: 100, max: 200 }] };
it('maps templates by stat ID rather than source row number', () => {
  const rows = matchItemStats(parseItemString(text)).map(row => ({ ...row, key: row.key + 50 }));
  const result = applySearchTemplate(template, rows);
  expect(result.missing).toEqual([]); expect(result.filters).toEqual([{ row: 50, id: 'property.es', min: 100, max: 200 }]);
});
it('reports missing and ambiguous properties instead of guessing', () => {
  expect(applySearchTemplate(template, []).missing).toEqual(['Energy Shield']);
  const rows = matchItemStats(parseItemString(text));
  expect(applySearchTemplate(template, [...rows, ...rows.map(row => ({ ...row, key: 100 }))]).filters).toEqual([]);
});
it('excludes the entire account from listings and statistics, without mutating cached data', async () => {
  const listings = parseListings({ result: [
    { id: 'one', listing: { account: { name: 'Seller#1234' }, price: { amount: 1, currency: 'divine' } } },
    { id: 'two', listing: { account: { name: 'seller#1234' }, price: { amount: 2, currency: 'divine' } } },
    { id: 'three', listing: { account: { name: 'Other' }, price: { amount: 10, currency: 'divine' } } },
  ] });
  const result = await runPriceCheck({ client: { search: async () => ({ id: 'q', result: ['one', 'two', 'three'] }), listings: async () => listings }, readClipboard: () => text, now: () => 0, excludedAccounts: [' Seller#1234 '] });
  expect(result.kind).toBe('ok');
  if (result.kind !== 'ok') throw new Error('Expected listings');
  expect(result.listings.map(l => l.id)).toEqual(['three']); expect(result.stats).toMatchObject({ count: 1, median: 10 }); expect(listings).toHaveLength(3);
  expect(accountKey(' Seller#1234 ')).toBe('seller#1234');
});
