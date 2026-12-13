import { describe, expect, it } from 'vitest';
import { anchorFromPreset, cellScreenRect, toOverlayLocal } from '../../../../src/core/features/stash/highlight';

const window1920 = { x: 0, y: 0, width: 1920, height: 1080 };

describe('привязка рамки ячейки к окну игры', () => {
  it('переводит пиксельную калибровку в доли окна', () => {
    const anchor = anchorFromPreset({ originX: 1180, originY: 300, cellWidth: 48, cellHeight: 48 }, { width: 1920, height: 1080 });

    expect(anchor.originX).toBeCloseTo(1180 / 1920);
    expect(anchor.cellWidth).toBeCloseTo(0.025);
    expect(anchor.cellHeight).toBeCloseTo(48 / 1080);
  });

  it('после перемещения и ресайза окна игры ячейка считается от нового прямоугольника', () => {
    const anchor = anchorFromPreset({ originX: 1180, originY: 300, cellWidth: 48, cellHeight: 48 }, { width: 1920, height: 1080 });

    const before = cellScreenRect(window1920, anchor, 7, 5)!;
    expect(before.x).toBeCloseTo(1180 + 6 * 48);
    expect(before.y).toBeCloseTo(300 + 4 * 48);

    const moved = cellScreenRect({ x: 300, y: 120, width: 1280, height: 720 }, anchor, 7, 5)!;
    expect(moved.x).toBeCloseTo(300 + (1180 / 1920 + 6 * (48 / 1920)) * 1280);
    expect(moved.y).toBeCloseTo(120 + (300 / 1080 + 4 * (48 / 1080)) * 720);
  });

  it('размер предмета в ячейках растягивает рамку', () => {
    const anchor = { originX: 0.5, originY: 0.3, cellWidth: 0.025, cellHeight: 0.045 };
    const rect = cellScreenRect(window1920, anchor, 3, 2, { width: 2, height: 3 })!;

    expect(rect.width).toBeCloseTo(2 * 0.025 * 1920);
    expect(rect.height).toBeCloseTo(3 * 0.045 * 1080);
  });

  it('без якоря и вне сетки рамки нет', () => {
    expect(cellScreenRect(window1920, { originX: 0, originY: 0, cellWidth: 0, cellHeight: 0.04 }, 1, 1)).toBeNull();
    expect(cellScreenRect(window1920, { originX: 0, originY: 0, cellWidth: 0.02, cellHeight: 0.04 }, 0, 1)).toBeNull();
  });

  it('экранные координаты переводятся в координаты окна оверлея', () => {
    expect(toOverlayLocal({ x: 1500, y: 400, width: 48, height: 48 }, { x: 0, y: 40 })).toEqual({
      x: 1500,
      y: 360,
      width: 48,
      height: 48,
    });
  });
});
