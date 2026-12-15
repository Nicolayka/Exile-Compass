import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { defaultSettings, mergeSettings, type Settings } from '../core/platform/settings';
import { formatRecord, redact, RingBuffer, type LogRecord, type LogLevel } from '../core/platform/logging';

/** User preferences in the active ExileCompass profile. */
export class SettingsStore {
  private cached: Settings | null = null;
  readonly problems: string[] = [];

  constructor(private readonly directory = () => app.getPath('userData')) {}

  get file(): string {
    return path.join(this.directory(), 'settings.json');
  }

  load(): Settings {
    if (this.cached) {
      return this.cached;
    }

    let raw: unknown = null;
    try {
      raw = JSON.parse(fs.readFileSync(this.file, 'utf8')) as unknown;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') {
        this.problems.push(`settings.json не читается: ${redact(String(error))}`);
      }
    }

    const merged = mergeSettings(raw);
    this.problems.push(...merged.problems);
    this.cached = merged.settings;

    if (raw === null) {
      this.save(merged.settings);
    }
    return merged.settings;
  }

  update(patch: (settings: Settings) => void): Settings {
    const settings = this.load();
    patch(settings);
    this.cached = settings;
    this.save(settings);
    return settings;
  }

  private save(settings: Settings): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const temp = `${this.file}.tmp`;
    fs.writeFileSync(temp, `${JSON.stringify(settings, null, 2)}\n`, 'utf8');
    fs.renameSync(temp, this.file);
  }
}

/** Кольцевой буфер в памяти плюс файл в профиле. На диск пишется только результат redact(). */
export class Diagnostics {
  private readonly buffer = new RingBuffer<LogRecord>(800);

  constructor(private readonly directory = () => app.getPath('userData')) {}

  get dir(): string {
    return path.join(this.directory(), 'logs');
  }

  get file(): string {
    return path.join(this.dir, 'latest.log');
  }

  log(level: LogLevel, scope: string, message: string): void {
    const record: LogRecord = { at: Date.now(), level, scope, message: redact(message) };
    this.buffer.push(record);
    try {
      fs.mkdirSync(this.dir, { recursive: true });
      fs.appendFileSync(this.file, `${formatRecord(record)}\n`, 'utf8');
    } catch {
      // Лог не должен ронять приложение: если диск недоступен, остаётся кольцевой буфер.
    }
  }

  /** Собрать отчёт (F-63): последние записи с маскированием. Возвращает путь к файлу. */
  dump(): string {
    const content = this.buffer.toArray().map(formatRecord).join('\n');
    const target = path.join(this.dir, `report-${new Date().toISOString().replaceAll(':', '-')}.log`);
    fs.mkdirSync(this.dir, { recursive: true });
    fs.writeFileSync(target, `${redact(content)}\n`, 'utf8');
    return target;
  }
}
