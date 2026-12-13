import type { Rect } from '../shared/types';
import { app, BrowserWindow, screen } from 'electron';
import path from 'node:path';
import { IpcChannel } from '../shared/ipc';

export type Overlay = {
  window: BrowserWindow;
  setVisible: (visible: boolean) => void;
  setContentVisible: (visible: boolean) => void;
  suspendForCapture: () => () => void;
  setInputFocus: (focused: boolean) => void;
  setInteractive: (interactive: boolean) => void;
  followGameWindow: (bounds: Rect | null, minimized: boolean) => void;
  isVisible: () => boolean;
  send: (channel: string, payload: unknown) => void;
};

const NON_INTERACTIVE = { forward: true } as const;

/**
 * Область оверлея — объединение всех мониторов, а не только основного.
 * Иначе на многомониторной конфигурации панель появляется на основном экране, а игра стоит на другом,
 * и выглядит это как «ничего не показало».
 */
function virtualBounds(): { x: number; y: number; width: number; height: number } {
  const displays = screen.getAllDisplays();
  if (displays.length === 0) {
    const area = screen.getPrimaryDisplay().workArea;
    return { x: area.x, y: area.y, width: area.width, height: area.height };
  }

  const left = Math.min(...displays.map((display) => display.bounds.x));
  const top = Math.min(...displays.map((display) => display.bounds.y));
  const right = Math.max(...displays.map((display) => display.bounds.x + display.bounds.width));
  const bottom = Math.max(...displays.map((display) => display.bounds.y + display.bounds.height));

  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * Прозрачное окно поверх игры (F-01…F-03).
 * По умолчанию мышь уходит в игру: клики принимает только та область, где renderer сам просит
 * интерактивность. Окно игры при этом не получает ни одного события от приложения.
 */
export function createOverlay(): Overlay {
  const area = virtualBounds();

  const window = new BrowserWindow({
    icon: path.join(app.getAppPath(), 'assets', process.platform === 'win32' ? 'marketritual.ico' : 'marketritual-icon-256.png'),
    x: area.x,
    y: area.y,
    width: area.width,
    height: area.height,
    show: false,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    // Окно принимает мышь, но не активируется: иначе клик по панели и её закрытие уводили фокус
    // из игры, и игроку приходилось снова кликать по окну игры.
    focusable: false,
    hasShadow: false,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(app.getAppPath(), 'dist/main/preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      autoplayPolicy: 'no-user-gesture-required',
    },
  });

  let requestedVisible = false;
  let available = false;
  let contentVisible = false;
  let captureSuspensions = 0;
  const updateVisibility = (): void => {
    if (requestedVisible && available && contentVisible && captureSuspensions === 0) {
      if (!window.isVisible()) window.showInactive();
    } else if (window.isVisible()) {
      window.setFocusable(false);
      window.setIgnoreMouseEvents(true, NON_INTERACTIVE);
      window.hide();
    }
  };

  window.setAlwaysOnTop(true, 'screen-saver');
  window.setIgnoreMouseEvents(true, NON_INTERACTIVE);

  window.on('blur', () => {
    window.setIgnoreMouseEvents(true, NON_INTERACTIVE);
  });

  window.on('close', () => {
    window.setIgnoreMouseEvents(true, NON_INTERACTIVE);
  });

  void window.loadFile(path.join(app.getAppPath(), 'dist/renderer', 'index.html'));

  return {
    window,
    setVisible(visible) {
      window.setIgnoreMouseEvents(true, NON_INTERACTIVE);
      requestedVisible = visible;
      updateVisibility();
      window.webContents.send(IpcChannel.overlayVisible, visible);
    },
    suspendForCapture() {
      captureSuspensions += 1;
      window.setIgnoreMouseEvents(true, NON_INTERACTIVE);
      updateVisibility();
      let released = false;
      return () => {
        if (released) return;
        released = true;
        captureSuspensions = Math.max(0, captureSuspensions - 1);
        updateVisibility();
      };
    },
    setContentVisible(visible) {
      contentVisible = visible;
      updateVisibility();
    },
    setInputFocus(focused) {
      if (focused && requestedVisible && available && contentVisible && captureSuspensions === 0) { window.setFocusable(true); window.focus(); }
      else { window.setFocusable(false); if (window.isFocused()) window.blur(); }
    },
    setInteractive(interactive) {
      // Фокус не забираем: он нужен игре. Мышь окно получает и без фокуса, а захват фокуса при
      // наведении сбивал управление в игре.
      if (interactive) {
        window.setIgnoreMouseEvents(false);
      } else {
        window.setIgnoreMouseEvents(true, NON_INTERACTIVE);
      }
    },
    followGameWindow(bounds, minimized) {
      available = Boolean(bounds) && !minimized;
      if (bounds && available) {
        const previous = window.getBounds();
        if (previous.x !== bounds.x || previous.y !== bounds.y || previous.width !== bounds.width || previous.height !== bounds.height) {
          window.setBounds(bounds);
        }
      }
      updateVisibility();
    },
    isVisible: () => requestedVisible,
    send(channel, payload) {
      window.webContents.send(channel, payload);
    },
  };
}
