import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

export async function captureTrialScreen(script: string, processId: number, bounds: { x: number; y: number; width: number; height: number }): Promise<string> {
  const { stdout } = await run('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script,
    '-GameProcessId', String(processId), '-Left', String(bounds.x), '-Top', String(bounds.y),
    '-Width', String(bounds.width), '-Height', String(bounds.height),
  ], { windowsHide: true, timeout: 15000, maxBuffer: 6_000_000 });
  const image = stdout.trim();
  if (!/^iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(image)) throw new Error('No game image');
  return 'data:image/png;base64,' + image;
}
