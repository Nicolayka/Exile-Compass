import { beforeEach, expect, it, vi } from 'vitest';
const memory = vi.hoisted(() => ({ formats: new Map<number, Buffer>(), clear: vi.fn() }));
vi.mock('koffi', () => ({ default: {
  load: () => ({ func: (signature: string) => {
    const name = signature.match(/__stdcall (\w+)/)![1];
    if (name === 'CreateWindowExW' || name === 'OpenClipboard' || name === 'CloseClipboard' || name === 'GlobalUnlock') return () => 1;
    if (name === 'GetClipboardData') return (id: number) => memory.formats.get(id);
    if (name === 'SetClipboardData') return (id: number, data: Buffer) => { memory.formats.set(id, Buffer.from(data)); return data; };
    if (name === 'EmptyClipboard') return () => { memory.clear(); memory.formats.clear(); return 1; };
    if (name === 'EnumClipboardFormats') return (previous: number) => [...memory.formats.keys()].sort((a,b) => a-b).find(id => id > previous) ?? 0;
    if (name === 'GlobalAlloc') return (_flags: number, size: number) => Buffer.alloc(size);
    if (name === 'GlobalLock') return (data: Buffer) => data;
    if (name === 'GlobalSize') return (data: Buffer) => data.length;
    return () => 0;
  } }),
  array: (_type: string, count: number) => count,
  decode: (data: Buffer) => data,
  encode: (target: Buffer, _type: unknown, data: Buffer) => data.copy(target),
} }));
import { clipboard, ClipboardItem } from '../../src/tauri/backend/clipboard';
beforeEach(() => { memory.formats.clear(); memory.clear.mockClear(); });
it('materializes Unicode and custom binary formats and restores them after staging', async () => {
  memory.formats.set(13, Buffer.from('Предыдущий текст\0','utf16le')); memory.formats.set(0xc001, Buffer.from([1,0,9,255]));
  const previous = await clipboard.read();
  const saved = await Promise.all(previous.map(async item => new ClipboardItem(Object.fromEntries(await Promise.all(item.types.map(async type => [type, await item.getType(type)]))))));
  clipboard.writeText('@SyntheticSeller hello'); expect(clipboard.readText()).toBe('@SyntheticSeller hello');
  await clipboard.write(saved);
  expect(clipboard.readText()).toBe('Предыдущий текст'); expect(memory.formats.get(0xc001)).toEqual(Buffer.from([1,0,9,255]));
});
it('preserves DIB data instead of treating bitmap handles as memory', async () => {
  memory.formats.set(2, Buffer.from('handle')); memory.formats.set(8, Buffer.from([1,2,3]));
  const items = await clipboard.read(); expect(items[0]!.types).toEqual(['application/x-win32-clipboard-8']);
});
it('refuses unsupported native handles before changing clipboard data', async () => {
  memory.formats.set(14, Buffer.from('metafile'));
  await expect(clipboard.read()).rejects.toThrow('cannot be restored safely');
  expect(memory.clear).not.toHaveBeenCalled(); expect(memory.formats.has(14)).toBe(true);
});
