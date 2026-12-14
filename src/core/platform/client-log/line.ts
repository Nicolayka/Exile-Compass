/**
 * Формат строки Client.txt клиента POE2.
 * Файл: `<install-dir>/logs/Client.txt` (сборка 1.0):
 *
 *   2026-12-12 18:44:47 2511031 4915b749 [CRIT Client 1052] Failed to preload UI assets…
 *   дата  время  тик с запуска (мс)  маркер  [уровень Client <pid>] сообщение
 */
export type ClientLogLevel = 'TRACE' | 'DEBUG' | 'INFO' | 'WARN' | 'CRIT' | 'ERROR';

export type ClientLogLine = {
  raw: string;
  date: string;
  time: string;
  /** Миллисекунды от запуска клиента: пригодны только для порядка строк внутри одной сессии. */
  uptimeMs: number;
  marker: string;
  level: string;
  pid: number;
  message: string;
};

const LINE_PATTERN =
  /^(\d{4}[-/]\d{2}[-/]\d{2}) (\d{2}:\d{2}:\d{2}) (\d+) ([0-9a-fA-F]{1,16}) \[([A-Za-z]+) Client (\d+)\] ?(.*)$/;

export function parseClientLine(raw: string): ClientLogLine | null {
  const match = LINE_PATTERN.exec(raw);
  if (!match) {
    return null;
  }

  const [, date, time, uptime, marker, level, pid, message] = match;
  if (date === undefined || time === undefined || uptime === undefined) {
    return null;
  }
  if (marker === undefined || level === undefined || pid === undefined) {
    return null;
  }

  return {
    raw,
    date: date.replaceAll('/', '-'),
    time,
    uptimeMs: Number.parseInt(uptime, 10),
    marker,
    level: level.toUpperCase(),
    pid: Number.parseInt(pid, 10),
    message: message ?? '',
  };
}

/** Время строки в epoch-мс для сортировки журнала (F-31). */
export function clientLineEpochMs(line: ClientLogLine): number {
  const [year, month, day] = line.date.split('-').map((part) => Number.parseInt(part, 10));
  const [hour, minute, second] = line.time.split(':').map((part) => Number.parseInt(part, 10));
  if (
    year === undefined ||
    month === undefined ||
    day === undefined ||
    hour === undefined ||
    minute === undefined ||
    second === undefined
  ) {
    return Number.NaN;
  }
  return new Date(year, month - 1, day, hour, minute, second).getTime();
}
