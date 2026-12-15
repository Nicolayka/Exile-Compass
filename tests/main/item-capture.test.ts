import { beforeEach, describe, expect, it, vi } from 'vitest';
const native = vi.hoisted(() => ({
  foreground: true, cursor: { x: 1500, y: 500 }, held: new Set<number>(), sequence: 10,
  owner: 123n as bigint | null, ownerPid: 321, keyTap: vi.fn(), keyToggle: vi.fn(), readText: vi.fn(),
}));
vi.mock('electron', () => ({ clipboard: { readText: native.readText } }));
vi.mock('uiohook-napi', () => ({ uIOhook: { keyTap: native.keyTap, keyToggle: native.keyToggle }, UiohookKey: { C: 46, Ctrl: 29, Alt: 56 } }));
vi.mock('../../src/main/native-game-window', () => ({ createGameWindowReader: () => () => ({
  bounds: { x: 900, y: 30, width: 1920, height: 1000 }, identity: 'game-1', processId: 321, foreground: native.foreground, minimized: false,
}) }));
vi.mock('koffi', () => ({ default: {
  struct: vi.fn(), load: () => ({ func: (signature: string) => {
    if (signature.includes('GetCursorPos')) return (point: { x: number; y: number }) => { Object.assign(point, native.cursor); return 1; };
    if (signature.includes('GetAsyncKeyState')) return (key: number) => native.held.has(key) ? -32768 : 0;
    if (signature.includes('GetClipboardSequenceNumber')) return () => native.sequence;
    if (signature.includes('GetClipboardOwner')) return () => native.owner;
    if (signature.includes('GetWindowThreadProcessId')) return (_window: unknown, pid: number[]) => { pid[0] = native.ownerPid; return 1; };
    throw new Error('Unexpected mocked native call');
  } }),
} }));
import { itemCapturePort } from '../../src/main/item-capture';
beforeEach(() => { vi.clearAllMocks(); native.keyTap.mockReset(); native.keyToggle.mockReset(); native.foreground = true; native.cursor = { x: 1500, y: 500 }; native.held.clear(); native.ownerPid = 321; native.owner = 123n; });

describe('native item capture adapter (all OS calls mocked)', () => {
  it('ignores unrelated keys including the reported held NumPad 2 and still waits for the copy chord', () => {
    const port=itemCapturePort(()=>true);
    for(const key of [0x0A,0x16,0xC3,0xD5,0xFC,0x62,0x57,0xE2])native.held.add(key);
    expect(port.keysReleased()).toBe(true);
    native.held.add(0x43);expect(port.keysReleased()).toBe(false);native.held.delete(0x43);
    native.held.add(0xA4);expect(port.keysReleased()).toBe(false);native.held.delete(0xA4);
    native.held.add(0x5B);expect(port.keysReleased()).toBe(false);
  });
  it('copies with NumPad 2 held without releasing or changing that key', async () => {
    const port=itemCapturePort(()=>true);native.held.add(0x62);
    expect(await port.sendCopy(port.target()!)).toBe(true);
    expect(native.held.has(0x62)).toBe(true);
    expect(native.keyToggle.mock.calls).toEqual([[29,'down'],[56,'down'],[46,'down'],[46,'up'],[56,'up'],[29,'up']]);
  });
  it('keeps C pressed long enough for the game to sample it, then releases every injected key', async () => {
    vi.useFakeTimers();
    try {
      const port = itemCapturePort(() => true);
      const pending = port.sendCopy(port.target()!);
      await vi.advanceTimersByTimeAsync(40);
      expect(native.keyToggle).toHaveBeenLastCalledWith(46, 'down');
      await vi.advanceTimersByTimeAsync(79);
      expect(native.keyToggle).not.toHaveBeenCalledWith(46, 'up');
      await vi.advanceTimersByTimeAsync(41);
      expect(await pending).toBe(true);
      expect(native.keyToggle.mock.calls.slice(-3)).toEqual([[46, 'up'], [56, 'up'], [29, 'up']]);
    } finally { vi.useRealTimers(); }
  });
  it('holds advanced-copy modifiers across frames and releases them before returning', async () => {
    const port = itemCapturePort(() => true);
    const target = port.target()!;
    const pending = port.sendCopy(target);
    expect(native.keyTap).not.toHaveBeenCalled();
    expect(native.keyToggle.mock.calls).toEqual([[29, 'down'], [56, 'down']]);
    expect(await pending).toBe(true);
    expect(native.keyTap).not.toHaveBeenCalled();
    expect(native.keyToggle.mock.calls).toEqual([[29, 'down'], [56, 'down'], [46, 'down'], [46, 'up'], [56, 'up'], [29, 'up']]);
    expect(port.clipboardSequence()).toBe(10);
    expect(port.clipboardOwnerProcess()).toBe(321);
  });
  it('does not inject input outside the game, with held keys or after cursor movement', async () => {
    const port = itemCapturePort(() => true); const original = port.target()!;
    native.foreground = false; expect(await port.sendCopy(original)).toBe(false);
    native.foreground = true; native.held.add(16); expect(await port.sendCopy(original)).toBe(false);
    native.held.clear(); native.cursor.x += 50; expect(await port.sendCopy(original)).toBe(false);
    native.cursor = { x: 20, y: 20 }; expect(port.target()).toBeNull();
    expect(native.keyTap).not.toHaveBeenCalled();
  });
  it('releases injected keys on input failure and distinguishes an unknown owner process', async () => {
    const port = itemCapturePort(() => true); const target = port.target()!;
    native.keyToggle.mockImplementation((key, action) => { if (key === 46 && action === 'down') throw new Error('native input failure'); });
    expect(await port.sendCopy(target)).toBe(false);
    expect(native.keyToggle.mock.calls).toEqual([[29, 'down'], [56, 'down'], [46, 'down'], [46, 'up'], [56, 'up'], [29, 'up']]);
    native.ownerPid = 0; expect(port.clipboardOwnerProcess()).toBe(-1);
    native.owner = null; expect(port.clipboardOwnerProcess()).toBeNull();
  });
  it('cancels copying after focus changes during modifier preparation and still releases both modifiers', async () => {
    const port = itemCapturePort(() => true), target = port.target()!;
    const pending = port.sendCopy(target); native.foreground = false;
    expect(await pending).toBe(false); expect(native.keyTap).not.toHaveBeenCalled();
    expect(native.keyToggle.mock.calls.slice(-2)).toEqual([[56, 'up'], [29, 'up']]);
  });
  it('continues releasing Ctrl when releasing Alt fails', async () => {
    native.keyToggle.mockImplementation((key, action) => { if (key === 56 && action === 'up') throw new Error('release failure'); });
    const port = itemCapturePort(() => true);
    expect(await port.sendCopy(port.target()!)).toBe(false);
    expect(native.keyToggle).toHaveBeenLastCalledWith(29, 'up');
  });
});
