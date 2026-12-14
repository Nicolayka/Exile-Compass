import { settingsWindowVisible } from './settings-window';
import { screen } from 'electron';
import type { Settings } from '../core/platform/settings';
import { resolveGameWindow } from '../core/platform/window/game-window';
import type { GameWindowView } from '../shared/ipc';
import { createGameWindowReader, type NativeGameWindow } from './native-game-window';

let native: NativeGameWindow = { bounds: null, minimized: false, foreground: false };
let nativeError: string | null = null;

export function currentGameWindow(settings: Settings): GameWindowView {
  return {
    detected: native.bounds,
    bounds: resolveGameWindow(native.bounds, settings.gameWindow, settings.windowCorrection),
    source: settings.gameWindow ? 'manual' : native.bounds ? 'auto' : 'unavailable',
    minimized: native.minimized, foreground: native.foreground,
    processId: native.processId,
    showFrame: settings.showWindowFrame && settingsWindowVisible(), error: nativeError,
  };
}

export function trackGameWindow(onChange: () => void): () => void {
  let read: ReturnType<typeof createGameWindowReader>;
  try { read = createGameWindowReader(); }
  catch (error) { nativeError = String(error); onChange(); return () => {}; }
  let last = '';
  const poll = (): void => {
    try {
      const value = read();
      native = { ...value, bounds: value.bounds ? screen.screenToDipRect(null, value.bounds) : null };
      nativeError = null;
    } catch (error) {
      native = { bounds: null, minimized: false, foreground: false };
      nativeError = String(error);
    }
    const key = JSON.stringify({ native, nativeError });
    if (key !== last) { last = key; onChange(); }
  };
  poll();
  const timer = setInterval(poll, 200);
  return () => clearInterval(timer);
}
