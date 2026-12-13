import { describe, expect, it } from 'vitest';
import { resolveGameWindow, validRect, zeroCorrection } from '../../../../src/core/platform/window/game-window';
import { mergeSettings } from '../../../../src/core/platform/settings';

describe('game window attachment', () => {
  it('follows client bounds across moves, resizing and negative monitor coordinates', () => {
    const correction = { x: 2, y: -3, width: -4, height: -6 };
    expect(resolveGameWindow({ x: 960, y: 33, width: 1920, height: 993 }, null, correction))
      .toEqual({ x: 962, y: 30, width: 1916, height: 987 });
    expect(resolveGameWindow({ x: -1600, y: 0, width: 1600, height: 900 }, null, correction))
      .toEqual({ x: -1598, y: -3, width: 1596, height: 894 });
  });
  it('uses the entire client area in borderless mode', () => {
    const fullscreen = { x: 0, y: 0, width: 2560, height: 1440 };
    expect(resolveGameWindow(fullscreen, null, zeroCorrection())).toEqual(fullscreen);
  });
  it('preserves manual overrides and supports returning to automatic bounds', () => {
    const detected = { x: 500, y: 60, width: 1280, height: 720 };
    const manual = { x: 10, y: 20, width: 800, height: 600 };
    expect(resolveGameWindow(detected, manual, zeroCorrection())).toEqual(manual);
    expect(resolveGameWindow(detected, null, zeroCorrection())).toEqual(detected);
    expect(resolveGameWindow(null, manual, zeroCorrection())).toEqual(manual);
    expect(resolveGameWindow(null, null, zeroCorrection())).toBeNull();
  });
  it('rejects invalid corrected dimensions rather than passing them to Electron', () => {
    expect(resolveGameWindow({ x: 0, y: 0, width: 500, height: 300 }, null, { x: 0, y: 0, width: -500, height: 0 })).toBeNull();
    expect(validRect({ x: NaN, y: 0, width: 500, height: 300 })).toBe(false);
  });
  it('loads corrections and defaults old profiles to automatic detection', () => {
    expect(mergeSettings({}).settings.gameWindow).toBeNull();
    const raw = { windowCorrection: { x: 4, y: -2, width: -8, height: 5 }, showWindowFrame: true };
    expect(mergeSettings(raw).settings).toMatchObject(raw);
    const invalid = mergeSettings({ windowCorrection: { x: '4', y: 0, width: 0, height: 0 } });
    expect(invalid.settings.windowCorrection).toEqual(zeroCorrection());
    expect(invalid.problems).toContain('windowCorrection: нужны конечные числа от -10000 до 10000');
  });
});
