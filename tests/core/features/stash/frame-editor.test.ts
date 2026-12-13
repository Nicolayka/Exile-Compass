import { describe, expect, it } from 'vitest';
import { adjustStashFrame, anchorFromFrame, frameFromAnchor } from '../../../../src/core/features/stash/frame-editor';
const size = { width: 1000, height: 800 };
const frame = { x: 100, y: 160, width: 300, height: 240 };
describe('stash frame geometry', () => {
  it.each(['normal', 'quad'] as const)('converts the entire %s grid between pixels and cell fractions', kind => {
    const anchor = anchorFromFrame(frame, kind, size)!;
    const restored = frameFromAnchor(anchor, kind, size);
    for (const key of ['x', 'y', 'width', 'height'] as const) expect(restored[key]).toBeCloseTo(frame[key], 8);
    expect(anchor.cellWidth).toBeCloseTo(300 / (kind === 'quad' ? 24 : 12) / 1000);
  });
  it('moves by increments while preserving size and clamping inside the game', () => {
    expect(adjustStashFrame(frame, 'position', 17, -13, 5, size, 'normal')).toEqual({ ...frame, x: 115, y: 145 });
    expect(adjustStashFrame(frame, 'position', 2000, -2000, 10, size, 'normal')).toEqual({ ...frame, x: 700, y: 0 });
  });
  it('resizes only from the bottom right and never crosses the opposite corner or game bounds', () => {
    expect(adjustStashFrame(frame, 'size', 17, -13, 5, size, 'normal')).toEqual({ ...frame, width: 315, height: 225 });
    expect(adjustStashFrame(frame, 'size', -2000, 2000, 10, size, 'quad')).toEqual({ ...frame, width: 24, height: 640 });
  });
  it('rejects invalid numbers and out-of-bounds numeric edits', () => {
    for (const rect of [{ ...frame, x: -1 }, { ...frame, width: 0 }, { ...frame, height: NaN }, { ...frame, x: 900 }]) expect(anchorFromFrame(rect, 'normal', size)).toBeNull();
  });
});
