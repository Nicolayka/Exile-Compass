import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createInterface } from 'node:readline';
import type { Rect } from '../shared/types';
import {isSekhemaMapText} from '../core/features/sekhema-auto-open';

/** Local OCR worker returns a boolean only. A timeout destroys the worker and any pending capture. */
export class FarmPauseReader {
  private child: ChildProcessWithoutNullStreams | null = null;
  private pending: ((value: boolean | null) => void) | null = null;
  private timeout: ReturnType<typeof setTimeout> | undefined;
  private retryAfter = 0;

  constructor(private readonly script: string,private readonly mode:'pause'|'trial-map'='pause') {}

  read(pid: number, bounds: Rect): Promise<boolean | null> {
    if (process.platform !== 'win32' || this.pending || Date.now() < this.retryAfter) return Promise.resolve(null);
    if (!this.child) this.start();
    const child = this.child!;
    // Sample the central band of the game, where the pause banner is drawn.
    const region = {
      pid,
      x: Math.round(bounds.x + bounds.width * (this.mode==='trial-map'?0.24:0.22)),
      y: Math.round(bounds.y + bounds.height * (this.mode==='trial-map'?0.06:0)),
      width: Math.min(2400, Math.round(bounds.width * (this.mode==='trial-map'?0.52:0.56))),
      height: Math.min(1600, Math.round(bounds.height * (this.mode==='trial-map'?0.26:0.65))),
    };
    if (region.width < 80 || region.height < 50) return Promise.resolve(null);
    return new Promise(resolve => {
      this.pending = resolve;
      this.timeout = setTimeout(() => this.fail(child), 7000);
      child.stdin.write(`${JSON.stringify(region)}\n`, error => { if (error) this.fail(child); });
    });
  }

  stop(): void {
    const child = this.child;
    this.child = null;
    this.finish(null);
    if (child) child.kill();
  }

  private start(): void {
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', this.script,...(this.mode==='trial-map'?['-ReadTrialMap']:[])], { windowsHide: true });
    this.child = child;
    child.stderr.resume();
    child.stdin.on('error', () => this.fail(child));
    const output = createInterface({ input: child.stdout });
    output.on('line', line => {
      if (this.child !== child) return;
      if (line === 'unavailable') this.fail(child);
      else if(this.mode==='trial-map'&&line.startsWith('[')){
        try{const lines:unknown=JSON.parse(line);this.finish(Array.isArray(lines)&&lines.every(s=>typeof s==='string')?isSekhemaMapText(lines):null);}catch{this.finish(null);}
      }
      else if (line === 'paused' || line === 'running' || line === 'unknown') this.finish(line === 'unknown' ? null : line === 'paused');
    });
    child.on('error', () => this.fail(child));
    child.on('exit', () => { output.close(); this.fail(child); });
  }

  private fail(child: ChildProcessWithoutNullStreams): void {
    if (this.child !== child) return;
    this.retryAfter = Date.now() + 30000;
    this.stop();
  }

  private finish(value: boolean | null): void {
    clearTimeout(this.timeout);
    const pending = this.pending;
    this.pending = null;
    pending?.(value);
  }
}
