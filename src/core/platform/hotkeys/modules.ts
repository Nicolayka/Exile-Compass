import { normalizeAccelerator } from './index';
import { availableKeys } from './key-pair';
export const moduleHotkeyDefaults = {
  trade: '', stash: '', areaGuide: 'Shift+F8', campaignMap: '', campaignCapture: '', farm: '', atlas: 'Shift+F9', trial: '', chaos: '', crafting: '',
  filter: '', relics: '', rewards: '', waystone: '', favorites: '', templates: '', comparison: '', instilling: '', ritual: '', inventory: '', quick: 'Shift+F10', history: '', gear: '', layouts: 'Shift+F11', sales: '', stashSearch: '', expedition: '', temple: '',
};
export type ModuleAction = keyof typeof moduleHotkeyDefaults;
export type ModuleHotkeys = Record<ModuleAction, string>;
export const moduleActions = Object.keys(moduleHotkeyDefaults) as ModuleAction[];
export function normalizeModuleHotkeys(value: unknown): ModuleHotkeys {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid module hotkeys');
  const source = value as Record<string, unknown>;
  return Object.fromEntries(moduleActions.map(action => {
    const raw = source[action] ?? moduleHotkeyDefaults[action];
    if (typeof raw !== 'string') throw new Error('Invalid module hotkey');
    const normalized = raw === '' ? '' : normalizeAccelerator(raw);
    if (normalized === null) throw new Error('Invalid module hotkey');
    if (normalized && normalized.split('+').some(key => !['CommandOrControl', 'Alt', 'Shift', 'Super'].includes(key) && !availableKeys.some(allowed => allowed.toLowerCase() === key.toLowerCase()))) throw new Error('Invalid module hotkey');
    return [action, normalized];
  })) as ModuleHotkeys;
}
export const hotkeySignature = (raw: string) => raw.replace('CommandOrControl', 'Ctrl').toLowerCase().split('+').sort().join('+');
