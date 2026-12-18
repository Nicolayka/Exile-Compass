import { expect, it, vi } from 'vitest';
import { prepareMarketSearch, searchMarketCatalog,marketCategories } from '../../../../src/core/features/market-api/manual-search';
import officialCategories from '../../../fixtures/poe2-category-options.json';
import { runPriceCheck } from '../../../../src/core/features/price-check/price-check';
import { importedMarketFields, parseMarketLink, marketQueryBody } from '../../../../src/core/features/market-api/import-search';
import type { SearchBody } from '../../../../src/core/features/market-api/types';

const bases = { locale: 'ru' as const, updatedAt: 0, types: ['Гремящий скипетр', 'Кожаный доспех'] };
const stats = { locale: 'ru' as const, updatedAt: 0, entries: [
  { id: 'explicit.stat_1050105434', text: '+# к максимуму маны', type: 'explicit' },
  { id: 'implicit.stat_100', text: '#% к сопротивлению холоду', type: 'implicit' },
] };
const draft = { locale: 'ru' as const, baseType: 'Гремящий скипетр', rarity: 'rare' as const, filters: [
  { id: 'explicit.stat_1050105434', min: 20, max: 40 },
  { id: 'property.es', min: 40 },
  { id: 'implicit.stat_100' },
] };

it('contains the complete official category snapshot in server order with labels for both languages',()=>{
 expect(marketCategories.map(e=>e.id)).toEqual(officialCategories.ids);
 expect(new Set(marketCategories.map(e=>e.id)).size).toBe(67);
 for(const entry of marketCategories){expect(entry.en.trim()).not.toBe('');expect(entry.ru.trim()).not.toBe('');}
});

it('runs a trade search without clipboard input with selected properties and modifiers', async () => {
  const { item, filters } = prepareMarketSearch(draft, bases, stats);
  const search = vi.fn(async () => ({ id: 'query', result: ['listing'], total: 1 }));
  const listings = vi.fn(async () => []);
  const readClipboard = vi.fn(() => { throw new Error('market search must not read the clipboard'); });
  const result = await runPriceCheck({
    marketItem: item, rarity: draft.rarity, selectedStats: filters, readClipboard, client: { search, listings }, now: () => 1,
  });
  expect(result.kind).toBe('ok');
  expect(readClipboard).not.toHaveBeenCalled();
  expect(search).toHaveBeenCalledWith(expect.objectContaining({ query: expect.objectContaining({
    type: 'Гремящий скипетр',
    stats: [{ type: 'and', disabled: false, filters: [
      { id: 'explicit.stat_1050105434', value: { min: 20, max: 40 }, disabled: false },
      { id: 'implicit.stat_100', disabled: false },
    ] }],
    filters: expect.objectContaining({
      type_filters: { filters: { rarity: { option: 'rare' } } },
      equipment_filters: { filters: { es: { min: 40 } } },
    }),
  }) }));
  expect(listings).toHaveBeenCalledWith(['listing'], 'query');
});

it('filters localized catalog entries by words and kind and rejects unknown filters and inverted ranges', () => {
  expect(searchMarketCatalog(bases, stats, 'скипетр', 'base')).toEqual(['Гремящий скипетр']);
  expect(searchMarketCatalog(bases, stats, 'мАны', 'explicit')).toEqual([expect.objectContaining({ id: 'explicit.stat_1050105434' })]);
  expect(searchMarketCatalog(bases, stats, 'щит энергетический', 'property')).toEqual([expect.objectContaining({ id: 'property.es' })]);
  expect(() => prepareMarketSearch({ ...draft, baseType: 'unlisted' }, bases, stats)).toThrow();
  expect(() => prepareMarketSearch({ ...draft, filters: [{ id: 'explicit.fake' }] }, bases, stats)).toThrow();
  expect(() => prepareMarketSearch({ ...draft, filters: [{ id: 'property.es', min: 50, max: 40 }] }, bases, stats)).toThrow();
});

it('searches by the official item category without a base and restores it from the resulting query', async () => {
  const { item } = prepareMarketSearch({ locale: 'ru', baseType: '', category: 'armour.boots', filters: [] }, bases, stats);
  const search = vi.fn(async (_body: SearchBody) => ({ id: 'query', result: [], total: 0 }));
  await runPriceCheck({ marketItem: item, category: 'armour.boots', rarity: 'rare', client: { search, listings: vi.fn() },
    readClipboard: () => '', now: () => 1 });
  const [body] = search.mock.calls[0]!;
  expect(body.query.type).toBeUndefined();
  expect(body.query.filters?.type_filters).toEqual({ filters: { category: { option: 'armour.boots' }, rarity: { option: 'rare' } } });
  expect(importedMarketFields(body, 'Standard', stats).category).toBe('armour.boots');
});

it('decodes the supplied inline link and recognizes a short official search identifier', () => {
  const path = 'https://ru.pathofexile.com/trade2/search/poe2/Conquerors%20of%20Wraeclast/';
  const encoded = 'H4sIAAAAAAAACh3JwQnAIAwF0F3-ORNkleIhxQgBUWnSg4i7l3p9b8FD4nXwQh9hvYEhbWLTGQdfCzGHHs8gFKuhzx-JkM3lrprBRarrTvsDorA0w1IAAAA';
  expect(parseMarketLink(path + encoded)).toEqual({ locale: 'ru', league: 'Conquerors of Wraeclast', body: {
    query: { status: { option: 'any' }, stats: [{ type: 'and', filters: [], disabled: false }] }, sort: { price: 'asc' },
  } });
  expect(parseMarketLink(path + 'AbC123')).toEqual({ locale: 'ru', league: 'Conquerors of Wraeclast', id: 'AbC123' });
  expect(() => parseMarketLink(path.replace('pathofexile.com', 'pathofexile.com.example.org') + 'AbC123')).toThrow();
});

it('passes advanced imported filters unchanged to the marketplace', async () => {
  const query = { status: { option: 'online' }, filters: { misc_filters: { filters: { corrupted: { option: 'true' } } } },
    stats: [{ type: 'count', value: { min: 2 }, filters: [{ id: 'explicit.stat_1050105434', value: { min: 20 } }], disabled: false }] };
  const body = marketQueryBody({ query, sort: { ilvl: 'desc' } });
  expect(importedMarketFields(body, 'Standard', stats)).toMatchObject({
    status: 'online', league: 'Standard', match: 'count', minMatches: 2,
    filters: [{ id: 'explicit.stat_1050105434', min: 20 }],
  });
  const { item } = prepareMarketSearch(draft, bases, stats);
  const search = vi.fn(async () => ({ id: 'query', result: [], total: 0 }));
  await runPriceCheck({ marketItem: item, marketBody: body, client: { search, listings: vi.fn() }, readClipboard: () => '', now: () => 1 });
  expect(search).toHaveBeenCalledWith({ query, sort: { ilvl: 'desc' } });
});
