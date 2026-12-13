import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TradeClient, parseListings, type FetchLike } from '../../../../src/core/features/market-api/client';
import { runPriceCheck } from '../../../../src/core/features/price-check/price-check';
import { matchItemStats, validateSelectedStats } from '../../../../src/core/features/market-api/stat-catalog';
import { parseItemString } from '../../../../src/core/features/price-check/item-parser';
const text = fs.readFileSync('tests/fixtures/magic-wand-ru.txt', 'utf8');
describe('selected ranges through query and both trade caches', () => {
  it('uses different POST bodies and listing-cache entries for base, min and max queries', async () => {
    const posts: Record<string, any>[] = []; let version = 0;
    const fetchImpl: FetchLike = async (url, init) => {
      let body: unknown;
      if (init.method === 'POST') { const query = JSON.parse(init.body!); posts.push(query); version++; body = { id: 'query-' + version, total: version === 1 ? 100 : version === 2 ? 10 : 0, result: version < 3 ? ['listing'] : [] }; }
      else {
        const fixture = JSON.parse(fs.readFileSync('tests/fixtures/trade-fetch-response.json', 'utf8'));
        fixture.result[0].listing.price.amount = version === 1 ? 1 : 7; fixture.result = fixture.result.slice(0, 1); body = fixture;
      }
      return { status: 200, headers: { get: () => null }, json: async () => body };
    };
    const client = new TradeClient({ league: 'test', fetchImpl, now: () => 0, bucketCapacity: 20 });
    const base = await runPriceCheck({ client, readClipboard: () => text, now: () => 0 });
    const rows = matchItemStats(parseItemString(text)); const row = rows.find(row => row.text.startsWith('Наносит'))!;
    const choose = (min: number, max?: number) => validateSelectedStats(rows, [{ row: row.key, id: 'explicit.stat_3015669065', min, ...(max !== undefined ? { max } : {}) }]);
    const filtered = await runPriceCheck({ client, selectedStats: choose(20), readClipboard: () => text, now: () => 0 });
    const none = await runPriceCheck({ client, selectedStats: choose(999, 1000), readClipboard: () => text, now: () => 0 });
    expect(posts).toHaveLength(3); expect(posts[0]!.query.stats).toBeUndefined();
    expect(posts[1]!.query.stats[0].filters[0].value).toEqual({ min: 20 }); expect(posts[2]!.query.stats[0].filters[0].value).toEqual({ min: 999, max: 1000 });
    expect(base.kind).toBe('ok'); expect(filtered.kind).toBe('ok'); expect(none.kind).toBe('no-results');
    if (base.kind === 'ok' && filtered.kind === 'ok') { expect(base.total).toBe(100); expect(filtered.total).toBe(10); expect(base.listings[0]?.price?.amount).toBe(1); expect(filtered.listings[0]?.price?.amount).toBe(7); }
    await runPriceCheck({ client, selectedStats: choose(20), readClipboard: () => text, now: () => 0 }); expect(posts).toHaveLength(3);
  });
});
