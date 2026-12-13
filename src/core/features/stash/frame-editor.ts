import type { Rect, Size } from '../../../shared/types';
import type { StashAnchor } from './highlight';
export type GridKind = 'normal' | 'quad';
export function frameFromAnchor(anchor: StashAnchor, kind: GridKind, size: Size): Rect {
  const cells = kind === 'quad' ? 24 : 12;
  return { x: anchor.originX * size.width, y: anchor.originY * size.height, width: anchor.cellWidth * cells * size.width, height: anchor.cellHeight * cells * size.height };
}
export function anchorFromFrame(rect: Rect, kind: GridKind, size: Size): StashAnchor | null {
  if (![rect.x, rect.y, rect.width, rect.height, size.width, size.height].every(Number.isFinite) || size.width <= 0 || size.height <= 0 || rect.x < 0 || rect.y < 0 || rect.width <= 0 || rect.height <= 0 || rect.x + rect.width > size.width + .001 || rect.y + rect.height > size.height + .001) return null;
  const cells = kind === 'quad' ? 24 : 12;
  return { originX: rect.x / size.width, originY: rect.y / size.height, cellWidth: rect.width / cells / size.width, cellHeight: rect.height / cells / size.height };
}
export function initialStashFrame(size: Size): Rect {
  const side = Math.max(1, Math.min(size.width * .4, size.height * .6));
  return { x: Math.round(size.width * .05), y: Math.round(size.height * .15), width: Math.floor(side), height: Math.floor(side) };
}
/** Fixed opposite corner; pointer deltas advance in explicit pixel increments. */
export function adjustStashFrame(original: Rect, mode: 'position' | 'size', dx: number, dy: number, step: number, size: Size, kind: GridKind): Rect {
  const increment = [1, 5, 10].includes(step) ? step : 1;
  const x = Math.round(dx / increment) * increment, y = Math.round(dy / increment) * increment;
  const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
  if (mode === 'position') return { ...original, x: clamp(original.x + x, 0, size.width - original.width), y: clamp(original.y + y, 0, size.height - original.height) };
  const min = kind === 'quad' ? 24 : 12;
  return { ...original, width: clamp(original.width + x, Math.min(min, size.width - original.x), size.width - original.x), height: clamp(original.height + y, Math.min(min, size.height - original.y), size.height - original.y) };
}
