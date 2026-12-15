import { parseItemString } from './item-parser';
import type { Point, Rect } from '../../../shared/types';

export type CaptureError = 'no-game' | 'focus-lost' | 'target-changed' | 'cursor-moved' | 'keys-held' | 'copy-timeout' | 'clipboard-error' | 'input-error' | 'not-item' | 'disabled' | 'busy';
export type CaptureTarget = { identity: string; processId: number; bounds: Rect; cursor: Point };
export type CaptureResult = { kind: 'ok'; text: string; target: CaptureTarget } | { kind: 'error'; code: CaptureError; target?: CaptureTarget };
export type CapturePort = {
  target: () => CaptureTarget | null;
  enabled: () => boolean;
  /** Copy modifiers and C have been released; unrelated held keys are not blockers. */
  keysReleased: () => boolean;
  clipboardSequence: () => number;
  clipboardOwnerProcess: () => number | null;
  readText: () => Promise<string>;
  sendCopy: (target: CaptureTarget) => boolean | Promise<boolean>;
  now: () => number;
  wait: (ms: number) => Promise<void>;
};

function contextError(initial: CaptureTarget, current: CaptureTarget | null): CaptureError | null {
  if (!current) return 'focus-lost';
  if (current.identity !== initial.identity || current.processId !== initial.processId ||
    ['x', 'y', 'width', 'height'].some(key => current.bounds[key as keyof Rect] !== initial.bounds[key as keyof Rect])) return 'target-changed';
  if (Math.hypot(current.cursor.x - initial.cursor.x, current.cursor.y - initial.cursor.y) > 4) return 'cursor-moved';
  return null;
}

/** A fresh clipboard generation is required even if its text equals the previously checked item. */
export async function captureHoveredItem(port: CapturePort): Promise<CaptureResult> {
  let initial: CaptureTarget | null = null;
  const failure = (code: CaptureError): CaptureResult => ({ kind: 'error', code, ...(initial ? { target: initial } : {}) });
  const check = (): CaptureError | null => !port.enabled() ? 'disabled' : contextError(initial!, port.target());
  try {
    if (!port.enabled()) return failure('disabled');
    initial = port.target();
    if (!initial) return failure('no-game');
    const releaseDeadline = port.now() + 1200;
    while (!port.keysReleased()) {
      const error = check(); if (error) return failure(error);
      if (port.now() >= releaseDeadline) return failure('keys-held');
      await port.wait(20);
    }
    // Let the game restore the hovered tooltip after hiding an old overlay panel.
    await port.wait(40);
    const error = check(); if (error) return failure(error);
    if (!port.keysReleased()) return failure('keys-held');
    let readFailed = false;
    // The game can miss the first chord while restoring its tooltip. Retry only
    // when nothing was copied; never replace a fresh foreign/invalid clipboard.
    for (let attempt = 0; attempt < 2; attempt++) {
      const previousSequence = port.clipboardSequence();
      if (!await port.sendCopy(initial)) return failure('input-error');
      const copyDeadline = port.now() + 1200;
      while (port.now() < copyDeadline) {
        const error = check(); if (error) return failure(error);
        const sequence = port.clipboardSequence();
        if (sequence !== previousSequence) {
          const owner = port.clipboardOwnerProcess();
          if (owner === null || owner === initial.processId) {
            try {
              const text = (await port.readText()).trim();
              const error = check(); if (error) return failure(error);
              if (port.now() >= copyDeadline) break;
              if (sequence === port.clipboardSequence() && text) {
                const ownerAfter = port.clipboardOwnerProcess();
                if (ownerAfter !== null && ownerAfter !== initial.processId) { await port.wait(20); continue; }
                const item = parseItemString(text);
                if (item.itemClass === 'unknown' || item.baseType === 'unknown' || item.rarity === 'unknown') return failure('not-item');
                return { kind: 'ok', text, target: initial };
              }
            } catch { readFailed = true; }
          }
        }
        await port.wait(20);
      }
      if (port.clipboardSequence() !== previousSequence || readFailed) break;
      if (attempt === 0) {
        await port.wait(120);
        const error = check(); if (error) return failure(error);
        if (!port.keysReleased()) return failure('keys-held');
      }
    }
    return failure(readFailed ? 'clipboard-error' : 'copy-timeout');
  } catch { return failure('input-error'); }
}
