import { describe, expect, it } from 'vitest';
import { clampPanelPosition, positionFromDrag } from '../../../../src/core/platform/window/panels';

describe('расположение панелей', () => {
  const bounds = { x: 0, y: 0, width: 1920, height: 1080 };
  const panel = { width: 420, height: 300 };

  it('обычное положение остаётся как есть', () => {
    expect(clampPanelPosition({ x: 100, y: 200 }, panel, bounds)).toEqual({ x: 100, y: 200 });
  });

  it('панель целиком остаётся в пределах экрана, а не «хоть краешком»', () => {
    expect(clampPanelPosition({ x: 5000, y: 5000 }, panel, bounds)).toEqual({ x: 1920 - 420, y: 1080 - 300 });
    expect(clampPanelPosition({ x: -4000, y: -4000 }, panel, bounds)).toEqual({ x: 0, y: 0 });
  });

  it('если панель больше области, она прижимается к её началу', () => {
    expect(clampPanelPosition({ x: 100, y: 100 }, { width: 2400, height: 1400 }, bounds)).toEqual({ x: 0, y: 0 });
  });

  it('перетаскивание сохраняет точку захвата', () => {
    expect(positionFromDrag({ x: 700, y: 400 }, { x: 30, y: 12 })).toEqual({ x: 670, y: 388 });
  });
});
