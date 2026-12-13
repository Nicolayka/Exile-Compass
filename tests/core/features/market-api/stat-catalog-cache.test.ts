import { describe, expect, it, vi } from 'vitest';
import { bundledStats, type StatCatalog } from '../../../../src/core/features/market-api/stat-catalog';
import { StatCatalogCache } from '../../../../src/core/features/market-api/stat-catalog-cache';
describe('stat catalog last-good cache', () => {
  function setup() {
    const now = bundledStats('en').updatedAt + 2 * 86400000;
    const updated: StatCatalog = { locale: 'en', updatedAt: now, entries: [{ id: 'explicit.test', text: '# Life', type: 'explicit' }] };
    const port = { now: () => now, read: vi.fn((): unknown => null), write: vi.fn(), fetch: vi.fn(async () => updated) };
    return { port, cache: new StatCatalogCache(port), updated };
  }
  it('keeps bundled data offline and throttles failing background updates', async () => {
    const { port, cache } = setup(); port.fetch.mockRejectedValue(new Error('offline'));
    await cache.refreshIfStale('en'); await cache.refreshIfStale('en');
    expect(cache.get('en')).toBe(bundledStats('en')); expect(port.fetch).toHaveBeenCalledTimes(1);
  });
  it('deduplicates requests, persists updates and falls back on invalid disk contents', async () => {
    const { port, cache, updated } = setup(); port.read.mockReturnValue({ ...updated, entries: [] });
    expect(cache.get('en')).toBe(bundledStats('en'));
    await Promise.all([cache.refresh('en'), cache.refresh('en')]);
    expect(port.fetch).toHaveBeenCalledTimes(1); expect(port.write).toHaveBeenCalledWith(updated); expect(cache.get('en')).toEqual(updated);
  });
});
