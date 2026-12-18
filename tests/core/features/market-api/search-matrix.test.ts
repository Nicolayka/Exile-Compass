import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { parseItemString } from '../../../../src/core/features/price-check/item-parser';
import { matchItemStats, statCandidateForId, validateSelectedStats, bundledStats } from '../../../../src/core/features/market-api/stat-catalog';
import { buildSearchQuery } from '../../../../src/core/features/market-api/query';
import { bundledCatalog } from '../../../../src/core/features/market-api/base-catalog';
import { marketCategories, marketPropertyGroups, prepareMarketSearch } from '../../../../src/core/features/market-api/manual-search';
import { propertyFilters } from '../../../../src/core/features/price-check/item-properties';
import { restoreSavedSearch, savedSearchSummary, type SavedSearch } from '../../../../src/core/features/price-check/favorites';
import { applySearchTemplate } from '../../../../src/core/features/price-check/search-tools';
import { runPriceCheck } from '../../../../src/core/features/price-check/price-check';
import type { SearchBody } from '../../../../src/core/features/market-api/types';

const uniqueText = 'Item Class: Wands\nRarity: Unique\nSanguine Diviner\nBone Wand\n--------\nItem Level: 47\n--------\n{ Unique Modifier }\n41(35-45)% more Spell Damage';
describe('search regression matrix', () => {
  for (const name of fs.readdirSync('fixtures/clipboard').filter(name => name.endsWith('.txt'))) {
    it(`preserves identity and independently selectable filters: ${name}`, () => {
      const item = parseItemString(fs.readFileSync(path.join('fixtures/clipboard', name), 'utf8'));
      const query = buildSearchQuery(item, { selectedStats: [] }).body.query;
      expect(query.type).toBe(item.baseType);
      expect(query.stats).toBeUndefined();
      expect(item.raw).toContain(item.baseType);
      const rows = matchItemStats(item);
      for (const row of rows) for (const candidate of row.candidates) {
        const selected = validateSelectedStats(rows, [{ row: row.key, id: candidate.id,
          ...(candidate.id.startsWith('property.') && candidate.type !== 'base-skill' && candidate.type !== 'corrupted' ? { min: Math.max(1, candidate.values[0] ?? 1) } : {}) }]);
        const built = buildSearchQuery(item, { selectedStats: selected }).body.query;
        if (!candidate.id.startsWith('property.')) expect(built.stats?.flatMap(group => group.filters).some(filter => filter.id === candidate.id)).toBe(true);
        expect(item.raw).toContain(item.baseType);
      }
    });
  }
  it.each(['ru', 'en'] as const)('maps every numeric property and category for %s', locale => {
    for (const field of marketPropertyGroups(locale).flatMap(group => group.fields)) {
      const draft = { locale, baseType: '', category: marketCategories[0]!.id, filters: [{ id: field.id, min: 2, max: 4 }] };
      const prepared = prepareMarketSearch(draft, bundledCatalog(locale), bundledStats(locale));
      const query = buildSearchQuery(prepared.item, { selectedStats: prepared.filters }).body.query;
      const [group, key] = propertyFilters[field.id.slice(9)]!;
      expect(query.filters?.[group]).toEqual({ filters: { [key]: { min: 2, max: 4 } } });
    }
    for (const category of marketCategories) {
      const prepared = prepareMarketSearch({ locale, baseType: '', category: category.id, filters: [] }, bundledCatalog(locale), bundledStats(locale));
      expect(buildSearchQuery(prepared.item, { category: category.id }).body.query.filters?.type_filters).toEqual({ filters: { category: { option: category.id } } });
    }
  });
  it('restores legacy unique IDs in favorites and templates without dropping ranges', () => {
    const rows = matchItemStats(parseItemString(uniqueText));
    const row = rows.find(row => row.candidates[0]?.alternativeIds?.length)!;
    const canonical = row.candidates[0]!;
    const legacy = canonical.alternativeIds![1]!;
    expect(statCandidateForId(row, legacy)).toBe(canonical);
    const filters = [{ row: row.key, id: legacy, min: 30, max: 45 }];
    const saved: SavedSearch = { id: 'legacy', name: 'Unique', itemText: uniqueText, baseType: 'Bone Wand', locale: 'en', filters, league: 'Standard', status: 'any', sort: 'price', order: 'asc', savedAt: 1 };
    expect(restoreSavedSearch(saved).filters).toEqual([{ ...filters[0], id: canonical.id, alternativeIds: canonical.alternativeIds }]);
    expect(savedSearchSummary(saved).filters[0]!.label).not.toBe('—');
    expect(applySearchTemplate({ id: 'legacy', name: 'Unique', itemClass: 'Wands', filters: [{ id: legacy, label: 'Spell damage', min: 30, max: 45 }] }, rows)).toEqual({ filters: [{ ...filters[0], id: canonical.id }], missing: [] });
    expect(() => validateSelectedStats(rows, [...filters, { row: row.key, id: canonical.id }])).toThrow('duplicate');
  });
  it('uses the validated current catalogue rather than rebuilding alternatives from an older bundled snapshot', () => {
    const item = parseItemString(uniqueText + '\n{ Unique Modifier }\n+15 to maximum Life');
    const catalog = { locale: 'en' as const, updatedAt: 1, entries: [
      { id: 'explicit.current_a', text: '#% more Spell Damage', type: 'explicit' },
      { id: 'explicit.current_b', text: '#% more Spell Damage', type: 'explicit' },
      { id: 'explicit.life', text: '+# to maximum Life', type: 'explicit' },
    ] };
    const rows = matchItemStats(item, catalog);
    const spell = rows.find(row => row.text.includes('more Spell Damage'))!;
    const life = rows.find(row => row.text.includes('maximum Life'))!;
    const selected = validateSelectedStats(rows, [
      { row: spell.key, id: 'explicit.current_b', min: 30, max: 45, alternativeIds: ['explicit.forged'] },
      { row: life.key, id: 'explicit.life', min: 10 },
    ]);
    expect(selected[0]!.alternativeIds).toEqual(['explicit.current_a', 'explicit.current_b']);
    expect(buildSearchQuery(item, { selectedStats: selected }).body.query.stats).toEqual([
      { type: 'and', disabled: false, filters: [{ id: 'explicit.life', disabled: false, value: { min: 10 } }] },
      { type: 'count', disabled: false, value: { min: 1 }, filters: [
        { id: 'explicit.current_a', disabled: false, value: { min: 30, max: 45 } },
        { id: 'explicit.current_b', disabled: false, value: { min: 30, max: 45 } },
      ] },
    ]);
  });
  it.each(['normal', 'magic', 'rare', 'unique'] as const)('rarity sorting respects an explicit %s restriction', async rarity => {
    const search = vi.fn(async (_body: SearchBody) => ({ id: 'q', result: [], total: 0 }));
    await runPriceCheck({ marketItem: parseItemString(uniqueText.replace('Rarity: Unique', 'Rarity: Rare')), rarity, sort: 'rarity', client: { search, listings: vi.fn() }, readClipboard: () => '', now: () => 0 });
    expect(search).toHaveBeenCalledOnce();
    expect(search.mock.calls[0]?.[0]).toMatchObject({ query: { filters: { type_filters: { filters: { rarity: { option: rarity } } } } } });
  });
  it.each(['price', 'ilvl', 'dps', 'pdps', 'edps', 'indexed'] as const)('preserves both directions, statuses and rarity for %s', sort => {
    for (const order of ['asc', 'desc'] as const) for (const status of ['any', 'online', 'onlineleague'] as const) {
      const body = buildSearchQuery(parseItemString(uniqueText), { sort, order, status, price: { min: 0, max: 10 }, priceCurrency: 'divine', rarity: 'unique' }).body;
      expect(body.sort).toEqual({ [sort]: order });
      expect(body.query.status.option).toBe(status);
      expect(body.query.filters?.trade_filters).toMatchObject({ filters: { price: { option: 'divine', min: 0, max: 10 } } });
    }
  });
});
