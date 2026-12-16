import { app, BrowserWindow } from 'electron';
import path from 'node:path';

let current: BrowserWindow | null = null;

/**
 * Отдельное окно настроек: панель оверлея остаётся прозрачной и клик-через, а редактировать
 * параметры в ней неудобно. Окно обычное — его можно двигать, ресайзить и закрыть без выхода из приложения.
 */
export function openSettingsWindow(bounds?: { x: number; y: number; width: number; height: number }): BrowserWindow {
  if (current && !current.isDestroyed()) {
    if (current.isMinimized()) current.restore();
    current.show();
    current.focus();
    return current;
  }

  current = new BrowserWindow({
    icon: path.join(app.getAppPath(), 'assets', process.platform === 'win32' ? 'exilecompass.ico' : 'exilecompass-icon-256.png'),
    x: bounds?.x,
    y: bounds?.y,
    width: bounds?.width ?? 980,
    height: bounds?.height ?? 740,
    minWidth: 720,
    minHeight: 520,
    show: false,
    title: `Exile Compass | v. ${app.getVersion()}`,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(app.getAppPath(), 'dist/main/preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  current.once('ready-to-show', () => current?.show());
  current.on('closed', () => {
    current = null;
  });

  void current.loadFile(path.join(app.getAppPath(), 'dist/renderer', 'index.html'), { query: { view: 'settings' } });
  return current;
}

export function settingsWindowBounds(): { x: number; y: number; width: number; height: number } | null {
  if (!current || current.isDestroyed()) {
    return null;
  }
  const b = current.getBounds();
  return { x: b.x, y: b.y, width: b.width, height: b.height };
}

export function settingsWindowVisible(): boolean {
  return Boolean(current && !current.isDestroyed() && current.isVisible());
}

/** Hide only our settings window during the explicitly requested graphical editor. */
export function hideSettingsForStashFrame(): () => void {
  const window = current;
  const wasVisible = !!window && !window.isDestroyed() && window.isVisible();
  if (wasVisible) window!.hide();
  return () => { if (wasVisible && window && current === window && !window.isDestroyed()) window.show(); };
}

export function isSettingsSender(sender: unknown): boolean { return !!current && !current.isDestroyed() && current.webContents === sender; }
export function hideSettingsWindow(): void { if (current && !current.isDestroyed()) current.hide(); }
