export type RateLimitConfig = {
  /** Сколько запросов разрешено «на руках». */
  capacity: number;
  /** Восполнение токенов в секунду. */
  refillPerSecond: number;
};

/**
 * Token bucket для соблюдения лимитов сайта торговли (§5 п. 4).
 * Часы инъекционные, чтобы интервалы проверялись тестами без ожидания.
 */
export class TokenBucket {
  private tokens: number;
  private lastRefill: number;

  constructor(
    private readonly config: RateLimitConfig,
    private readonly now: () => number = () => Date.now(),
  ) {
    if (config.capacity <= 0 || config.refillPerSecond <= 0) {
      throw new Error('TokenBucket: capacity и refillPerSecond должны быть больше нуля');
    }
    this.tokens = config.capacity;
    this.lastRefill = this.now();
  }

  private refill(): void {
    const at = this.now();
    const elapsedMs = Math.max(0, at - this.lastRefill);
    if (elapsedMs === 0) {
      return;
    }
    this.tokens = Math.min(this.config.capacity, this.tokens + (elapsedMs / 1000) * this.config.refillPerSecond);
    this.lastRefill = at;
  }

  tryTake(count = 1): boolean {
    this.refill();
    if (this.tokens >= count) {
      this.tokens -= count;
      return true;
    }
    return false;
  }

  /** Сколько миллисекунд ждать до появления count токенов. */
  msUntilAvailable(count = 1): number {
    this.refill();
    if (this.tokens >= count) {
      return 0;
    }
    return Math.ceil(((count - this.tokens) / this.config.refillPerSecond) * 1000);
  }
}

/**
 * Задержка перед повтором. `Retry-After` важнее экспоненциального роста; верхняя граница обязательна,
 * иначе после аварии мы устроим шквал повторных запросов.
 */
export function retryDelayMs(options: {
  attempt: number;
  baseMs?: number;
  capMs?: number;
  retryAfterHeader?: string | null;
}): number {
  const base = options.baseMs ?? 1000;
  const cap = options.capMs ?? 60_000;
  const header = options.retryAfterHeader?.trim();

  if (header) {
    const seconds = Number.parseInt(header, 10);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(cap, seconds * 1000);
    }
    const date = Date.parse(header);
    if (!Number.isNaN(date)) {
      return Math.min(cap, Math.max(0, date - Date.now()));
    }
  }

  const exponential = base * 2 ** Math.max(0, options.attempt - 1);
  const jitter = exponential * 0.2 * Math.random();
  return Math.min(cap, Math.round(exponential + jitter));
}
