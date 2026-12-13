import { beforeEach, expect, it, vi } from 'vitest';
import { EventEmitter } from 'node:events';
import { version } from '../../package.json';
const bridge = vi.hoisted(() => ({ native: vi.fn(), send: vi.fn() }));
vi.mock('../../src/tauri/backend/clipboard', () => ({ clipboard: {}, ClipboardItem: class {} }));
vi.mock('../../src/tauri/backend/transport', async () => ({ ...bridge, messages: new (await import('node:events')).EventEmitter() }));
import { messages } from '../../src/tauri/backend/transport';
let adapter: typeof import('../../src/tauri/backend/electron');
beforeEach(async () => {
  vi.resetModules(); vi.clearAllMocks(); messages.removeAllListeners();
  bridge.native.mockImplementation((op: string, args: any) => {
    if (op === 'bootstrap') return { userData: 'synthetic/profile', appRoot: 'synthetic/runtime', locale: 'ru-RU' };
    if (op === 'window') return { bounds: args.bounds ?? { x: 20, y: 30, width: 900, height: 600 }, visible: false, focused: false, minimized: false };
    if (op === 'desktop') return { scale: 1.5, cursor: { x: -300, y: 150 }, displays: [{ scaleFactor: 1.5, bounds: { x: -1920, y: 0, width: 1920, height: 1080 }, workArea: { x: -1920, y: 0, width: 1920, height: 1040 } }] };
    if (op === 'shortcut-register') return args.accelerator !== 'Control+Q';
  });
  adapter = await import('../../src/tauri/backend/electron');
});
it('reports the release version to settings and the update checker', () => {
  expect(adapter.app.getVersion()).toBe(version);
});
it('preserves window sender identity and arguments for controller handlers', async () => {
  const settings = new adapter.BrowserWindow({ width: 980, height: 740 });
  const overlay = new adapter.BrowserWindow({ transparent: true, width: 1920, height: 1080 });
  adapter.ipcMain.handle('price-check:refine', (event, id, filters) => ({ settings: event.sender === settings.webContents, id, filters }));
  messages.emit('call', { id: 8, sender: 'settings', channel: 'price-check:refine', args: ['item-1', [{ row: 1, id: 'stat', min: 20 }]] });
  await Promise.resolve();
  expect(bridge.send).toHaveBeenLastCalledWith({ kind: 'answer', id: 8, result: { settings: true, id: 'item-1', filters: [{ row: 1, id: 'stat', min: 20 }] } });
  expect(overlay.webContents).not.toBe(settings.webContents);
});
it('returns failed operations to the calling renderer', async () => {
  messages.emit('call', { id: 9, sender: 'forged', channel: 'unknown', args: [] });
  await Promise.resolve(); expect(bridge.send).toHaveBeenLastCalledWith({ kind: 'answer', id: 9, error: 'Unknown application operation' });
});
it('waits for renderer readiness and forwards updates without reloading settings', async () => {
  const window = new adapter.BrowserWindow({ width: 980, height: 740 });
  const ready = vi.fn(); window.once('ready-to-show', ready); await window.loadFile('unused');
  expect(ready).not.toHaveBeenCalled(); messages.emit('window-event', { label: 'settings', event: 'ready' });
  expect(ready).toHaveBeenCalledOnce(); expect(window.webContents.isLoading()).toBe(false);
  window.webContents.send('offers:updated', { revision: 3 });
  expect(bridge.native).toHaveBeenLastCalledWith('emit', { label: 'settings', channel: 'offers:updated', payload: { revision: 3 } });
});
it('uses one coordinate scale for negative monitor origins and capture points', () => {
  expect(adapter.screen.screenToDipPoint({ x: -300, y: 150 })).toEqual({ x: -200, y: 100 });
  expect(adapter.screen.getAllDisplays()[0]?.bounds).toEqual({ x: -1280, y: 0, width: 1280, height: 720 });
});
it('rejects a busy shortcut while retaining the working binding', () => {
  const handler = vi.fn(); expect(adapter.globalShortcut.register('Shift+Space', handler)).toBe(true);
  expect(adapter.globalShortcut.register('Control+Q', vi.fn())).toBe(false);
  messages.emit('shortcut', { accelerator: 'Shift+Space' }); expect(handler).toHaveBeenCalledOnce();
});
it('returns a selected directory asynchronously', async () => {
  const pending = adapter.dialog.showOpenDialog({});
  messages.emit('dialog-answer', { id: 1, path: 'synthetic/game' });
  expect(await pending).toEqual({ canceled: false, filePaths: ['synthetic/game'] });
});
it('drops a closed settings sender and waits for its replacement renderer', () => {
  const first = new adapter.BrowserWindow({ width: 980, height: 740 });
  const closed = vi.fn(); first.on('closed', closed);
  messages.emit('window-event', { label: 'settings', event: 'closed' });
  expect(closed).toHaveBeenCalledOnce(); expect(first.isDestroyed()).toBe(true);
  expect(adapter.BrowserWindow.getAllWindows()).not.toContain(first);
  const next = new adapter.BrowserWindow({ width: 980, height: 740 });
  expect(next.webContents).not.toBe(first.webContents); expect(next.webContents.isLoading()).toBe(true);
});
