import { validNotificationAsset, validNotificationSound } from '../../../shared/notification-sound';
import type { NotificationAudio } from '../../../shared/notification-sound';
import { defaultEndgame, validEndgame, type EndgameSettings } from '../../features/endgame';
import { emptyCharacterStats, validCharacterStats, type CharacterStats } from '../../features/price-check/requirements';
import { normalizeAccelerator } from '../hotkeys';
import { moduleHotkeyDefaults, normalizeModuleHotkeys, hotkeySignature, type ModuleHotkeys } from '../hotkeys/modules';
import { parseKeyPair } from '../hotkeys/key-pair';
import { validTabProfile, type StashTabProfile } from '../../features/stash/offer-highlight';
import { zeroCorrection, type WindowCorrection } from '../window/game-window';
import type { CalibrationPreset } from '../../features/stash/geometry';
import { defaultReplyTemplate, type QuickReplyTemplate } from '../../features/offers/quick-replies';
import { validPanelSize, type Lang, type PanelPlacement } from '../../../shared/types';

export const SETTINGS_VERSION = 1;
export type { QuickReplyTemplate };

export type OverlaySettings = {
  /** Legacy mode retained for profile compatibility; the overlay now follows the game client area. */
  mode: 'workarea' | 'window';
  scale: number;
  hideWhenGameNotFocused: boolean;
};

import { defaultAreaGuide, validAreaGuide, type AreaGuideSettings } from '../../features/area-guide';

import { defaultFarmSettings, validFarmSettings, type FarmSettings } from '../../features/farm-journal';

export type Settings = {
  moduleHotkeys: ModuleHotkeys;
  endgame: EndgameSettings;
  farm: FarmSettings;
  areaGuide: AreaGuideSettings;
  version: number;
  uiLanguage: 'auto' | Lang;
  launchWithGame: boolean;
  lastSeenChangelog: string | null;
  characterStats: CharacterStats;
  overlay: OverlaySettings;
  overlayTheme: 'ornate' | 'simple';
  windowOpacity: number;
  sound: NotificationAudio;
  doNotDisturb: boolean;
  showTradeConversation: boolean;
  showQuestHints: boolean;
  deletedSentTradeKeys: string[];
  /**
   * Доступ к файлам игры. По умолчанию выключено: поддержка GGG 13.12.2026 советует не использовать
   * инструменты, которые «interact with the game files». Включается осознанно, с предупреждением в UI.
   */
  gameFiles: { readLog: boolean; readConfig: boolean };
  /** Лига для запросов к сайту торговли. Подтверждена живым ответом 13.12.2026. */
  league: string;
  leagueMode: 'auto' | 'manual';
  /** Значения на случай, когда Config.ini не читается, и папка игры, указанная вручную. */
  manual: {
    resolution: { width: number; height: number } | null;
    uiScale: number;
    /** Игра может стоять на любом диске и вне Steam — тогда каталог задаётся здесь. */
    installDir: string | null;
  };
  /**
   * Прямоугольник окна игры в экранных координатах. Нужен, чтобы рамка ячейки тайника попадала
   * в нужное место независимо от расположения панелей. null включает автоматическое определение игровой области через Win32.
   * Непустое значение включает ручной режим.
   */
  gameWindow: { x: number; y: number; width: number; height: number } | null;
  windowCorrection: WindowCorrection;
  showWindowFrame: boolean;
  /** Якорь сетки тайника в долях окна игры. Появляет рамку ячейки; без него подсветка не рисуется. */
  stashAnchor: { originX: number; originY: number; cellWidth: number; cellHeight: number } | null;
  stashTabs: StashTabProfile[];
  priceCheck: { enabled: boolean; placement: 'center' | 'cursor'; maxListings: number; status: 'any' | 'online' | 'onlineleague' };
  /** Позиции панелей внутри оверлея: игрок держит окно игры сбоку и ставит панели рядом. */
  panels: Record<string, PanelPlacement>;
  overlayHotkeys: {
    openSettings: string;
    openMarket: string;
    priceCheck: string;
    hideAll: string;
    openHistory: string;
    diagnostics: string;
    demoCard: string;
  };
  quickReplies: QuickReplyTemplate[];
  /** Ключ пресета: `${ширина}x${высота}@ui${масштаб}`. */
  stashCalibration: Record<string, CalibrationPreset>;
};

export function defaultSettings(): Settings {
  return {
    version: SETTINGS_VERSION,
    moduleHotkeys: { ...moduleHotkeyDefaults },
    uiLanguage: 'auto',
    launchWithGame: false,
    lastSeenChangelog: null,
    characterStats: emptyCharacterStats(),
    overlay: { mode: 'window', scale: 1, hideWhenGameNotFocused: true },
    overlayTheme: 'ornate',
    windowOpacity: 90,
    sound: { enabled: true, volume: 0.6, preset: 'classic' },
    doNotDisturb: false,
    showTradeConversation: true,
    showQuestHints: true,
    deletedSentTradeKeys: [],
    areaGuide: { ...defaultAreaGuide },
    endgame: defaultEndgame(),
    farm: { ...defaultFarmSettings },
    gameFiles: { readLog: false, readConfig: false },
    league: 'Conquerors of Wraeclast',
    leagueMode: 'auto',
    manual: { resolution: null, uiScale: 1, installDir: null },
    gameWindow: null,
    windowCorrection: zeroCorrection(),
    showWindowFrame: false,
    stashAnchor: null,
    stashTabs: [],
    priceCheck: { enabled: true, placement: 'center', maxListings: 10, status: 'online' },
    panels: {},
    overlayHotkeys: {
      openSettings: 'Shift+Space',
      openMarket: 'Shift+R',
      priceCheck: 'Shift+E',
      hideAll: 'CommandOrControl+Alt+H',
      openHistory: 'CommandOrControl+Alt+Y',
      diagnostics: 'CommandOrControl+Alt+D',
      demoCard: 'CommandOrControl+Alt+K',
    },
    quickReplies: [defaultReplyTemplate('sold'), defaultReplyTemplate('no'), defaultReplyTemplate('wait')],
    stashCalibration: {},
  };
}

export type MergeResult = { settings: Settings; problems: string[] };

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isString = (value: unknown): value is string => typeof value === 'string';

function mergeCalibration(raw: unknown, problems: string[]): Record<string, CalibrationPreset> {
  if (typeof raw !== 'object' || raw === null) {
    problems.push('stashCalibration: не объект, сброшено к пустому');
    return {};
  }

  const result: Record<string, CalibrationPreset> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value !== 'object' || value === null) {
      problems.push(`stashCalibration.${key}: не объект, пропущено`);
      continue;
    }
    const candidate = value as Record<string, unknown>;
    if (
      !isNumber(candidate.cellWidth) ||
      !isNumber(candidate.cellHeight) ||
      !isNumber(candidate.originX) ||
      !isNumber(candidate.originY)
    ) {
      problems.push(`stashCalibration.${key}: нет числовых cellWidth/cellHeight/originX/originY, пропущено`);
      continue;
    }
    result[key] = {
      cellWidth: candidate.cellWidth,
      cellHeight: candidate.cellHeight,
      originX: candidate.originX,
      originY: candidate.originY,
    };
  }
  return result;
}

/** Сборка настроек из произвольного JSON: известные поля берём, неизвестные игнорируем, битые логируем. */
export function mergeSettings(raw: unknown, base: Settings = defaultSettings()): MergeResult {
  const problems: string[] = [];
  if (typeof raw !== 'object' || raw === null) {
    return { settings: base, problems: ['settings.json не является объектом — применены значения по умолчанию'] };
  }

  const source = raw as Record<string, unknown>;
  const settings: Settings = structuredClone(base);
  if (source.overlayTheme === 'ornate' || source.overlayTheme === 'simple') settings.overlayTheme = source.overlayTheme;
  if (Number.isInteger(source.windowOpacity) && Number(source.windowOpacity) >= 30 && Number(source.windowOpacity) <= 100) settings.windowOpacity = Number(source.windowOpacity);
  if (validEndgame(source.endgame)) settings.endgame = source.endgame;
  if (validFarmSettings(source.farm)) settings.farm = { ...source.farm };
  if (validAreaGuide(source.areaGuide)) settings.areaGuide = { ...source.areaGuide };

  if (source.uiLanguage === 'auto' || source.uiLanguage === 'ru' || source.uiLanguage === 'en') {
    settings.uiLanguage = source.uiLanguage;
  } else if (source.uiLanguage !== undefined) {
    problems.push('uiLanguage: допустимы auto, ru, en');
  }

  const overlay = source.overlay as Record<string, unknown> | undefined;
  if (overlay) {
    if (overlay.mode === 'workarea' || overlay.mode === 'window') settings.overlay.mode = overlay.mode;
    if (isNumber(overlay.scale) && overlay.scale >= 0.5 && overlay.scale <= 3) settings.overlay.scale = overlay.scale;
    else if (overlay.scale !== undefined) problems.push('overlay.scale: диапазон 0.5–3');
    if (typeof overlay.hideWhenGameNotFocused === 'boolean')
      settings.overlay.hideWhenGameNotFocused = overlay.hideWhenGameNotFocused;
  }

  const sound = source.sound as Record<string, unknown> | undefined;
  if (sound) {
    if(validNotificationAsset(sound.custom))settings.sound.custom={name:sound.custom.name,data:sound.custom.data};
    if (validNotificationSound(sound.preset)) settings.sound.preset = sound.preset;
    if (typeof sound.enabled === 'boolean') settings.sound.enabled = sound.enabled;
    if (isNumber(sound.volume) && sound.volume >= 0 && sound.volume <= 1) settings.sound.volume = sound.volume;
  }

  if (validCharacterStats(source.characterStats)) settings.characterStats = { ...source.characterStats };
  if (typeof source.launchWithGame === 'boolean') settings.launchWithGame = source.launchWithGame;
  if (typeof source.lastSeenChangelog === 'string' && /^\d{1,8}\.\d{1,8}\.\d{1,8}$/u.test(source.lastSeenChangelog)) settings.lastSeenChangelog = source.lastSeenChangelog;
  if (typeof source.doNotDisturb === 'boolean') settings.doNotDisturb = source.doNotDisturb;
  if(typeof source.showQuestHints==='boolean')settings.showQuestHints=source.showQuestHints;
  if (typeof source.showTradeConversation === 'boolean') settings.showTradeConversation = source.showTradeConversation;
  if (Array.isArray(source.deletedSentTradeKeys)) {
    settings.deletedSentTradeKeys = source.deletedSentTradeKeys.filter((key): key is string => typeof key === 'string' && /^[a-f0-9]{64}$/u.test(key)).slice(-2000);
  }

  const gameFiles = source.gameFiles as Record<string, unknown> | undefined;
  if (gameFiles) {
    if (typeof gameFiles.readLog === 'boolean') settings.gameFiles.readLog = gameFiles.readLog;
    else if (gameFiles.readLog !== undefined) problems.push('gameFiles.readLog: ожидался true или false');
    if (typeof gameFiles.readConfig === 'boolean') settings.gameFiles.readConfig = gameFiles.readConfig;
    else if (gameFiles.readConfig !== undefined) problems.push('gameFiles.readConfig: ожидался true или false');
  }

  if (source.leagueMode === 'manual') settings.leagueMode = 'manual';
  if (isString(source.league) && source.league.trim() !== '') settings.league = source.league.trim();

  const manual = source.manual as Record<string, unknown> | undefined;
  if (manual) {
    const resolution = manual.resolution as Record<string, unknown> | null | undefined;
    if (resolution && isNumber(resolution.width) && isNumber(resolution.height)) {
      settings.manual.resolution = { width: resolution.width, height: resolution.height };
    } else if (resolution !== null && resolution !== undefined) {
      problems.push('manual.resolution: нужны числовые width и height');
    }
    if (isNumber(manual.uiScale) && manual.uiScale >= 0.5 && manual.uiScale <= 3) settings.manual.uiScale = manual.uiScale;
    else if (manual.uiScale !== undefined) problems.push('manual.uiScale: диапазон 0.5–3');

    if (manual.installDir === null) settings.manual.installDir = null;
    else if (isString(manual.installDir) && manual.installDir.trim() !== '')
      settings.manual.installDir = manual.installDir.trim();
    else if (manual.installDir !== undefined) problems.push('manual.installDir: ожидалась строка или null');
  }

  const gameWindow = source.gameWindow as Record<string, unknown> | null | undefined;
  if (gameWindow === null) {
    settings.gameWindow = null;
  } else if (gameWindow) {
    if (
      isNumber(gameWindow.x) &&
      isNumber(gameWindow.y) &&
      isNumber(gameWindow.width) &&
      isNumber(gameWindow.height) &&
      gameWindow.width > 0 &&
      gameWindow.height > 0
    ) {
      settings.gameWindow = {
        x: gameWindow.x,
        y: gameWindow.y,
        width: gameWindow.width,
        height: gameWindow.height,
      };
    } else {
      problems.push('gameWindow: нужны числовые x, y, width, height с width и height больше нуля');
    }
  }

  if (typeof source.showWindowFrame === 'boolean') settings.showWindowFrame = source.showWindowFrame;
  if (source.windowCorrection && typeof source.windowCorrection === 'object') {
    const correction = source.windowCorrection as Record<string, unknown>;
    if (['x', 'y', 'width', 'height'].every(key => isNumber(correction[key]) && Math.abs(correction[key] as number) <= 10000)) {
      settings.windowCorrection = { x: correction.x as number, y: correction.y as number, width: correction.width as number, height: correction.height as number };
    } else problems.push('windowCorrection: нужны конечные числа от -10000 до 10000');
  }

  const priceCheck = source.priceCheck as Record<string, unknown> | undefined;
  if (priceCheck && typeof priceCheck.enabled === 'boolean') settings.priceCheck.enabled = priceCheck.enabled;
  if (priceCheck && Number.isInteger(priceCheck.maxListings) && (priceCheck.maxListings as number) >= 1 && (priceCheck.maxListings as number) <= 10) settings.priceCheck.maxListings = priceCheck.maxListings as number;
  else if (priceCheck?.maxListings !== undefined) problems.push('priceCheck.maxListings: нужно целое число от 1 до 10');
  if (priceCheck && ['any', 'online', 'onlineleague'].includes(priceCheck.status as string)) settings.priceCheck.status = priceCheck.status as Settings['priceCheck']['status'];
  else if (priceCheck?.status !== undefined) problems.push('priceCheck.status: допустимы any, online, onlineleague');
  if (priceCheck?.placement === 'center' || priceCheck?.placement === 'cursor') settings.priceCheck.placement = priceCheck.placement;
  else if (priceCheck?.placement !== undefined) problems.push('priceCheck.placement: center/cursor');

  const anchor = source.stashAnchor as Record<string, unknown> | null | undefined;
  if (anchor === null) {
    settings.stashAnchor = null;
  } else if (anchor) {
    const values = [anchor.originX, anchor.originY, anchor.cellWidth, anchor.cellHeight];
    if (values.every((value) => isNumber(value)) && (anchor.cellWidth as number) > 0 && (anchor.cellHeight as number) > 0) {
      settings.stashAnchor = {
        originX: anchor.originX as number,
        originY: anchor.originY as number,
        cellWidth: anchor.cellWidth as number,
        cellHeight: anchor.cellHeight as number,
      };
    } else {
      problems.push('stashAnchor: нужны доли originX, originY и положительные cellWidth, cellHeight');
    }
  }

  if (Array.isArray(source.stashTabs)) {
    settings.stashTabs = [];
    const names = new Set<string>();
    for (const profile of source.stashTabs) {
      if (!validTabProfile(profile) || names.has(profile.name.trim())) {
        problems.push('stashTabs: пропущена некорректная или повторная вкладка');
        continue;
      }
      names.add(profile.name.trim());
      settings.stashTabs.push({ name: profile.name.trim(), kind: profile.kind, anchor: { ...profile.anchor }, ...(profile.button ? { button: { ...profile.button } } : {}), ...(profile.folder ? { folder: { ...profile.folder, name: profile.folder.name.trim(), ...(profile.folder.button ? { button: { ...profile.folder.button } } : {}) } } : {}) });
    }
  }

  const panels = source.panels as Record<string, unknown> | undefined;
  if (panels) {
    for (const [name, value] of Object.entries(panels)) {
      const pos = value as Record<string, unknown> | null;
      if (pos && isNumber(pos.x) && isNumber(pos.y)) settings.panels[name] = { x: pos.x, y: pos.y, ...(validPanelSize(pos.size) ? { size: { width: pos.size.width, height: pos.size.height } } : {}) };
      else problems.push(`panels.${name}: нужны числовые x и y`);
    }
  }

  const hotkeys = source.overlayHotkeys as Record<string, unknown> | undefined;
  if (source.moduleHotkeys !== undefined) {
    try { settings.moduleHotkeys = normalizeModuleHotkeys(source.moduleHotkeys); }
    catch { problems.push('moduleHotkeys: неверные сочетания, восстановлены стандартные'); }
  }
  if (hotkeys) {
    for (const key of Object.keys(settings.overlayHotkeys) as (keyof Settings['overlayHotkeys'])[]) {      const value = hotkeys[key];
      if (isString(value) && value.length > 0) settings.overlayHotkeys[key] = value;
      else if (value !== undefined) problems.push(`overlayHotkeys.${key}: ожидалась строка`);
    }
  }

  settings.overlayHotkeys.openSettings = normalizeAccelerator(settings.overlayHotkeys.openSettings) ?? 'Shift+Space';

  // Legacy three-key accelerators migrate to the new two-key default.
  const pair = parseKeyPair(settings.overlayHotkeys.priceCheck);
  const signature = (raw: string) => raw.replace('CommandOrControl', 'Ctrl').toLowerCase().split('+').sort().join('+');
  if (!pair || signature(pair.join('+')) === signature(settings.overlayHotkeys.openSettings)) {
    settings.overlayHotkeys.priceCheck = signature(settings.overlayHotkeys.openSettings) === signature('Shift+E') ? 'Q+E' : 'Shift+E';
  } else settings.overlayHotkeys.priceCheck = pair.join('+');
  const taken = [settings.overlayHotkeys.openSettings, settings.overlayHotkeys.priceCheck].map(signature);
  settings.overlayHotkeys.openMarket = [normalizeAccelerator(settings.overlayHotkeys.openMarket), 'Shift+R', 'Ctrl+Shift+R']
    .find((key): key is string => !!key && !taken.includes(signature(key))) ?? 'Alt+Shift+R';

  if (Array.isArray(source.quickReplies)) {
    const accepted: QuickReplyTemplate[] = [];
    for (const item of source.quickReplies as unknown[]) {
      const candidate = item as Record<string, unknown>;
      const text = candidate?.text as Record<string, unknown> | undefined;
      if (isString(candidate?.id) && isString(candidate?.accelerator) && isString(text?.ru) && isString(text?.en)) {
        accepted.push({
          id: candidate.id,
          accelerator: candidate.accelerator,
          text: { ru: text.ru, en: text.en },
        });
      } else {
        problems.push('quickReplies: пропущен шаблон без id/accelerator/text.ru/text.en');
      }
    }
    if (accepted.length > 0) settings.quickReplies = accepted;
  }

  if (source.stashCalibration !== undefined) {
    settings.stashCalibration = mergeCalibration(source.stashCalibration, problems);
  }

  const oldModules=source.moduleHotkeys;
  for(const action of ['quick','layouts'] as const){
    if(!oldModules || typeof oldModules!=='object' || !Object.hasOwn(oldModules,action)){
      const accelerator=settings.moduleHotkeys[action];
      const used=[...Object.values(settings.overlayHotkeys),...settings.quickReplies.map(r=>r.accelerator??''),...Object.entries(settings.moduleHotkeys).filter(([key])=>key!==action).map(([,value])=>value)];
      if(accelerator&&used.some(key=>key&&hotkeySignature(key)===hotkeySignature(accelerator)))settings.moduleHotkeys[action]='';
    }
  }
  if(settings.sound.preset==='custom'&&!settings.sound.custom)settings.sound.preset='classic';
  return { settings, problems };
}
