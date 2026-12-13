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
beforeEach(() => { vi.clearAllMocks(); native.keyTap.mockReset(); native.foreground = true; native.cursor = { x: 1500, y: 500 }; native.held.clear(); native.ownerPid = 321; native.owner = 123n; });

describe('native item capture adapter (all OS calls mocked)', () => {
  it('sends advanced Ctrl+Alt+C when the verified game and original target remain current', () => {
    const port = itemCapturePort(() => true);
    const target = port.target()!;
    expect(port.sendCopy(target)).toBe(true);
    expect(native.keyTap).toHaveBeenCalledExactlyOnceWith(46, [29, 56]);
    expect(port.clipboardSequence()).toBe(10);
    expect(port.clipboardOwnerProcess()).toBe(321);
  });
  it('does not inject input outside the game, with held keys or after cursor movement', () => {
    const port = itemCapturePort(() => true); const original = port.target()!;
    native.foreground = false; expect(port.sendCopy(original)).toBe(false);
    native.foreground = true; native.held.add(16); expect(port.sendCopy(original)).toBe(false);
    native.held.clear(); native.cursor.x += 50; expect(port.sendCopy(original)).toBe(false);
    native.cursor = { x: 20, y: 20 }; expect(port.target()).toBeNull();
    expect(native.keyTap).not.toHaveBeenCalled();
  });
  it('releases injected keys on input failure and distinguishes an unknown owner process', () => {
    const port = itemCapturePort(() => true); const target = port.target()!;
    native.keyTap.mockImplementation(() => { throw new Error('native input failure'); });
    expect(port.sendCopy(target)).toBe(false);
    expect(native.keyToggle.mock.calls).toEqual([[46, 'up'], [29, 'up'], [56, 'up']]);
    native.ownerPid = 0; expect(port.clipboardOwnerProcess()).toBe(-1);
    native.owner = null; expect(port.clipboardOwnerProcess()).toBeNull();
  });
});
