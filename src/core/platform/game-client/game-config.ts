import { iniBool, iniGet, iniInt, type Ini } from './ini';
import type { Lang } from '../../../shared/types';

export type WindowMode = 'fullscreen' | 'borderless' | 'windowed';

/** Имена действий из [ACTION_KEYS] и [WASD_ACTION_KEYS], которые показываем как подсказку (F-74). */
export const HINTED_ACTIONS = [
  'chat',
  'open_market_panel',
  'open_inventory_panel',
  'open_social_panel',
  'close_panels',
  'highlight',
] as const;

export type GameConfigView = {
  resolution: { width: number; height: number } | null;
  windowMode: WindowMode | null;
  rendererType: string | null;
  language: Lang | 'unknown';
  chatLanguage: Lang | 'unknown';
  englishItemNames: boolean;
  /** Масштаб сетки тайника: влияет на размер ячейки, см. §2.3.1. */
  stashZoom: { divination: number | null; unique: number | null };
  hideUnavailableTabs: boolean | null;
  hideTabListBox: boolean | null;
  useStashAffinities: boolean | null;
  affinityAutoNavigation: boolean | null;
  showTradeChat: boolean | null;
  joinTradeChannel: number | null;
  tradeToastEnabled: boolean | null;
  gatewayId: string | null;
  framerateLimit: number | null;
  /** Действие → числа из конфига. Первое число — код клавиши (см. vk.ts). */
  keybinds: Record<string, number[]>;
  /** Ключи, которых в файле нет: отличает «выключено» от «неизвестно». */
  missingKeys: string[];
};

function lang(value: string | undefined): Lang | 'unknown' {
  return value === 'ru' || value === 'en' ? value : 'unknown';
}

/**
 * Числа из значений вида `81` и `85 2`.
 * Второе число есть в реальном конфиге (например `example_action=70 2`);
 * его семантика не подтверждена, поэтому оно сохраняется без трактовки.
 */
function numbers(raw: string | undefined): number[] {
  if (raw === undefined) {
    return [];
  }
  return raw
    .split(/\s+/)
    .map((part) => Number.parseInt(part, 10))
    .filter((value) => Number.isFinite(value));
}

export function readGameConfig(ini: Ini): GameConfigView {
  const missingKeys: string[] = [];

  const requireBool = (section: string, key: string): boolean | null => {
    const value = iniBool(ini, section, key);
    if (value === null) {
      missingKeys.push(`${section}/${key}`);
    }
    return value;
  };

  const resolutionWidth = iniInt(ini, 'DISPLAY', 'resolution_width');
  const resolutionHeight = iniInt(ini, 'DISPLAY', 'resolution_height');
  if (resolutionWidth === null) missingKeys.push('DISPLAY/resolution_width');
  if (resolutionHeight === null) missingKeys.push('DISPLAY/resolution_height');

  const fullscreen = iniBool(ini, 'DISPLAY', 'fullscreen');
  const borderless = iniBool(ini, 'DISPLAY', 'borderless_windowed_fullscreen');
  const windowMode: WindowMode | null =
    fullscreen === true
      ? 'fullscreen'
      : borderless === true
        ? 'borderless'
        : fullscreen === false && borderless === false
          ? 'windowed'
          : null;

  const keybinds: Record<string, number[]> = {};
  for (const section of ['ACTION_KEYS', 'WASD_ACTION_KEYS'] as const) {
    const prefix = section === 'WASD_ACTION_KEYS' ? 'wasd:' : 'kbm:';
    for (const action of HINTED_ACTIONS) {
      const values = numbers(iniGet(ini, section, action));
      if (values.length > 0) {
        keybinds[`${prefix}${action}`] = values;
      }
    }
  }

  return {
    resolution:
      resolutionWidth !== null && resolutionHeight !== null
        ? { width: resolutionWidth, height: resolutionHeight }
        : null,
    windowMode,
    rendererType: iniGet(ini, 'DISPLAY', 'renderer_type') ?? null,
    language: lang(iniGet(ini, 'LANGUAGE', 'language')),
    chatLanguage: lang(iniGet(ini, 'LANGUAGE', 'chat_language')),
    englishItemNames: iniBool(ini, 'UI', 'show_english_item_names') === true,
    stashZoom: {
      divination: iniInt(ini, 'UI', 'divination_stash_zoom'),
      unique: iniInt(ini, 'UI', 'unique_stash_zoom'),
    },
    hideUnavailableTabs: requireBool('UI', 'hide_unavailable_tabs'),
    hideTabListBox: requireBool('UI', 'hide_tablistbox'),
    useStashAffinities: requireBool('UI', 'use_stash_affinities'),
    affinityAutoNavigation: requireBool('UI', 'affinity_auto_navigation'),
    showTradeChat: iniBool(ini, 'UI', 'show_trade_chat'),
    joinTradeChannel: iniInt(ini, 'UI', 'join_trade_channel'),
    tradeToastEnabled: iniBool(ini, 'NOTIFICATIONS', 'TradeRequestDisplayToastPopup'),
    gatewayId: iniGet(ini, 'LOGIN', 'gateway_id') ?? null,
    framerateLimit: iniInt(ini, 'DISPLAY', 'framerate_limit'),
    keybinds,
    missingKeys,
  };
}
