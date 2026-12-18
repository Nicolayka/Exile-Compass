import { beforeEach, describe, expect, it, vi } from 'vitest';
const hook = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn(), on: vi.fn(), off: vi.fn() }));
const osShortcut = vi.hoisted(() => ({ register: vi.fn(), unregister: vi.fn() }));
vi.mock('uiohook-napi', () => ({ uIOhook: hook }));
vi.mock('electron', () => ({ globalShortcut: osShortcut }));
import { PriceShortcut } from '../../src/main/price-shortcut';
import { keyCodes } from '../../src/core/platform/hotkeys/key-pair';
beforeEach(() => { vi.clearAllMocks(); hook.start.mockReset(); osShortcut.register.mockReset().mockReturnValue(false); });

describe('price shortcut native adapter with mocked keyboard events', () => {
  it('reserves Shift+E in the game and only triggers from the system registration', () => {
    osShortcut.register.mockReturnValue(true);
    const trigger = vi.fn();
    let focused = false;
    const shortcut = new PriceShortcut(trigger, () => focused);
    shortcut.configure('E+Shift');
    expect(osShortcut.register).not.toHaveBeenCalled();
    focused = true;
    shortcut.syncFocus(true);
    const [accelerator, activate] = osShortcut.register.mock.calls[0]!;
    expect(accelerator).toBe('Shift+E');
    const down = hook.on.mock.calls.find(args => args[0] === 'keydown')![1];
    down({ keycode: keyCodes.Shift![0] }); down({ keycode: keyCodes.E![0] });
    expect(trigger).not.toHaveBeenCalled();
    activate();
    expect(trigger).toHaveBeenCalledOnce();
    const resume = shortcut.suspend();
    activate();
    expect(trigger).toHaveBeenCalledOnce();
    resume();
    focused = false;
    shortcut.syncFocus(false);
    expect(osShortcut.unregister).toHaveBeenCalledOnce();
    expect(osShortcut.unregister).toHaveBeenCalledWith('Shift+E');
    activate();
    expect(trigger).toHaveBeenCalledOnce();
    shortcut.stop();
  });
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

it('shares the hook with manual map capture and ignores held-key repeats',()=>{
 osShortcut.register.mockReturnValue(true);const price=new PriceShortcut(vi.fn(),()=>true),capture=vi.fn(),map=new PriceShortcut(capture,()=>true,()=>{},true);
 price.configure('Shift+E');map.configure('Ctrl+F6');expect(hook.start).toHaveBeenCalledOnce();expect(osShortcut.register).toHaveBeenCalledTimes(1);
 const down=hook.on.mock.calls.filter(args=>args[0]==='keydown').at(-1)![1],up=hook.on.mock.calls.filter(args=>args[0]==='keyup').at(-1)![1];
 down({keycode:keyCodes.Ctrl![0]});down({keycode:keyCodes.F6![0]});down({keycode:keyCodes.F6![0]});expect(capture).toHaveBeenCalledOnce();
 price.stop();expect(hook.stop).not.toHaveBeenCalled();up({keycode:keyCodes.F6![0]});down({keycode:keyCodes.F6![0]});expect(capture).toHaveBeenCalledTimes(2);map.stop();expect(hook.stop).toHaveBeenCalledOnce();
});
