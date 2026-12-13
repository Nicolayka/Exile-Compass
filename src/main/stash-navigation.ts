import koffi from 'koffi';
import { createGameWindowReader } from './native-game-window';
import type { NavigationPort, StashTarget } from '../core/features/stash/navigation';
import type { TabButton } from '../core/features/stash/offer-highlight';

let cached: ReturnType<typeof createPort> | null = null;
function createPort() {
  if (process.platform !== 'win32') throw new Error('Windows is required');
  const dll = koffi.load('user32.dll');
  koffi.struct('MR_STASH_POINT', { x: 'long', y: 'long' });
  const getCursor = dll.func('int __stdcall GetCursorPos(_Out_ MR_STASH_POINT *point)');
  const setCursor = dll.func('int __stdcall SetCursorPos(int x, int y)');
  const keyState = dll.func('short __stdcall GetAsyncKeyState(int key)');
  const mouse = dll.func('void __stdcall mouse_event(uint32_t flags, uint32_t dx, uint32_t dy, uint32_t data, uintptr_t extra)');
  const readGame = createGameWindowReader();
  const target = (): StashTarget | null => {
    const game = readGame();
    return game.foreground && !game.minimized && game.bounds && game.identity ? { identity: game.identity, bounds: game.bounds } : null;
  };
  const keysReleased = () => {
    for (let key = 1; key <= 254; key++) if ((keyState(key) & 0x8000) !== 0) return false;
    return true;
  };
  const port: NavigationPort = {
    cursor: () => { const point = { x: 0, y: 0 }; return getCursor(point) ? point : null; },
    target, keysReleased, now: Date.now, wait: ms => new Promise(resolve => setTimeout(resolve, ms)),
    click: (original, x, y) => {
      const current = target();
      if (!current || JSON.stringify(current) !== JSON.stringify(original) || !keysReleased()) return false;
      const b = current.bounds;
      if (![x, y].every(Number.isInteger) || x < b.x || y < b.y || x >= b.x + b.width || y >= b.y + b.height) return false;
      const before = { x: 0, y: 0 };
      if (!getCursor(before) || !setCursor(x, y)) return false;
      let pressed = false;
      try {
        if (JSON.stringify(target()) !== JSON.stringify(original)) return false;
        pressed = true; mouse(2, 0, 0, 0, 0); mouse(4, 0, 0, 0, 0); pressed = false;
        return true;
      } finally {
        if (pressed) { try { mouse(4, 0, 0, 0, 0); } catch { /* Best effort release after native input failure. */ } }
        const after = { x: 0, y: 0 };
        if (getCursor(after) && after.x === x && after.y === y) setCursor(before.x, before.y);
      }
    },
  };
  const capture = (): TabButton | null => {
    const game = target(); const point = { x: 0, y: 0 };
    if (!game || !getCursor(point)) return null;
    const { bounds: b } = game;
    const x = (point.x - b.x) / b.width, y = (point.y - b.y) / b.height;
    return x > 0 && x < 1 && y > 0 && y < 1 ? { x, y, windowWidth: b.width, windowHeight: b.height } : null;
  };
  return { port, capture };
}
/** Lazy: no native input until an explicit, armed navigation request. */
export function stashNative() { return cached ??= createPort(); }
