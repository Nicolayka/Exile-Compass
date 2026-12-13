import koffi from 'koffi';
const user = koffi.load('user32.dll');
const kernel = koffi.load('kernel32.dll');
// Node has no Electron DPI manifest. Set awareness before creating any native window or reading game coordinates.
try { user.func('int __stdcall SetProcessDpiAwarenessContext(void *context)')(BigInt.asUintN(process.arch === 'ia32' ? 32 : 64, -4n)); }
catch { user.func('int __stdcall SetProcessDPIAware()')(); }
const open = user.func('int __stdcall OpenClipboard(void *window)');
const close = user.func('int __stdcall CloseClipboard()');
const empty = user.func('int __stdcall EmptyClipboard()');
const get = user.func('void * __stdcall GetClipboardData(uint32_t format)');
const set = user.func('void * __stdcall SetClipboardData(uint32_t format, void *memory)');
const next = user.func('uint32_t __stdcall EnumClipboardFormats(uint32_t previous)');
const alloc = kernel.func('void * __stdcall GlobalAlloc(uint32_t flags, size_t size)');
const free = kernel.func('void * __stdcall GlobalFree(void *memory)');
const lock = kernel.func('void * __stdcall GlobalLock(void *memory)');
const unlock = kernel.func('int __stdcall GlobalUnlock(void *memory)');
const size = kernel.func('size_t __stdcall GlobalSize(void *memory)');
const clipboardWindow = user.func('void * __stdcall CreateWindowExW(uint32_t ex, str16 cls, str16 title, uint32_t style, int x, int y, int width, int height, void *parent, void *menu, void *instance, void *param)')(0, 'STATIC', 'MarketRitual clipboard', 0, 0, 0, 0, 0, null, null, null, null);
function opened<T>(fn: () => T): T {
  if (!clipboardWindow || !open(clipboardWindow)) throw new Error('Clipboard unavailable');
  try { return fn(); } finally { close(); }
}
function bytes(format: number): Buffer {
  const handle = get(format); if (!handle) return Buffer.alloc(0);
  const length = Number(size(handle));
  if (!Number.isSafeInteger(length) || length < 0 || length > 64 * 1024 * 1024) throw new Error('Clipboard format too large');
  const ptr = lock(handle); if (!ptr) throw new Error('Clipboard data unavailable');
  try { return Buffer.from(koffi.decode(ptr, 'uint8_t', length)); } finally { unlock(handle); }
}
function put(format: number, data: Buffer) {
  const handle = alloc(2, Math.max(1, data.length)); if (!handle) throw new Error('Clipboard allocation failed');
  let owned = true;
  try {
    const ptr = lock(handle); if (!ptr) throw new Error('Clipboard allocation failed');
    try { koffi.encode(ptr, koffi.array('uint8_t', data.length), data); } finally { unlock(handle); }
    if (!set(format, handle)) throw new Error('Clipboard write failed');
    owned = false;
  } finally { if (owned) free(handle); }
}
export class ClipboardItem {
  readonly types: string[];
  constructor(private readonly data: Record<string, Blob>) { this.types = Object.keys(data); }
  async getType(type: string): Promise<Blob> { const value = this.data[type]; if (!value) throw new Error('Missing clipboard type'); return value; }
}
export const clipboard = {
  readText: () => opened(() => bytes(13).toString('utf16le').replace(/\0.*$/s, '')),
  writeText: (text: string) => opened(() => { if (!empty()) throw new Error('Clipboard busy'); put(13, Buffer.from(text + '\0', 'utf16le')); }),
  clear: () => opened(() => { if (!empty()) throw new Error('Clipboard busy'); }),
  read: async (): Promise<ClipboardItem[]> => opened(() => {
    const formats: number[] = []; let format = 0;
    while ((format = next(format))) { if (formats.length >= 128) throw new Error('Too many clipboard formats'); formats.push(format); }
    // Bitmap/palette handles cannot be copied as HGLOBAL. Windows supplies DIB for bitmap clipboard data.
    const dib = formats.includes(8) || formats.includes(17);
    const data: Record<string, Blob> = {};
    let total = 0;
    for (const id of formats) {
      if ((id === 2 || id === 9) && dib) continue;
      if ([2, 3, 9, 14, 0x82, 0x83, 0x8e].includes(id)) throw new Error('Clipboard format cannot be restored safely');
      const buffer = bytes(id); total += buffer.length;
      if (total > 64 * 1024 * 1024) throw new Error('Clipboard too large');
      data['application/x-win32-clipboard-' + id] = new Blob([new Uint8Array(buffer)]);
    }
    return formats.length ? [new ClipboardItem(data)] : [];
  }),
  write: async (items: ClipboardItem[]): Promise<void> => {
    const values: Array<[number, Buffer]> = [];
    for (const item of items) for (const type of item.types) {
      const match = /^application\/x-win32-clipboard-(\d+)$/.exec(type);
      if (!match) throw new Error('Unknown clipboard format');
      values.push([Number(match[1]), Buffer.from(await (await item.getType(type)).arrayBuffer())]);
    }
    opened(() => { if (!empty()) throw new Error('Clipboard busy'); for (const [id, buffer] of values) put(id, buffer); });
  },
};
