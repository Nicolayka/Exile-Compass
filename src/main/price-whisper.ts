import { clipboard, ClipboardItem } from 'electron';
import koffi from 'koffi';
import { uIOhook, UiohookKey } from 'uiohook-napi';
import { createGameWindowReader } from './native-game-window';
import { WhisperSender } from '../core/features/price-check/whisper';
let sender: WhisperSender | null = null;
/** Lazy native adapter. Invoked only by explicit listing or trade actions. */
export function priceWhisperSender(): WhisperSender {
  if (sender) return sender;
  if (process.platform !== 'win32') throw new Error('Windows is required');
  const dll = koffi.load('user32.dll');
  const state = dll.func('short __stdcall GetAsyncKeyState(int key)');
  const sequence = dll.func('uint32_t __stdcall GetClipboardSequenceNumber()');
  const game = createGameWindowReader();
  sender = new WhisperSender({
    target: () => { const current = game(); return current.foreground && !current.minimized ? current.identity ?? null : null; },
    released: () => { for (let key = 1; key <= 254; key++) if ((state(key) & 0x8000) !== 0) return false; return true; },
    wait: ms => new Promise(resolve => setTimeout(resolve, ms)),
    stageClipboard: async text => {
      const before = sequence();
      const previous = await clipboard.read();
      // Materialize blobs before replacing the native clipboard backing them.
      const saved = await Promise.all(previous.map(async item => new ClipboardItem(Object.fromEntries(await Promise.all(item.types.map(async type => [type, await item.getType(type)]))))));
      if (sequence() !== before) throw new Error('Clipboard changed');
      await clipboard.writeText(text); const staged = sequence();
      return async () => { if (sequence() !== staged) return; if (saved.length) await clipboard.write(saved); else clipboard.clear(); };
    },
    tap: key => {
      const code = key === 'enter' ? UiohookKey.Enter : key === 'paste' ? UiohookKey.V : UiohookKey.A;
      try { uIOhook.keyTap(code, key === 'enter' ? [] : [UiohookKey.Ctrl]); }
      catch { try { uIOhook.keyToggle(code, 'up'); uIOhook.keyToggle(UiohookKey.Ctrl, 'up'); } catch { /* release best effort */ } throw new Error('Chat input failed'); }
    },
  });
  return sender;
}
