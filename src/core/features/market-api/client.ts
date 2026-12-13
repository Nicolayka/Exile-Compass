import { parseLeagues, type League } from './leagues';
import { parseStatCatalog, type StatCatalog } from './stat-catalog';
import { parseBaseCatalog, type BaseCatalog } from './base-catalog';
import { retryDelayMs, TokenBucket } from '../../platform/net/rate-limit';
import { buildTooltip } from '../price-check/tooltip';
import type { Lang } from '../../../shared/types';
import { canonicalKey, TtlCache } from './cache';
import type { ListingResponse, SearchBody, SearchResult, TradeListing } from './types';

export type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string },
) => Promise<{
  status: number;
  headers: { get: (name: string) => string | null };
  json: () => Promise<unknown>;
}>;

export type TradeApiErrorKind = 'http' | 'rate' | 'parse' | 'network';

export class TradeApiError extends Error {
  constructor(
    readonly kind: TradeApiErrorKind,
    message: string,
    readonly status?: number,
    readonly retryAfterMs?: number,
  ) {
    super(message);
    this.name = 'TradeApiError';
  }
}

export type TradeClientOptions = {
  /** Override API host; by default ru.pathofexile.com for RU and www.pathofexile.com for EN. */
  host?: string;
  league: string;
  realm?: string;
  fetchImpl?: FetchLike;
  now?: () => number;
  /** Пропускная способность намеренно человеческая: обход лимитов запрещён (Terms of Use, п. 22). */
  bucketCapacity?: number;
  refillPerSecond?: number;
  searchTtlMs?: number;
  listingsTtlMs?: number;
  userAgent?: string;
  /** Язык API-хоста, каталога и текстов тултипа; определяется по скопированному предмету. */
  lang?: Lang;
};

const DEFAULT_HOST = 'https://ru.pathofexile.com';

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

/** Разбор живого ответа `/api/trade2/fetch`. Координаты API нулевые, в UI и в логе — от 1. */
export function parseListings(payload: unknown, lang: Lang = 'ru'): TradeListing[] {
  const root = payload as Partial<ListingResponse> | null;
  const items = Array.isArray(root?.result) ? (root.result as unknown[]) : [];

  return items.map((entry) => {
    const record = entry as Record<string, any>;
    const listing = (record.listing ?? {}) as Record<string, any>;
    const stash = (listing.stash ?? {}) as Record<string, any>;
    const price = (listing.price ?? {}) as Record<string, any>;
    const account = (listing.account ?? {}) as Record<string, any>;
    const item = (record.item ?? {}) as Record<string, any>;
    const x = num(stash.x);
    const y = num(stash.y);

    return {
      id: str(record.id) ?? '',
      whisper: str(listing.whisper),
      tabName: str(stash.name),
      column: x === null ? null : x + 1,
      row: y === null ? null : y + 1,
      price:
        price.amount === undefined && price.currency === undefined
          ? null
          : { amount: num(price.amount) ?? 0, currency: str(price.currency) ?? '' },
      account: account.name ? { name: String(account.name), online: account.online === true } : null,
      indexed: str(listing.indexed),
      method: str(listing.method),
      item: {
        name: str(item.name),
        typeLine: str(item.typeLine),
        baseType: str(item.baseType),
        rarity: str(item.rarity),
        ilvl: num(item.ilvl),
        width: num(item.w),
        height: num(item.h),
        league: str(item.league),
        tooltip: buildTooltip(item, str(listing.note), lang),
      },
    };
  });
}

/**
 * Клиент сайта торговли POE2. Один запрос на действие пользователя, кэш, token bucket,
 * пауза по Retry-After и никаких повторных попыток «вслепую».
 */
export class TradeClient {
  private readonly host: string;
  private readonly realm: string;
  private readonly bucket: TokenBucket;
  private readonly searchCache: TtlCache<SearchResult>;
  private readonly listingsCache: TtlCache<TradeListing[]>;
  private readonly now: () => number;
  private readonly fetchImpl: FetchLike | undefined;
  private readonly userAgent: string;
  private readonly lang: Lang;
  private counters = { requests: 0, cacheHits: 0, rateLimited: 0 };

  constructor(private readonly options: TradeClientOptions) {
    this.host = options.host ?? (options.lang === 'en' ? 'https://www.pathofexile.com' : DEFAULT_HOST);
    this.realm = options.realm ?? 'poe2';
    this.now = options.now ?? (() => Date.now());
    this.fetchImpl = options.fetchImpl;
    this.userAgent = options.userAgent ?? 'MarketRitual/0.1 (open-source trade overlay; not affiliated with GGG)';
    this.lang = options.lang ?? 'ru';
    this.bucket = new TokenBucket(
      { capacity: options.bucketCapacity ?? 3, refillPerSecond: options.refillPerSecond ?? 0.1 },
      this.now,
    );
    this.searchCache = new TtlCache({ now: this.now, ttlMs: options.searchTtlMs ?? 60_000, maxEntries: 50 });
    this.listingsCache = new TtlCache({ now: this.now, ttlMs: options.listingsTtlMs ?? 120_000, maxEntries: 50 });
  }

  get stats(): Readonly<typeof this.counters> {
    return this.counters;
  }

  private searchUrl(): string {
    return `${this.host}/api/trade2/search/${this.realm}/${encodeURIComponent(this.options.league)}`;
  }

  private headers(): Record<string, string> {
    return {
      'content-type': 'application/json',
      accept: 'application/json',
      'x-requested-with': 'XMLHttpRequest',
      origin: this.host,
      referer: `${this.host}/trade2/search/${this.realm}/${encodeURIComponent(this.options.league)}`,
      'user-agent': this.userAgent,
    };
  }

  async leagues(): Promise<League[]> { return parseLeagues(await this.request(`${this.host}/api/trade2/data/leagues`, { method: 'GET' })); }

  async itemStats(): Promise<StatCatalog> {
    const payload = await this.request(`${this.host}/api/trade2/data/stats`, { method: 'GET' });
    try { return parseStatCatalog(payload, this.lang, this.now()); }
    catch (error) { throw new TradeApiError('parse', (error as Error).message); }
  }

  async itemBases(): Promise<BaseCatalog> {
    const payload = await this.request(`${this.host}/api/trade2/data/items`, { method: 'GET' });
    try { return parseBaseCatalog(payload, this.lang, this.now()); }
    catch (error) { throw new TradeApiError('parse', (error as Error).message); }
  }

  async search(body: SearchBody): Promise<SearchResult> {
    const key = canonicalKey(body);
    const cached = this.searchCache.get(key);
    if (cached) {
      this.counters.cacheHits += 1;
      return cached;
    }

    const payload = await this.request(this.searchUrl(), { method: 'POST', body: JSON.stringify(body) });
    const result = payload as Record<string, unknown>;
    const parsed: SearchResult = {
      id: str(result.id) ?? '',
      complexity: num(result.complexity),
      total: num(result.total),
      result: Array.isArray(result.result) ? (result.result as string[]) : [],
    };
    if (parsed.id === '') {
      throw new TradeApiError('parse', 'ответ поиска без id');
    }

    this.searchCache.set(key, parsed);
    return parsed;
  }

  /**
   * Детали объявлений. Сайт принимает не больше 10 id за запрос: с 11 и выше отвечает
   * 400 «Invalid query» (проверено 13.12.2026), поэтому id режутся на пачки.
   */
  async listings(ids: string[], queryId: string, chunkSize = 10): Promise<TradeListing[]> {
    if (ids.length === 0) {
      return [];
    }

    const size = Math.min(Math.max(1, chunkSize), 10);
    const collected: TradeListing[] = [];

    for (let start = 0; start < ids.length; start += size) {
      const batch = ids.slice(start, start + size);
      const cached = this.listingsCache.get(canonicalKey({ ids: batch, queryId }));
      if (cached) {
        this.counters.cacheHits += 1;
        collected.push(...cached);
        continue;
      }

      const idsPath = batch.map((id) => encodeURIComponent(id)).join(',');
      const url =
        `${this.host}/api/trade2/fetch/${idsPath}` +
        `?query=${encodeURIComponent(queryId)}&realm=${encodeURIComponent(this.realm)}`;
      const payload = await this.request(url, { method: 'GET' });
      const parsed = parseListings(payload, this.lang);
      this.listingsCache.set(canonicalKey({ ids: batch, queryId }), parsed);
      collected.push(...parsed);
    }

    return collected;
  }

  /** Schedule a planned rarity-group request without retrying any HTTP response. */
  async waitForRequestSlot(): Promise<void> {
    let delay = this.bucket.msUntilAvailable();
    while (delay > 0) { await new Promise(resolve => setTimeout(resolve, delay)); delay = this.bucket.msUntilAvailable(); }
  }

  private async request(
    url: string,
    init: { method: string; body?: string },
  ): Promise<unknown> {
    if (!this.bucket.tryTake()) {
      this.counters.rateLimited += 1;
      throw new TradeApiError('rate', 'локальная очередь запросов пуста', undefined, this.bucket.msUntilAvailable());
    }

    const doFetch = this.fetchImpl ?? (globalThis.fetch as unknown as FetchLike | undefined);
    if (!doFetch) {
      throw new TradeApiError('network', 'нет реализации fetch');
    }

    let response: Awaited<ReturnType<FetchLike>>;
    try {
      response = await doFetch(url, { method: init.method, headers: this.headers(), body: init.body });
    } catch (error) {
      throw new TradeApiError('network', `запрос не удался: ${(error as Error).message}`);
    }

    this.counters.requests += 1;

    if (response.status === 429) {
      this.counters.rateLimited += 1;
      const wait = retryDelayMs({ attempt: 1, retryAfterHeader: response.headers.get('retry-after') });
      throw new TradeApiError('rate', 'сайт ответил 429 — ждём, не повторяем запрос', 429, wait);
    }

    if (response.status >= 400) {
      // Сайт отвечает телом вида {"error":{"code":2,"message":"Unknown item name"}} — без него ошибка бесполезна.
      let detail = '';
      try {
        const body = (await response.json()) as { error?: { message?: string } };
        if (body?.error?.message) detail = `: ${body.error.message}`;
      } catch {
        /* тело не JSON — оставляем только код */
      }
      throw new TradeApiError('http', `сайт ответил ${response.status}${detail}`, response.status);
    }

    try {
      return await response.json();
    } catch (error) {
      throw new TradeApiError('parse', `ответ не является JSON: ${(error as Error).message}`, response.status);
    }
  }
}
