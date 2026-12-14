import { defaultSettings } from '../../src/core/platform/settings';
import type { GameSnapshot, SettingsView, TradeState } from '../../src/shared/ipc';
import { parseIni } from '../../src/core/platform/game-client/ini';
import { readGameConfig } from '../../src/core/platform/game-client/game-config';
export function settingsModel(): SettingsView {
  const s = defaultSettings();
  return { uiLanguage: 'ru', hotkeys: s.overlayHotkeys, gameFiles: s.gameFiles, league: s.league,
    manualInstallDir: null, gameWindow: null, anchor: null, pricePlacement: 'center',
    panels: {}, windowCorrection: s.windowCorrection, showWindowFrame: false, stashTabs: [],
    doNotDisturb: false, sound: s.sound, priceCheckEnabled: true, priceCheckHotkey: 'Shift+E',
    priceMaxListings: 10, priceStatus: 'online' };
}
export function gameSnapshot(): GameSnapshot {
  const bounds = { x: 900, y: 33, width: 1920, height: 993 };
  return { capturedAt: 1, windowState: { detected: bounds, bounds, source: 'auto', minimized: false, foreground: true, showFrame: false, error: null },
    gameFound: true, source: 'steam', installDir: 'D:/Fixture/PoE2', clientLogName: 'Client.txt', configPath: 'fixture.ini',
    config: readGameConfig(parseIni('[DISPLAY]\nresolution_width=1920\nresolution_height=1080\nfullscreen=false\nborderless_windowed_fullscreen=false\nrenderer_type=Vulkan\n[LANGUAGE]\nlanguage=ru\n')),
    tabKinds: { total: 11, verified: 2 }, calibrationPresets: 0, stashTabs: [], gameFiles: { readLog: false, readConfig: true },
    gameWindow: bounds, anchor: null, panels: {}, pricePlacement: 'center', problems: [] };
}
export function emptyTrade(): TradeState { return { active: [], history: [], outgoing: [], selectedId: null, overflow: 0, revision: 1,
  logStatus: 'disabled', doNotDisturb: false, sound: { enabled: false, volume: 0 }, notify: false }; }
