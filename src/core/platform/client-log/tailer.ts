export type LogReader = {
  size: () => number;
  readRange: (from: number, to: number) => string | Uint8Array;
  /** Stable file identity, not mtime: appending must not look like rotation. */
  identity?: () => string;
};

export type TailerOptions = { maxPendingBytes?: number; maxReadBytes?: number; startAtEnd?: boolean };

/** Incremental UTF-8 tailing with bounded reads, partial lines and rotation support. */
export class LogTailer {
  private offset = 0;
  private pending = '';
  private droppedBytes = 0;
  private resyncing = false;
  private started = false;
  private generation: string | undefined;
  private decoder = new TextDecoder('utf-8');
  private readonly maxPendingBytes: number;
  private readonly maxReadBytes: number;

  constructor(private readonly reader: LogReader, private readonly options: TailerOptions = {}) {
    this.maxPendingBytes = options.maxPendingBytes ?? 256 * 1024;
    this.maxReadBytes = options.maxReadBytes ?? 256 * 1024;
    if (this.maxPendingBytes < 1 || this.maxReadBytes < 1) throw new Error('Invalid tailer limits');
  }

  poll(): string[] {
    const size = this.reader.size();
    const identity = this.reader.identity?.();
    if (!this.started) {
      this.started = true;
      this.generation = identity;
      if (this.options.startAtEnd) {
        this.offset = size;
        if (size > 0) {
          const last = this.reader.readRange(size - 1, size);
          this.resyncing = typeof last === 'string' ? last !== '\n' : last[0] !== 10;
        }
        return [];
      }
    }
    if (size < this.offset || identity !== this.generation) {
      this.clear();
      this.generation = identity;
    }
    if (size === this.offset) return [];
    const chunk = this.reader.readRange(this.offset, Math.min(size, this.offset + this.maxReadBytes));
    this.offset += typeof chunk === 'string' ? chunk.length : chunk.byteLength;
    let text = typeof chunk === 'string' ? chunk : this.decoder.decode(chunk, { stream: true });
    if (this.resyncing) {
      const boundary = text.indexOf('\n');
      if (boundary < 0) { this.droppedBytes += new TextEncoder().encode(text).length; return []; }
      text = text.slice(boundary + 1);
      this.resyncing = false;
    }
    const parts = (this.pending + text).split('\n');
    this.pending = parts.pop() ?? '';
    if (new TextEncoder().encode(this.pending).length > this.maxPendingBytes) {
      this.droppedBytes += new TextEncoder().encode(this.pending).length;
      this.pending = '';
      this.resyncing = true;
    }
    return parts.filter(line => {
      const bytes = new TextEncoder().encode(line).length;
      if (bytes <= this.maxPendingBytes) return true;
      this.droppedBytes += bytes; return false;
    }).map(line => line.endsWith('\r') ? line.slice(0, -1) : line);
  }

  flush(): string[] {
    if (!this.pending || this.resyncing) return [];
    const line = this.pending;
    this.pending = '';
    return [line];
  }
  private clear(): void {
    this.offset = 0; this.pending = ''; this.resyncing = false; this.decoder = new TextDecoder('utf-8');
  }
  reset(): void { this.clear(); this.started = false; this.generation = undefined; }
  get position(): number { return this.offset; }
  get dropped(): number { return this.droppedBytes; }
}
