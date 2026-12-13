export type PriceStats = {
  count: number;
  min: number | null;
  median: number | null;
  max: number | null;
  /** Most frequent price — то, что игрок видит как «рынок». */
  mode: number | null;
  modeCount: number;
};

/**
 * Сводка по ценам объявлений (F-12). Пустой список даёт нулевой результат, а не исключение:
 * панель должна уметь показать «нет объявлений», а не упасть.
 */
export function priceStats(amounts: number[]): PriceStats {
  const values = amounts.filter((value) => Number.isFinite(value) && value >= 0).sort((a, b) => a - b);

  if (values.length === 0) {
    return { count: 0, min: null, median: null, max: null, mode: null, modeCount: 0 };
  }

  const counts = new Map<number, number>();
  let mode = values[0] ?? 0;
  let modeCount = 0;
  for (const value of values) {
    const next = (counts.get(value) ?? 0) + 1;
    counts.set(value, next);
    if (next > modeCount) {
      mode = value;
      modeCount = next;
    }
  }

  const middle = Math.floor(values.length / 2);
  const median =
    values.length % 2 === 1 ? (values[middle] ?? 0) : (((values[middle - 1] ?? 0) + (values[middle] ?? 0)) / 2);

  return {
    count: values.length,
    min: values[0] ?? null,
    median,
    max: values[values.length - 1] ?? null,
    mode,
    modeCount,
  };
}

/** Цена в удобном виде: 1.5 → «1.5», 2 → «2». */
export function formatPrice(value: number | null, currency: string | null): string {
  if (value === null) return '—';
  const rounded = Math.round(value * 100) / 100;
  return `${rounded}${currency ? ` ${currency}` : ''}`;
}
