import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseListings, TradeApiError, TradeClient, type FetchLike } from '../../../../src/core/features/market-api/client';
import { canonicalKey, TtlCache } from '../../../../src/core/features/market-api/cache';
import type { SearchBody } from '../../../../src/core/features/market-api/types';

type Stub = { status?: number; headers?: Record<string, string>; body?: unknown };

function fakeFetch(responses: Stub[]) {
  const calls: Array<{ url: string; init: Parameters<FetchLike>[1] }> = [];
  const fn: FetchLike = async (url, init) => {
    const response = responses[Math.min(calls.length, responses.length - 1)] as Stub;
    calls.push({ url, init });
    return {
      status: response.status ?? 200,
      headers: { get: (name) => (response.headers ?? {})[name.toLowerCase()] ?? null },
      json: async () => response.body,
    };
  };
  return { fn, calls };
}

const BODY: SearchBody = {
  query: { status: { option: 'any' }, type: 'Гремящий скипетр' },
  sort: { price: 'asc' },
};

describe('TtlCache', () => {
  it('отдаёт значение до истечения ttl и забывает после', () => {
    let now = 0;
    const cache = new TtlCache<number>({ now: () => now, ttlMs: 1000 });

    cache.set('a', 1);
    now = 999;
    expect(cache.get('a')).toBe(1);
    now = 1000;
    expect(cache.get('a')).toBeUndefined();
  });

  it('ограничивает число записей, вытесняя старые', () => {
    const cache = new TtlCache<number>({ now: () => 0, ttlMs: 1000, maxEntries: 2 });

    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);

    expect(cache.size).toBe(2);
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('c')).toBe(3);
  });

  it('проверяет параметры и подпись', () => {
    expect(() => new TtlCache({ now: () => 0, ttlMs: 0 })).toThrowError();
    expect(canonicalKey({ b: 1, a: [2, { d: 4, c: 3 }] })).toBe(canonicalKey({ a: [2, { c: 3, d: 4 }], b: 1 }));
  });
});

describe('TradeClient', () => {
  it('строит подтвержденный URL, заголовки и тело поиска', async () => {
    const { fn, calls } = fakeFetch([{ body: { id: 'Q1', complexity: 10, result: ['a1'] } }]);
    const client = new TradeClient({ league: 'Conquerors of Wraeclast', fetchImpl: fn, now: () => 0 });

    const result = await client.search(BODY);

    expect(calls[0]?.url).toBe('https://ru.pathofexile.com/api/trade2/search/poe2/Conquerors%20of%20Wraeclast');
    expect(calls[0]?.init.method).toBe('POST');
    expect(calls[0]?.init.headers['x-requested-with']).toBe('XMLHttpRequest');
    expect(calls[0]?.init.headers['content-type']).toBe('application/json');
    expect(calls[0]?.init.headers.origin).toBe('https://ru.pathofexile.com');
    expect(JSON.parse(calls[0]?.init.body ?? '{}')).toEqual(BODY);
    expect(result).toEqual({ id: 'Q1', complexity: 10, total: null, result: ['a1'] });
  });

  it('повторный тот же запрос берётся из кэша и не идёт в сеть', async () => {
    const { fn, calls } = fakeFetch([{ body: { id: 'Q1', result: [] } }]);
    const client = new TradeClient({ league: 'L', fetchImpl: fn, now: () => 0 });

    await client.search(BODY);
    await client.search(BODY);

    expect(calls.length).toBe(1);
    expect(client.stats.cacheHits).toBe(1);
  });

  it('обрабатывает последовательные поиски с разными телами', async () => {
    const { fn, calls } = fakeFetch([{ body: { id: 'Q1', result: [] } }]);
    const client = new TradeClient({
      league: 'L',
      fetchImpl: fn,
      now: () => 0,
    });

    for (let index = 0; index < 6; index++) {
      expect(await client.search({ ...BODY, query: { ...BODY.query, type: 'Предмет ' + index } })).toMatchObject({ id: 'Q1' });
    }
    expect(calls.length).toBe(6);
  });

  it('на 429 ждёт Retry-After и не повторяет запрос', async () => {
    const { fn, calls } = fakeFetch([{ status: 429, headers: { 'retry-after': '3' }, body: {} }]);
    const client = new TradeClient({ league: 'L', fetchImpl: fn, now: () => 0 });

    const error = await client.search(BODY).catch((e) => e);

    expect((error as TradeApiError).kind).toBe('rate');
    expect((error as TradeApiError).retryAfterMs).toBe(3000);
    expect(calls.length).toBe(1);
    expect(client.stats.rateLimited).toBe(1);
  });

  it('сообщение об ошибке сайта берётся из тела ответа', async () => {
    const { fn } = fakeFetch([{ status: 400, body: { error: { code: 2, message: 'Unknown item name' } } }]);
    const client = new TradeClient({ league: 'L', fetchImpl: fn, now: () => 0 });

    const error = await client.search(BODY).catch((e) => e);

    expect((error as TradeApiError).kind).toBe('http');
    expect((error as TradeApiError).message).toContain('Unknown item name');
  });

  it('ошибку сети и не-JSON различает', async () => {
    const broken = fakeFetch([{ status: 500, body: {} }]);
    const http = new TradeClient({ league: 'L', fetchImpl: broken.fn, now: () => 0 });
    await expect(http.search(BODY)).rejects.toMatchObject({ kind: 'http', status: 500 });

    const throwing: FetchLike = async () => {
      throw new Error('ECONNRESET');
    };
    const net = new TradeClient({ league: 'L', fetchImpl: throwing, now: () => 0 });
    await expect(net.search(BODY)).rejects.toMatchObject({ kind: 'network' });
  });

  it('fetch отдаёт объявления с координатами на живом ответе сайта', async () => {
    const payload = JSON.parse(fs.readFileSync(path.join('tests', 'fixtures', 'trade-fetch-response.json'), 'utf8'));
    const { fn, calls } = fakeFetch([{ body: payload }]);
    const client = new TradeClient({ league: 'Conquerors of Wraeclast', fetchImpl: fn, now: () => 0 });

    const listings = await client.listings(['a9989487829b3043d5237d01699482013eff454b2e518fbde00b453be7594644'], 'Q1');

    expect(calls[0]?.url).toContain('/api/trade2/fetch/');
    expect(calls[0]?.url).toContain('realm=poe2');
    expect(calls[0]?.url).toContain('query=Q1');
    expect(listings.length).toBe(2);
    expect(listings[0]?.account?.online).toBe(false);
    expect(listings[1]?.account?.online).toBe(true);
    expect(listings[0]).toMatchObject({
      tabName: '~price 100 exalted',
      column: 1,
      row: 12,
      price: { amount: 100, currency: 'exalted' },
      method: 'psapi',
      item: { width: 2, height: 3, rarity: 'Rare', ilvl: 15, league: 'Conquerors of Wraeclast' },
    });
  });

  it('режет id на пачки по 10: сайт отвергает больше', async () => {
    const { fn, calls } = fakeFetch([{ body: { result: [] } }]);
    const client = new TradeClient({
      league: 'L',
      fetchImpl: fn,
      now: () => 0,
    });

    await client.listings(Array.from({ length: 12 }, (_, i) => `id${i}`), 'Q1');

    expect(calls.length).toBe(2);
    expect(calls[0]?.url.split('/fetch/')[1]?.split('?')[0]?.split(',').length).toBe(10);
    expect(calls[1]?.url.split('/fetch/')[1]?.split('?')[0]).toBe('id10,id11');
  });

  it('пустой список id не порождает запрос', async () => {
    const { fn, calls } = fakeFetch([{ body: { result: [] } }]);
    const client = new TradeClient({ league: 'L', fetchImpl: fn, now: () => 0 });

    expect(await client.listings([], 'Q1')).toEqual([]);
    expect(calls.length).toBe(0);
  });
});

describe('parseListings', () => {
  it.each([
    [true, true],
    [{ league: 'Standard' }, true],
    [{ league: 'Standard', status: 'afk' }, true],
    [false, false],
    [null, false],
    [undefined, false],
    ['online', false],
    [[], false],
  ])('разбирает статус продавца %j как %s', (online, expected) => {
    const [listing] = parseListings({ result: [{ id: 'seller', listing: { account: { name: 'Seller', online } } }] });
    expect(listing?.account?.online).toBe(expected);
  });

  it('терпит отсутствующие блоки', () => {
    const [listing] = parseListings({ result: [{ id: 'x' }] });

    expect(listing).toMatchObject({ id: 'x', tabName: null, column: null, row: null, price: null, account: null });
  });
});

it('retains the official listing whisper and distinguishes listings without a message', () => {
  const listings = parseListings({ result: [{ id: 'one', listing: { whisper: '@SyntheticSeller Hi, I would like to buy your item' } }, { id: 'two', listing: {} }] });
  expect(listings[0]!.whisper).toBe('@SyntheticSeller Hi, I would like to buy your item');
  expect(listings[1]!.whisper).toBeNull();
});
