import { beforeEach, expect, it, vi } from 'vitest';
const shortcut = vi.hoisted(() => ({ register: vi.fn(), unregister: vi.fn(), unregisterAll: vi.fn() }));
vi.mock('electron', () => ({ globalShortcut: shortcut }));
import { HotkeyRegistry } from '../../src/main/hotkeys';
beforeEach(() => { vi.clearAllMocks(); shortcut.register.mockReturnValue(true); });
it('keeps the previous shortcut if replacement fails and releases it only after success', () => {
  const registry = new HotkeyRegistry(); const handler = vi.fn();
  registry.register({ openSettings: 'Shift+Space' }, { openSettings: handler }, vi.fn());
  shortcut.register.mockReturnValueOnce(false);
  expect(registry.replace('openSettings', 'Ctrl+F2', handler)).toBe(false);
  expect(shortcut.unregister).not.toHaveBeenCalled();
  expect(registry.bindings.openSettings).toBe('Shift+Space');
  expect(registry.replace('openSettings', 'Ctrl+F2', handler)).toBe(true);
  expect(shortcut.unregister).toHaveBeenCalledWith('Shift+Space');
  expect(registry.bindings.openSettings).toBe('CommandOrControl+F2');
});
it('rolls back the entire module group when one shortcut is occupied', () => {
  const registry = new HotkeyRegistry(); const handler = vi.fn();
  expect(registry.replaceGroup('module_', { crafting: 'Shift+F2', trade: 'Shift+F3' }, handler)).toBe(true);
  shortcut.register.mockReturnValueOnce(true).mockReturnValueOnce(false);
  expect(registry.replaceGroup('module_', { crafting: 'Shift+F4', trade: 'Shift+F5' }, handler)).toBe(false);
  expect(registry.bindings).toEqual({ module_crafting: 'Shift+F2', module_trade: 'Shift+F3' });
  const callback = shortcut.register.mock.calls.at(-1)![1];
  callback();
  expect(handler).toHaveBeenLastCalledWith('trade');
  expect(registry.replaceGroup('module_', {}, handler)).toBe(true);
  expect(registry.bindings).toEqual({});
});
