/** Compatibility boundary for the existing controller. No Electron runtime is loaded. */
import { EventEmitter } from 'node:events';
import { version } from '../../../package.json';
import { native, messages, send } from './transport';
export { clipboard, ClipboardItem } from './clipboard';
type Rect = { x: number; y: number; width: number; height: number };
type WindowState = { bounds: Rect; visible: boolean; focused: boolean; minimized: boolean };
const bootstrap = native<{ userData: string; documents: string | null; appRoot: string; locale: string; packaged: boolean }>('bootstrap');
let quitting = false;
class Application extends EventEmitter {
  isPackaged = bootstrap.packaged;
  whenReady() { return Promise.resolve(); }
  getPath(name: string) {
    if (name === 'userData') return bootstrap.userData;
    if (name === 'documents' && bootstrap.documents) return bootstrap.documents;
    throw new Error('Unsupported path');
  }
  getAppPath() { return bootstrap.appRoot; }
  getVersion() { return version; }
  getLocale() { return bootstrap.locale; }
  requestSingleInstanceLock() { return true; } // The Rust host holds the process-wide mutex.
  setAppUserModelId(_id: string) { /* Set by the native host. */ }
  quit() {
    if (quitting) return;
    quitting = true; this.emit('before-quit'); send({ kind: 'exit' });
    setTimeout(() => process.exit(0), 200).unref();
  }
}
export const app = new Application();
messages.on('shutdown', () => app.quit());
const windows = new Map<string, BrowserWindow>();
const ready = new Set<string>();
class WebContents extends EventEmitter {
  loading = true;
  constructor(readonly label: string) { super(); }
  send(channel: string, payload: unknown) { native('emit', { label: this.label, channel, payload }); }
  isLoading() { return this.loading; }
}
export class BrowserWindow extends EventEmitter {
  readonly label: string;
  readonly webContents: WebContents;
  private destroyed = false;
  constructor(options: { transparent?: boolean; x?: number; y?: number; width: number; height: number }) {
    super(); this.label = options.transparent ? 'overlay' : 'settings';
    this.webContents = new WebContents(this.label); windows.set(this.label, this);
    native('window', { label: this.label, action: 'configure', bounds: options });
  }
  static getAllWindows() { return [...windows.values()].filter(w => !w.destroyed); }
  private call(action: string, extra: object = {}) { return native<WindowState>('window', { label: this.label, action, ...extra }); }
  getBounds() { return this.call('state').bounds; }
  getContentBounds() { return this.getBounds(); }
  setBounds(bounds: Rect) { this.call('bounds', { bounds }); }
  isVisible() { return this.call('state').visible; }
  isFocused() { return this.call('state').focused; }
  isMinimized() { return this.call('state').minimized; }
  isDestroyed() { return this.destroyed; }
  show() { this.call('show'); }
  showInactive() { this.call('showInactive'); }
  hide() { this.call('hide'); }
  focus() { this.call('focus'); }
  blur() { this.call('blur'); }
  restore() { this.call('restore'); }
  setFocusable(value: boolean) { this.call('focusable', { value }); }
  setIgnoreMouseEvents(value: boolean, _options?: unknown) { this.call('ignore', { value }); }
  setAlwaysOnTop(value: boolean, _level?: string) { this.call('top', { value }); }
  async loadFile(_path: string, _options?: unknown) {
    this.webContents.emit('did-start-loading');
    if (ready.has(this.label)) setImmediate(() => this.loaded());
    else native('window', { label: this.label, action: 'load' });
  }
  loaded() {
    if (!this.webContents.loading) return;
    this.webContents.loading = false; this.webContents.emit('did-finish-load'); this.emit('ready-to-show');
  }
  closed() { this.destroyed = true; ready.delete(this.label); windows.delete(this.label); this.emit('closed'); }
}
messages.on('window-event', ({ label, event }) => {
  const window = windows.get(label);
  if (event === 'ready') { ready.add(label); window?.loaded(); }
  else if (event === 'closed') window?.closed();
  else window?.emit(event);
});
type IpcHandler = (event: { sender: WebContents | undefined }, ...args: any[]) => unknown;
const handlers = new Map<string, IpcHandler>();
export const ipcMain = { handle: (channel: string, handler: IpcHandler) => handlers.set(channel, handler) };
messages.on('call', async ({ id, sender, channel, args }) => {
  try {
    const handler = handlers.get(channel);
    if (!handler) throw new Error('Unknown application operation');
    const window = windows.get(sender);
    if (!window) throw new Error('Window is not initialized');
    const result = await handler({ sender: window.webContents }, ...args);
    send({ kind: 'answer', id, result: result ?? null });
  } catch (error) { send({ kind: 'answer', id, error: error instanceof Error ? error.message : 'Operation failed' }); }
});
const shortcuts = new Map<string, () => void>();
export const globalShortcut = {
  register(accelerator: string, handler: () => void) {
    if (shortcuts.has(accelerator)) return false;
    if (!native<boolean>('shortcut-register', { accelerator })) return false;
    shortcuts.set(accelerator, handler); return true;
  },
  unregister(accelerator: string) { native('shortcut-unregister', { accelerator }); shortcuts.delete(accelerator); },
  unregisterAll() { native('shortcuts-clear'); shortcuts.clear(); },
};
messages.on('shortcut', ({ accelerator }) => shortcuts.get(accelerator)?.());
type Display = { bounds: Rect; workArea: Rect; scaleFactor: number };
type Desktop = { displays: Display[]; cursor: { x: number; y: number }; scale: number };
let desktop: Desktop | null = null; let desktopAt = 0;
function currentDesktop() { if (!desktop || Date.now() - desktopAt > 25) { desktop = native<Desktop>('desktop'); desktopAt = Date.now(); } return desktop; }
function dip<T extends object>(value: T): T {
  const scale = currentDesktop().scale; return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, typeof v === 'number' ? v / scale : v])) as T;
}
export const screen = {
  getAllDisplays: () => currentDesktop().displays.map(display => ({ ...display, bounds: dip(display.bounds), workArea: dip(display.workArea) })),
  getPrimaryDisplay: () => screen.getAllDisplays()[0]!,
  getCursorScreenPoint: () => dip(currentDesktop().cursor),
  screenToDipPoint: (point: { x: number; y: number }) => dip(point),
  screenToDipRect: (_window: unknown, rect: Rect) => dip(rect),
};
let dialogId = 0;
const dialogs = new Map<number, (result: { canceled: boolean; filePaths: string[] }) => void>();
export const dialog = {
  showOpenDialog: (options: { defaultPath?: string; title?: string }) => new Promise<{ canceled: boolean; filePaths: string[] }>(resolve => {
    const id = ++dialogId; dialogs.set(id, resolve); native('pick-directory', { id, defaultPath: options.defaultPath, title: options.title });
  }),
};
messages.on('dialog-answer', ({ id, path }) => { dialogs.get(id)?.({ canceled: !path, filePaths: path ? [path] : [] }); dialogs.delete(id); });
export const shell = { openExternal: async (url: string) => { native('support', { url }); } };
type MenuItem = { label?: string; type?: string; click?: () => void };
export const Menu = { buildFromTemplate: (template: MenuItem[]) => template };
let tray: Tray | null = null;
export class Tray extends EventEmitter {
  private menu: MenuItem[] = [];
  constructor(_icon: string) { super(); tray = this; }
  setToolTip(_text: string) { /* Native tray has a fixed product name. */ }
  setContextMenu(menu: MenuItem[]) { this.menu = menu; native('tray-language', { settings: menu[0]?.label, quit: menu[2]?.label }); }
  destroy() { tray = null; }
  activate(id: string) { if (id === 'double-click') this.emit('double-click'); else this.menu[id === 'settings' ? 0 : 2]?.click?.(); }
}
messages.on('tray', ({ action }) => tray?.activate(action));
