import { expect, it } from 'vitest';
import { moduleHotkeyDefaults, normalizeModuleHotkeys, hotkeySignature } from '../../../src/core/platform/hotkeys/modules';
import { defaultSettings, mergeSettings } from '../../../src/core/platform/settings';
it('migrates existing profiles without changing established shortcuts', () => {
  const { settings } = mergeSettings({ overlayHotkeys: { openSettings: 'Shift+End', priceCheck: 'Q+E' } });
  expect(settings.overlayHotkeys.openSettings).toBe('Shift+End');
  expect(settings.overlayHotkeys.priceCheck).toBe('Q+E');
  expect(settings.moduleHotkeys).toEqual(moduleHotkeyDefaults);
});
it('persists custom module shortcuts and intentionally disabled bindings', () => {
  const input = { ...defaultSettings(), moduleHotkeys: { ...moduleHotkeyDefaults, crafting: 'ctrl+f3', atlas: '' } };
  const { settings } = mergeSettings(input);
  expect(settings.moduleHotkeys.crafting).toBe('CommandOrControl+F3');
  expect(settings.moduleHotkeys.atlas).toBe('');
  expect(normalizeModuleHotkeys(settings.moduleHotkeys)).toEqual(settings.moduleHotkeys);
  expect(hotkeySignature('Ctrl+Shift+F3')).toBe(hotkeySignature('Shift+CommandOrControl+F3'));
  expect(() => normalizeModuleHotkeys({ crafting: 'invalid-key' })).toThrow();
});
it('keeps an existing Shift F10 binding when adding the quick menu to an older profile',()=>{const {settings}=mergeSettings({overlayHotkeys:{openSettings:'Shift+F10'},moduleHotkeys:{crafting:'Alt+F6'}});expect(settings.overlayHotkeys.openSettings).toBe('Shift+F10');expect(settings.moduleHotkeys.crafting).toBe('Alt+F6');expect(settings.moduleHotkeys.quick).toBe('');});
it('adds the layout shortcut without replacing an old binding or enabling an explicitly disabled shortcut',()=>{
 expect(defaultSettings().moduleHotkeys.layouts).toBe('Shift+F11');
 expect(mergeSettings({moduleHotkeys:{crafting:'Shift+F11'}}).settings.moduleHotkeys.layouts).toBe('');
 expect(mergeSettings({moduleHotkeys:{layouts:''}}).settings.moduleHotkeys.layouts).toBe('');
});
