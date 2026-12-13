export type CacheOptions = {
  now: () => number;
  ttlMs: number;
  maxEntries?: number;
};

/**
 * Кэш ответов сайта торговли. Нужен не только для скорости: повторный прайс-чек того же предмета
 * не должен порождать запрос, потому что лимиты API обходить нельзя (Terms of Use, п. 22).
 */
export class TtlCache<V> {
  private readonly entries = new Map<string, { value: V; expiresAt: number }>();

  constructor(private readonly options: CacheOptions) {
    if (options.ttlMs <= 0) {
      throw new Error('TtlCache: ttlMs должен быть больше нуля');
    }
  }

  get(key: string): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) {
      return undefined;
    }
    if (entry.expiresAt <= this.options.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: V): void {
    const max = this.options.maxEntries ?? 200;
    this.entries.set(key, { value, expiresAt: this.options.now() + this.options.ttlMs });

    while (this.entries.size > max) {
      const oldest = this.entries.keys().next();
      if (oldest.done) break;
      this.entries.delete(oldest.value);
    }
  }

  invalidate(key: string): void {
    this.entries.delete(key);
  }

  get size(): number {
    return this.entries.size;
  }
}

/** Стабильная подпись запроса: порядок ключей не должен менять ключ кэша. */
export function canonicalKey(payload: unknown): string {
  return JSON.stringify(sortDeep(payload));
}

function sortDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortDeep);
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      sorted[key] = sortDeep(record[key]);
    }
    return sorted;
  }
  return value;
}
