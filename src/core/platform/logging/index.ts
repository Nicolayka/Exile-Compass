const SECRET_PATTERNS: Array<{ pattern: RegExp; replace: (match: string, ...rest: string[]) => string }> = [
  // token=…, api_key: …, session=…, POESESSID=…
  {
    pattern: /\b(token|api[_-]?key|secret|session|password|POESESSID|auth)\b(\s*[=:]\s*)([^\s;,]+)/gi,
    replace: (match, key: string, sep: string) => `${key}${sep}***`,
  },
  { pattern: /\bBearer\s+[A-Za-z0-9._\-+/=]+/gi, replace: () => 'Bearer ***' },
  { pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, replace: () => '***@***' },
  // IPv4 с портом: адрес инстанса игры в логе клиента не нужен в отчётах
  { pattern: /\b\d{1,3}(\.\d{1,3}){3}(:\d+)?\b/g, replace: () => '***:***' },
  // Длинные шестнадцатеричные идентификаторы объявлений и сессий
  { pattern: /\b[0-9a-f]{24,}\b/gi, replace: () => '***' },
];

/** Маскирование чувствительного перед записью в лог и перед вставкой в техотчёт (F-63, §5 п. 5). */
export function redact(text: string): string {
  let output = text;
  for (const { pattern, replace } of SECRET_PATTERNS) {
    output = output.replace(pattern, replace);
  }
  return output;
}

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export type LogRecord = {
  at: number;
  level: LogLevel;
  scope: string;
  message: string;
};

export function formatRecord(record: LogRecord): string {
  return `${new Date(record.at).toISOString()} ${record.level.toUpperCase().padEnd(5)} [${record.scope}] ${record.message}`;
}

/** Кольцевой буфер для диагностики: держит последние N записей в памяти. */
export class RingBuffer<T> {
  private readonly items: T[] = [];

  constructor(private readonly capacity: number) {
    if (capacity <= 0) {
      throw new Error('RingBuffer: capacity должен быть больше нуля');
    }
  }

  push(item: T): void {
    this.items.push(item);
    if (this.items.length > this.capacity) {
      this.items.shift();
    }
  }

  toArray(): T[] {
    return [...this.items];
  }

  get size(): number {
    return this.items.length;
  }
}
