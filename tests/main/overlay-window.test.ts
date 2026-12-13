import { beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({
  bounds: { x: 0, y: 0, width: 3840, height: 1080 },
  visible: false,
  showInactive: vi.fn(), hide: vi.fn(), setBounds: vi.fn(), ignore: vi.fn(),
}));
vi.mock('electron', () => ({
  app: { getAppPath: () => 'C:/Example/MarketRitual' },
  screen: { getAllDisplays: () => [{ bounds: { x: 0, y: 0, width: 3840, height: 1080 } }] },
  BrowserWindow: class {
    webContents = { send: vi.fn() };
    on = vi.fn();
    loadFile = vi.fn().mockResolvedValue(undefined);
    setFocusable = vi.fn(); focus = vi.fn(); blur = vi.fn(); isFocused = () => false;
    setAlwaysOnTop = vi.fn();
    setIgnoreMouseEvents = fake.ignore;
    isVisible = () => fake.visible;
    getBounds = () => fake.bounds;
    setBounds = (bounds: typeof fake.bounds) => { fake.bounds = bounds; fake.setBounds(bounds); };
    showInactive = () => { fake.visible = true; fake.showInactive(); };
    hide = () => { fake.visible = false; fake.hide(); };
  },
}));
import { createOverlay } from '../../src/main/overlay-window';

describe('overlay follows the game client', () => {
  beforeEach(() => {
    fake.visible = false;
    fake.bounds = { x: 0, y: 0, width: 3840, height: 1080 };
    vi.clearAllMocks();
  });
  it('stays hidden at startup and hides again after the last popup closes', () => {
    const overlay = createOverlay();
    overlay.setVisible(true);
    overlay.followGameWindow({ x: 10, y: 30, width: 1920, height: 1080 }, false);
    expect(fake.visible).toBe(false);
    expect(fake.showInactive).not.toHaveBeenCalled();
    overlay.setContentVisible(true);
    expect(fake.visible).toBe(true);
    overlay.setContentVisible(false);
    expect(fake.visible).toBe(false);
    expect(fake.ignore).toHaveBeenLastCalledWith(true, { forward: true });
  });
  it('accepts keyboard focus only on explicit input request and releases it afterwards', () => {
    const overlay = createOverlay();
    overlay.setInputFocus(true); expect(overlay.window.focus).not.toHaveBeenCalled();
    overlay.setVisible(true); overlay.followGameWindow({ x: 10, y: 30, width: 1280, height: 720 }, false); overlay.setContentVisible(true);
    overlay.setInputFocus(true); expect(overlay.window.setFocusable).toHaveBeenLastCalledWith(true); expect(overlay.window.focus).toHaveBeenCalledOnce();
    overlay.setInputFocus(false); expect(overlay.window.setFocusable).toHaveBeenLastCalledWith(false);
  });
  it('temporarily hides panels for copying without overriding manual visibility', () => {
    const overlay = createOverlay();
    overlay.setVisible(true); overlay.setContentVisible(true);
    overlay.followGameWindow({ x: 0, y: 0, width: 1920, height: 1080 }, false);
    const resume = overlay.suspendForCapture();
    expect(fake.visible).toBe(false);
    overlay.setVisible(false);
    resume(); resume();
    expect(fake.visible).toBe(false);
    overlay.setVisible(true);
    expect(fake.visible).toBe(true);
  });
  it('waits for game detection and follows moves and resizing without activation', () => {
    const overlay = createOverlay();
    overlay.setVisible(true);
    overlay.setContentVisible(true);
    expect(fake.showInactive).not.toHaveBeenCalled();
    const initial = { x: 100, y: 50, width: 1920, height: 900 };
    overlay.followGameWindow(initial, false);
    expect(fake.bounds).toEqual(initial);
    expect(fake.showInactive).toHaveBeenCalledOnce();
    const moved = { x: -1280, y: 0, width: 1280, height: 720 };
    overlay.followGameWindow(moved, false);
    expect(fake.bounds).toEqual(moved);
    overlay.followGameWindow(moved, false);
    expect(fake.setBounds).toHaveBeenCalledTimes(2);
    expect(fake.showInactive).toHaveBeenCalledOnce();
  });
  it('hides when minimized or closed and reappears after restoring the game', () => {
    const overlay = createOverlay();
    const bounds = { x: 0, y: 0, width: 1920, height: 1080 };
    overlay.setVisible(true);
    overlay.setContentVisible(true);
    overlay.followGameWindow(bounds, false);
    overlay.followGameWindow(null, true);
    expect(fake.visible).toBe(false);
    expect(fake.ignore).toHaveBeenLastCalledWith(true, { forward: true });
    overlay.followGameWindow(bounds, false);
    expect(fake.visible).toBe(true);
    overlay.followGameWindow(null, false);
    expect(fake.visible).toBe(false);
  });
  it('respects manual hiding across detection changes', () => {
    const overlay = createOverlay();
    const bounds = { x: 0, y: 0, width: 1920, height: 1080 };
    overlay.setVisible(true);
    overlay.setContentVisible(true);
    overlay.followGameWindow(bounds, false);
    overlay.setVisible(false);
    overlay.followGameWindow(null, true);
    overlay.followGameWindow(bounds, false);
    expect(fake.visible).toBe(false);
    overlay.setVisible(true);
    overlay.setContentVisible(true);
    expect(fake.visible).toBe(true);
  });
});
