import fs from 'node:fs';
import { LogTailer } from '../core/platform/client-log/tailer';

export type TradeLogStatus = 'disabled' | 'waiting' | 'reading' | 'error';

/** Opens only the selected log, reads bounded byte ranges and closes every handle after polling. */
export class TradeLogMonitor {
  private tailer: LogTailer | null = null;
  private fd: number | null = null;
  private stat: fs.Stats | null = null;
  private file = '';
  private configKey = '';
  private candidates: string[] = [];
  status: TradeLogStatus = 'disabled';
  configure(enabled: boolean, candidates: string[]): boolean {
    const key = JSON.stringify({ enabled, candidates });
    if (key === this.configKey) return false;
    this.configKey = key;
    this.candidates = enabled ? candidates : [];
    this.tailer = null;
    this.status = enabled ? 'waiting' : 'disabled';
    if (enabled) this.poll(); // Establish EOF immediately; never replay existing chat on enabling.
    return true;
  }
  recentLines(): string[] {
    if (!this.candidates.length) return [];
    const file = this.candidates.find(file => fs.existsSync(file));
    if (!file) return [];
    let fd: number | undefined;
    try {
      fd = fs.openSync(file, 'r'); const size = fs.fstatSync(fd).size;
      const from = Math.max(0, size - 262144); const buffer = Buffer.alloc(size - from);
      const count = fs.readSync(fd, buffer, 0, buffer.length, from);
      const lines = buffer.subarray(0, count).toString('utf8').split(/\r?\n/);
      return from ? lines.slice(1) : lines;
    } catch { return []; }
    finally { if (fd !== undefined) fs.closeSync(fd); }
  }
  /** Read the prefix before live tailing began without loading the complete log into memory. */
  scanHistory(observe: (line: string) => void, signal: AbortSignal): Promise<void> | null {
    if (!this.tailer || !this.file) return null;
    return this.readHistory(this.file, this.tailer.position, observe, signal);
  }
  private async readHistory(file: string, end: number, observe: (line: string) => void, signal: AbortSignal): Promise<void> {
    if (end === 0) return;
    const stream = fs.createReadStream(file, { end: end - 1, encoding: 'utf8', signal });
    let pending = '';
    for await (const chunk of stream) {
      const lines = (pending + chunk).split('\n');
      pending = lines.pop() ?? '';
      for (const line of lines) observe(line);
    }
  }
  poll(): string[] {
    if (!this.candidates.length) return [];
    this.file = this.candidates.find(file => fs.existsSync(file)) ?? '';
    if (!this.file) { this.status = 'waiting'; return []; }
    try {
      this.fd = fs.openSync(this.file, 'r');
      this.stat = fs.fstatSync(this.fd);
      this.tailer ??= new LogTailer({
        size: () => this.stat!.size,
        identity: () => `${this.file}|${this.stat!.dev}|${this.stat!.ino}|${this.stat!.birthtimeMs}`,
        readRange: (from, to) => {
          const buffer = Buffer.alloc(to - from);
          const count = fs.readSync(this.fd!, buffer, 0, buffer.length, from);
          return buffer.subarray(0, count);
        },
      }, { startAtEnd: true });
      const lines = this.tailer.poll();
      this.status = 'reading';
      return lines;
    } catch { this.status = 'error'; return []; }
    finally {
      if (this.fd !== null) { try { fs.closeSync(this.fd); } catch { this.status = 'error'; } }
      this.fd = null; this.stat = null;
    }
  }
}
