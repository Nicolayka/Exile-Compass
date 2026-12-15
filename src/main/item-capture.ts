import koffi from 'koffi';
import { uIOhook, UiohookKey } from 'uiohook-napi';
import { clipboard } from 'electron';
import { createGameWindowReader } from './native-game-window';
import type { CapturePort, CaptureTarget } from '../core/features/price-check/capture';

let nativePort: Omit<CapturePort, 'enabled'> | null = null;

/** Created on first explicit price request, never used by tests without native mocks. */
export function itemCapturePort(enabled: () => boolean): CapturePort {
  if (!nativePort) {
    if (process.platform !== 'win32') throw new Error('Item capture requires Windows');
    const user32 = koffi.load('user32.dll');
    koffi.struct('MR_CAPTURE_POINT', { x: 'long', y: 'long' });
    const getCursor = user32.func('int __stdcall GetCursorPos(_Out_ MR_CAPTURE_POINT *point)');
    const keyState = user32.func('short __stdcall GetAsyncKeyState(int key)');
    const sequence = user32.func('uint32_t __stdcall GetClipboardSequenceNumber()');
    const owner = user32.func('void * __stdcall GetClipboardOwner()');
    const processId = user32.func('uint32_t __stdcall GetWindowThreadProcessId(void *window, _Out_ uint32_t *pid)');
    const readGame = createGameWindowReader();
    const target = (): CaptureTarget | null => {
      const game = readGame();
      if (!game.foreground || game.minimized || !game.bounds || !game.identity || !game.processId) return null;
      const cursor = { x: 0, y: 0 };
      if (!getCursor(cursor)) return null;
      if (cursor.x < game.bounds.x || cursor.y < game.bounds.y || cursor.x >= game.bounds.x + game.bounds.width || cursor.y >= game.bounds.y + game.bounds.height) return null;
      return { identity: game.identity, processId: game.processId, bounds: game.bounds, cursor };
    };
    const keysReleased = (): boolean => {
      // Only keys that change the copy chord can block it. A held numpad/movement
      // key does not turn Ctrl+Alt+C into a different shortcut and is left untouched.
      // Never force-release physical keys to get past this guard.
      const copyKeys = [0x10,0x11,0x12,0x43,0x5B,0x5C,0xA0,0xA1,0xA2,0xA3,0xA4,0xA5];
      for (const key of copyKeys) if ((keyState(key) & 0x8000) !== 0) return false;
      return true;
    };
    nativePort = {
      target, keysReleased, clipboardSequence: () => sequence(),
      clipboardOwnerProcess: () => { const window = owner(); if (!window) return null; const pid = [0]; processId(window, pid); return pid[0] || -1; },
      readText: () => clipboard.readText(),
      sendCopy: async original => {
        // Recheck synchronously immediately before sending the single copy command.
        const current = target();
        if (!current || current.identity !== original.identity || current.processId !== original.processId || !keysReleased()) return false;
        if (Math.hypot(current.cursor.x - original.cursor.x, current.cursor.y - original.cursor.y) > 4) return false;
        if (JSON.stringify(current.bounds) !== JSON.stringify(original.bounds)) return false;
        const waitFrame = () => new Promise(resolve => setTimeout(resolve, 40));
        let copied = false, releaseFailed = false;
        try {
          uIOhook.keyToggle(UiohookKey.Ctrl, 'down');
          uIOhook.keyToggle(UiohookKey.Alt, 'down');
          await waitFrame();
          // A frame may have elapsed during Alt+Tab or a mouse movement: never copy another target.
          const current = target();
          if (current && current.identity === original.identity && current.processId === original.processId &&
            JSON.stringify(current.bounds) === JSON.stringify(original.bounds) &&
            Math.hypot(current.cursor.x - original.cursor.x, current.cursor.y - original.cursor.y) <= 4) {
            // PoE polls keyboard state per frame: a zero-duration tap can be missed.
            uIOhook.keyToggle(UiohookKey.C, 'down');
            copied = true;
            await new Promise(resolve => setTimeout(resolve, 80));
          }
        } catch {
          copied = false;
        } finally {
          // Release each key independently, including cancellation and native-input failures.
          for (const key of [UiohookKey.C, UiohookKey.Alt, UiohookKey.Ctrl]) {
            try { uIOhook.keyToggle(key, 'up'); } catch { releaseFailed = true; }
          }
        }
        // Keep the game foreground while it consumes key-up events and clears advanced tooltips.
        await waitFrame();
        return copied && !releaseFailed;
      },
      now: () => Date.now(), wait: ms => new Promise(resolve => setTimeout(resolve, ms)),
    };
  }
  return { ...nativePort, enabled };
}
