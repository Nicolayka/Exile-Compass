import { beforeEach, describe, expect, it, vi } from 'vitest';
const native = vi.hoisted(() => ({ foreground: true, held: false, cursor: { x: 1200, y: 130 }, mouse: vi.fn(), move: vi.fn() }));
vi.mock('../../src/main/native-game-window', () => ({ createGameWindowReader: () => () => ({ bounds: { x: 900, y: 30, width: 1920, height: 1000 }, identity: 'game', foreground: native.foreground, minimized: false }) }));
vi.mock('koffi', () => ({ default: { struct: vi.fn(), load: () => ({ func: (signature: string) => {
  if (signature.includes('GetCursorPos')) return (p: object) => { Object.assign(p, native.cursor); return 1; };
  if (signature.includes('SetCursorPos')) return (x: number, y: number) => { native.move(x, y); native.cursor = { x, y }; return 1; };
  if (signature.includes('GetAsyncKeyState')) return () => native.held ? -32768 : 0;
  if (signature.includes('mouse_event')) return native.mouse;
  throw new Error('Unexpected mocked native call');
} }) } }));
import { stashNative } from '../../src/main/stash-navigation';
beforeEach(() => { vi.clearAllMocks(); native.mouse.mockReset(); native.foreground = true; native.held = false; native.cursor = { x: 1200, y: 130 }; });
describe('stash native adapter with every OS call mocked', () => {
  it('records a pointer relative to the verified game without sending input', () => {
    expect(stashNative().capture()).toEqual({ x: 300 / 1920, y: .1, windowWidth: 1920, windowHeight: 1000 });
    expect(native.mouse).not.toHaveBeenCalled(); expect(native.move).not.toHaveBeenCalled();
    native.cursor.x = 100; expect(stashNative().capture()).toBeNull();
  });
  it('sends one left click and restores the cursor', () => {
    const { port } = stashNative(); const target = port.target()!;
    expect(port.click(target, 1100, 130)).toBe(true);
    expect(native.mouse.mock.calls).toEqual([[2, 0, 0, 0, 0], [4, 0, 0, 0, 0]]);
    expect(native.move.mock.calls).toEqual([[1100, 130], [1200, 130]]);
  });
  it('does not click outside the game or while keys or mouse buttons remain held', () => {
    const { port } = stashNative(); const target = port.target()!;
    native.foreground = false; expect(port.click(target, 1100, 130)).toBe(false);
    native.foreground = true; native.held = true; expect(port.click(target, 1100, 130)).toBe(false);
    expect(native.mouse).not.toHaveBeenCalled(); expect(native.move).not.toHaveBeenCalled();
  });
  it('attempts release and restores the cursor if native input throws', () => {
    const { port } = stashNative(); const target = port.target()!;
    native.mouse.mockImplementationOnce(() => { throw new Error('failed'); });
    expect(() => port.click(target, 1100, 130)).toThrow('failed');
    expect(native.mouse).toHaveBeenLastCalledWith(4, 0, 0, 0, 0);
    expect(native.cursor).toEqual({ x: 1200, y: 130 });
  });
});
