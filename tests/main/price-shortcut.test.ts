import { beforeEach, describe, expect, it, vi } from 'vitest';
const hook = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn(), on: vi.fn(), off: vi.fn() }));
vi.mock('uiohook-napi', () => ({ uIOhook: hook }));
import { PriceShortcut } from '../../src/main/price-shortcut';
import { keyCodes } from '../../src/core/platform/hotkeys/key-pair';
beforeEach(() => { vi.clearAllMocks(); hook.start.mockReset(); });

describe('price shortcut native adapter with mocked keyboard events', () => {
  it('starts only when enabled and fires for an arbitrary pair in the game', () => {
    const trigger = vi.fn(); let focused = true;
    const shortcut = new PriceShortcut(trigger, () => focused);
    expect(shortcut.configure('Q+E')).toBe(true);
    const down = hook.on.mock.calls.find(args => args[0] === 'keydown')![1];
    const up = hook.on.mock.calls.find(args => args[0] === 'keyup')![1];
    down({ keycode: keyCodes.Q![0] }); down({ keycode: keyCodes.E![0] });
    expect(trigger).toHaveBeenCalledOnce();
    up({ keycode: keyCodes.E![0] }); focused = false;
    down({ keycode: keyCodes.E![0] });
    expect(trigger).toHaveBeenCalledOnce();
    expect(shortcut.configure('F2+F3')).toBe(true);
    expect(hook.start).toHaveBeenCalledOnce();
    shortcut.configure(null);
    expect(hook.stop).toHaveBeenCalledOnce();
    expect(hook.off).toHaveBeenCalledTimes(3);
  });
  it('observes game clicks without firing outside the game or during capture and detaches on stop', () => {
    let focused = true;
    const click = vi.fn();
    const shortcut = new PriceShortcut(vi.fn(), () => focused, click);
    shortcut.configure('Shift+E');
    const mouse = hook.on.mock.calls.find(args => args[0] === 'mousedown')![1];
    mouse(); expect(click).toHaveBeenCalledTimes(1);
    focused = false; mouse(); expect(click).toHaveBeenCalledTimes(1);
    focused = true; const resume = shortcut.suspend(); mouse(); expect(click).toHaveBeenCalledTimes(1);
    resume(); mouse(); expect(click).toHaveBeenCalledTimes(2);
    shortcut.stop(); expect(hook.off).toHaveBeenCalledWith('mousedown', mouse);
  });
  it('rejects invalid new pairs without destroying the working configuration', () => {
    const trigger = vi.fn(); const shortcut = new PriceShortcut(trigger, () => true);
    shortcut.configure('Q+E');
    expect(shortcut.configure('Shift+Space')).toBe(true);
    shortcut.configure('Q+E');
    expect(shortcut.configure('Q+E+R')).toBe(false);
    const down = hook.on.mock.calls.find(args => args[0] === 'keydown')![1];
    down({ keycode: keyCodes.E![0] }); down({ keycode: keyCodes.Q![0] });
    expect(trigger).toHaveBeenCalledOnce();
    shortcut.stop();
  });
  it('ignores injected Ctrl+C while capture is suspended, even when Ctrl+C is the configured pair', () => {
    const trigger = vi.fn(); const shortcut = new PriceShortcut(trigger, () => true);
    shortcut.configure('Ctrl+C');
    const down = hook.on.mock.calls.find(args => args[0] === 'keydown')![1];
    const up = hook.on.mock.calls.find(args => args[0] === 'keyup')![1];
    const resume = shortcut.suspend();
    down({ keycode: keyCodes.Ctrl![0] }); down({ keycode: keyCodes.C![0] });
    up({ keycode: keyCodes.C![0] }); up({ keycode: keyCodes.Ctrl![0] });
    expect(trigger).not.toHaveBeenCalled();
    resume(); resume();
    down({ keycode: keyCodes.Ctrl![0] }); down({ keycode: keyCodes.C![0] });
    expect(trigger).toHaveBeenCalledOnce();
    shortcut.stop();
  });
  it('cleans up listeners if the native hook cannot start', () => {
    hook.start.mockImplementation(() => { throw new Error('test failure'); });
    const shortcut = new PriceShortcut(vi.fn(), () => true);
    expect(shortcut.configure('Q+E')).toBe(false);
    expect(shortcut.active).toBe(false);
    expect(hook.off).toHaveBeenCalledTimes(3);
  });
});
