import type { Rect } from '../../../shared/types';

export type WindowCorrection = { x: number; y: number; width: number; height: number };
export const zeroCorrection = (): WindowCorrection => ({ x: 0, y: 0, width: 0, height: 0 });

export function validRect(value: unknown): value is Rect {
  if (!value || typeof value !== 'object') return false;
  const r = value as Rect;
  return [r.x, r.y, r.width, r.height].every(Number.isFinite) && r.width >= 1 && r.height >= 1;
}

/** Manual bounds override detection; corrections continue following automatic bounds. All values are DIP. */
export function resolveGameWindow(detected: Rect | null, manual: Rect | null, correction: WindowCorrection): Rect | null {
  const base = manual ?? detected;
  if (!validRect(base)) return null;
  const result = {
    x: Math.round(base.x + correction.x), y: Math.round(base.y + correction.y),
    width: Math.round(base.width + correction.width), height: Math.round(base.height + correction.height),
  };
  return validRect(result) ? result : null;
}
