import koffi from 'koffi';
import type { Rect } from '../shared/types';

export type NativeGameWindow = { bounds: Rect | null; minimized: boolean; foreground: boolean; identity?: string; processId?: number };

let cachedReader: (() => NativeGameWindow) | null = null;

/** Read-only Win32 window metadata. No input injection, game files or process memory. */
export function createGameWindowReader(): () => NativeGameWindow {
  if (cachedReader) return cachedReader;
  if (process.platform !== 'win32') return () => ({ bounds: null, minimized: false, foreground: false });
  const user32 = koffi.load('user32.dll');
  const kernel32 = koffi.load('kernel32.dll');
  koffi.struct('MR_RECT', { left: 'long', top: 'long', right: 'long', bottom: 'long' });
  koffi.struct('MR_POINT', { x: 'long', y: 'long' });
  const find = user32.func('void * __stdcall FindWindowW(str16 className, str16 title)');
  const clientRect = user32.func('int __stdcall GetClientRect(void *window, _Out_ MR_RECT *rect)');
  const toScreen = user32.func('int __stdcall ClientToScreen(void *window, _Inout_ MR_POINT *point)');
  const iconic = user32.func('int __stdcall IsIconic(void *window)');
  const visible = user32.func('int __stdcall IsWindowVisible(void *window)');
  const foreground = user32.func('void * __stdcall GetForegroundWindow()');
  const processId = user32.func('uint32_t __stdcall GetWindowThreadProcessId(void *window, _Out_ uint32_t *pid)');
  const openProcess = kernel32.func('void * __stdcall OpenProcess(uint32_t access, int inherit, uint32_t pid)');
  const processName = kernel32.func('int __stdcall QueryFullProcessImageNameW(void *process, uint32_t flags, _Out_ uint16_t *name, _Inout_ uint32_t *size)');
  const closeHandle = kernel32.func('int __stdcall CloseHandle(void *handle)');

  const read = () => {
    const empty: NativeGameWindow = { bounds: null, minimized: false, foreground: false };
    const handle = find(null, 'Path of Exile 2');
    if (!handle || !visible(handle)) return empty;
    // Do not attach to an unrelated window with the same title.
    const pid = [0];
    processId(handle, pid);
    const processHandle = openProcess(0x1000, 0, pid[0]);
    if (!processHandle) return empty;
    try {
      const name = Buffer.alloc(32768 * 2);
      const size = [32768];
      if (!processName(processHandle, 0, name, size)) return empty;
      if (!/\\PathOfExile[^\\]*\.exe$/i.test(name.toString('utf16le', 0, size[0]! * 2))) return empty;
    } finally { closeHandle(processHandle); }
    const isForeground = handle === foreground();
    const identity = { identity: String(handle), processId: pid[0] };
    if (iconic(handle)) return { ...empty, ...identity, minimized: true, foreground: isForeground };
    const rect = { left: 0, top: 0, right: 0, bottom: 0 };
    const point = { x: 0, y: 0 };
    if (!clientRect(handle, rect) || !toScreen(handle, point) || rect.right <= 0 || rect.bottom <= 0) return { ...empty, ...identity };
    return { ...identity, bounds: { x: point.x, y: point.y, width: rect.right, height: rect.bottom }, minimized: false, foreground: isForeground };
  };
  cachedReader = read;
  return read;
}
