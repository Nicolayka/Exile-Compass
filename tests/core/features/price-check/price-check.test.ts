import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatPrice, priceStats } from '../../../../src/core/features/price-check/price-stats';
import { runPriceCheck, type PriceCheckClient } from '../../../../src/core/features/price-check/price-check';
import { TradeApiError, parseListings } from '../../../../src/core/features/market-api/client';
import type { TradeListing } from '../../../../src/core/features/market-api/types';

const live = JSON.parse(fs.readFileSync(path.join('tests', 'fixtures', 'trade-fetch-response.json'), 'utf8'));
const liveListings: TradeListing[] = parseListings(live);
const itemText = fs.readFileSync(path.join('fixtures', 'clipboard', '2026-12-12T21-15-03__003-Нательные доспехи.txt'), 'utf8');

function clientWith(overrides: Partial<PriceCheckClient>): PriceCheckClient {
  return {
    search: async () => ({ id: 'Q1', result: ['a', 'b'] }),
    listings: async () => liveListings,
    ...overrides,
  };
}

const clock = () => {
  let now = 1000;
  return { now: () => now, advance: (ms: number) => (now += ms) };
};

describe('priceStats', () => {
  it('считает минимум, медиану, моду и количество', () => {
    expect(priceStats([5, 1, 1, 3])).toMatchObject({ count: 4, min: 1, median: 2, max: 5, mode: 1, modeCount: 2 });
  });

  it('на пустом списке даёт нули, а не исключение', () => {
    expect(priceStats([])).toEqual({ count: 0, min: null, median: null, max: null, mode: null, modeCount: 0 });
  });

  it('игнорирует нечисловые и отрицательные цены', () => {
    expect(priceStats([2, Number.NaN, -5, 4]).count).toBe(2);
  });

  it('форматирует цену', () => {
    expect(formatPrice(1.5, 'exalted')).toBe('1.5 exalted');
    expect(formatPrice(null, 'divine')).toBe('—');
  });
});

describe('runPriceCheck', () => {
  it('полный путь: предмет → запрос → сводка по живым объявлениям', async () => {
    const time = clock();
    const outcome = await runPriceCheck({
      client: clientWith({}),
      readClipboard: () => itemText,
      now: time.now,
    });
    time.advance(300);

    expect(outcome.kind).toBe('ok');
    if (outcome.kind !== 'ok') return;

    expect(outcome.item.baseType).toBe('Вощёный плащ');
    expect(outcome.body.query.type).toBe('Вощёный плащ');
    expect(outcome.body.query.status).toEqual({ option: 'online' });
    expect(outcome.listings.length).toBe(2);
    // В живом ответе две цены: 100 и 999 exalted.
    expect(outcome.stats).toMatchObject({ count: 2, min: 100, max: 999, median: 549.5 });
    expect(outcome.currency).toBe('exalted');
    expect(outcome.unresolved.length).toBe(outcome.item.mods.length);
  });

  it('keeps different currencies separate and excludes invalid prices', async () => {
    const template = liveListings[0]!;
    const prices = [
      { amount: 2, currency: 'divine' }, { amount: 100, currency: 'exalted' },
      { amount: 4, currency: 'divine' }, { amount: -1, currency: 'exalted' },
      { amount: 99, currency: '' }, null,
    ];
    const outcome = await runPriceCheck({
      client: clientWith({ listings: async () => prices.map(price => ({ ...template, price })) }),
      readClipboard: () => itemText, now: () => 1000,
    });
    expect(outcome.kind).toBe('ok');
    if (outcome.kind !== 'ok') return;
    expect(outcome.summaries).toEqual([
      { currency: 'divine', stats: expect.objectContaining({ count: 2, min: 2, median: 3 }) },
      { currency: 'exalted', stats: expect.objectContaining({ count: 1, min: 100, median: 100 }) },
    ]);
    expect(outcome.currency).toBeNull();
    expect(outcome.stats.count).toBe(0);
  });

  it('пустой буфер отличается от «не предмет»', async () => {
    const time = clock();
    const empty = await runPriceCheck({ client: clientWith({}), readClipboard: () => '   ', now: time.now });
    const junk = await runPriceCheck({ client: clientWith({}), readClipboard: () => 'просто текст', now: time.now });

    expect(empty.kind).toBe('empty-clipboard');
    expect(junk.kind).toBe('not-an-item');
  });

  it('пустая выдача поиска — отдельное состояние панели', async () => {
    const time = clock();
    const outcome = await runPriceCheck({
      client: clientWith({ search: async () => ({ id: 'Q1', result: [] }) }),
      readClipboard: () => itemText,
      now: time.now,
    });

    expect(outcome.kind).toBe('no-results');
  });

  it('локальный лимит не показывается как ошибка сайта', async () => {
    const time = clock();
    const outcome = await runPriceCheck({
      client: clientWith({ search: async () => { throw new TradeApiError('rate', 'очередь пуста', undefined, 4200); } }),
      readClipboard: () => itemText,
      now: time.now,
    });

    expect(outcome).toEqual({ kind: 'rate-limited', retryAfterMs: 4200 });
  });

  it('ошибку fetch отличает от ошибки search', async () => {
    const time = clock();
    const outcome = await runPriceCheck({
      client: clientWith({ listings: async () => { throw new TradeApiError('http', 'сайт ответил 503', 503); } }),
      readClipboard: () => itemText,
      now: time.now,
    });

    expect(outcome).toMatchObject({ kind: 'error', where: 'listings' });
  });
});
