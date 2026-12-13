import { describe, expect, it, vi } from 'vitest';
import { bundledCatalog, parseBaseCatalog, resolveBaseType, type BaseCatalog } from '../../../../src/core/features/market-api/base-catalog';
import { BaseCatalogCache } from '../../../../src/core/features/market-api/base-catalog-cache';
import { runPriceCheck } from '../../../../src/core/features/price-check/price-check';
import { parseItemString } from '../../../../src/core/features/price-check/item-parser';
import { TradeClient } from '../../../../src/core/features/market-api/client';
const custom: BaseCatalog = { locale: 'en', updatedAt: 1, types: ['Wand', 'Siphoning Wand', 'Gold Ring', 'Iron Ring'] };
describe('base catalog resolution', () => {
  it('resolves RU and EN magic names without advanced affix groups', () => {
    const ru = parseItemString('Класс предмета: Жезлы\nРедкость: Волшебный\nПылкий Вытягивающий жезл угрозы\n--------\nУровень предмета: 21');
    const en = parseItemString('Item Class: Wands\nRarity: Magic\nSearing Siphoning Wand of Menace\n--------\nItem Level: 21');
    expect(ru.baseType).toBe('Вытягивающий жезл'); expect(en.baseType).toBe('Siphoning Wand');
    expect(resolveBaseType('Siphoning Wand', bundledCatalog('ru'))).toBeNull();
  });
  it('uses the supplied updated catalog throughout price-check without affix headers', async () => {
    const client = { search: vi.fn().mockResolvedValue({ id: 'query', result: [] }), listings: vi.fn() };
    await runPriceCheck({ client, catalog: custom, now: () => 0, readClipboard: () => 'Item Class: Wands\nRarity: Magic\nSearing Siphoning Wand of Menace' });
    expect(client.search).toHaveBeenCalledWith(expect.objectContaining({ query: expect.objectContaining({ type: 'Siphoning Wand' }) }));
  });
  it('matches complete words and prefers a containing base over its shorter nested base', () => {
    expect(resolveBaseType('Searing SIPHONING   WAND of Menace', custom)).toBe('Siphoning Wand');
    expect(resolveBaseType('Greater Wandering', custom)).toBeNull();
    expect(resolveBaseType('Gold Ring', custom)).toBe('Gold Ring');
  });
  it('refuses disjoint matches and leaves unknown titles intact', () => {
    expect(resolveBaseType('Gold Ring of Iron Ring', custom)).toBeNull();
    expect(parseItemString('Item Class: Wands\nRarity: Magic\nUncatalogued Base of Menace').baseType).toBe('Uncatalogued Base of Menace');
  });
  it('keeps canonical spelling and ignores a catalog for the wrong locale', () => {
    const item = parseItemString('Item Class: Wands\nRarity: Magic\nsiphoning wand', { locale: 'ru', updatedAt: 0, types: ['siphoning'] });
    expect(item.baseType).toBe('Siphoning Wand');
  });
  it('does not use a gem name as a base for a magic weapon', () => {
    const catalog: BaseCatalog = { locale: 'en', updatedAt: 0, types: ['Flame', 'Wand'], groups: [{ id: 'gem', types: ['Flame'] }, { id: 'weapon', types: ['Wand'] }] };
    expect(parseItemString('Item Class: Wands\nRarity: Magic\nFlame Uncatalogued Base', catalog).baseType).toBe('Flame Uncatalogued Base');
    expect(parseItemString('Item Class: Wands\nRarity: Magic\nFlame Wand', catalog).baseType).toBe('Wand');
  });
  it('reads ordinary types, excludes unique-only entries, and rejects broken payloads', () => {
    expect(parseBaseCatalog({ result: [{ entries: [{ type: 'Wand' }, { type: 'Unique Base', name: 'Unique' }, { type: 'Other Unique', flags: { unique: true } }, { type: 'Wand' }] }] }, 'en', 100).types).toEqual(['Wand']);
    expect(() => parseBaseCatalog({ result: [] }, 'en', 0)).toThrow();
    expect(() => parseBaseCatalog(null, 'ru', 0)).toThrow();
  });
  it('retrieves catalog data from the matching public RU/EN API host', async () => {
    for (const locale of ['ru', 'en'] as const) {
      const fetchImpl = vi.fn(async (_url: string) => ({ status: 200, headers: { get: () => null }, json: async () => ({ result: [{ entries: [{ type: 'Wand' }] }] }) }));
      const client = new TradeClient({ league: 'test', lang: locale, fetchImpl, now: () => 10 });
      expect(await client.itemBases()).toEqual({ locale, updatedAt: 10, types: ['Wand'] });
      expect(fetchImpl.mock.calls[0]?.[0]).toBe(`${locale === 'ru' ? 'https://ru' : 'https://www'}.pathofexile.com/api/trade2/data/items`);
    }
  });
});
describe('last-good catalog cache', () => {
  function setup() {
    const now = bundledCatalog('en').updatedAt + 2 * 86400000;
    const newer = { ...custom, updatedAt: now };
    const port = { now: () => now, read: vi.fn((): unknown => null), write: vi.fn(), fetch: vi.fn(async () => newer) };
    return { port, cache: new BaseCatalogCache(port), newer };
  }
  it('works offline immediately and keeps last good data when updates fail', async () => {
    const { port, cache } = setup(); port.fetch.mockRejectedValue(new Error('offline'));
    expect(cache.get('en')).toBe(bundledCatalog('en'));
    await cache.refreshIfStale('en'); await cache.refreshIfStale('en');
    expect(cache.get('en')).toBe(bundledCatalog('en'));
    expect(port.fetch).toHaveBeenCalledTimes(1); expect(port.write).not.toHaveBeenCalled();
  });
  it('deduplicates concurrent refreshes and persists valid replacements', async () => {
    const { port, cache, newer } = setup();
    await Promise.all([cache.refresh('en'), cache.refresh('en')]);
    expect(port.fetch).toHaveBeenCalledTimes(1); expect(port.write).toHaveBeenCalledWith(newer);
    expect(cache.get('en')).toEqual(newer);
  });
  it('accepts a newer disk cache and falls back on corrupted data', () => {
    const { port, cache, newer } = setup(); port.read.mockReturnValue(newer);
    expect(cache.get('en')).toEqual(newer);
    const second = setup(); second.port.read.mockReturnValue({ ...newer, types: [''] });
    expect(second.cache.get('en')).toBe(bundledCatalog('en'));
  });
  it('does not refresh fresh data and retries a failed update after the cooldown', async () => {
    const { port, cache, newer } = setup(); port.read.mockReturnValue(newer);
    await cache.refreshIfStale('en'); expect(port.fetch).not.toHaveBeenCalled();
    let now = newer.updatedAt + 2 * 86400000; port.now = () => now;
    port.fetch.mockRejectedValueOnce(new Error('offline'));
    await cache.refreshIfStale('en'); await cache.refreshIfStale('en');
    expect(port.fetch).toHaveBeenCalledTimes(1);
    now += 300000; await cache.refreshIfStale('en'); expect(port.fetch).toHaveBeenCalledTimes(2);
  });
  it('keeps a successful update in memory if the disk is read-only', async () => {
    const { port, cache, newer } = setup(); port.write.mockImplementation(() => { throw new Error('read-only'); });
    expect(await cache.refresh('en')).toEqual(newer); expect(cache.get('en')).toEqual(newer);
  });
});
