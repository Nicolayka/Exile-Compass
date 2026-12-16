import { describe, expect, it, vi } from 'vitest';
const fake = vi.hoisted(() => ({
  created: vi.fn(), hide: vi.fn(), show: vi.fn(), focus: vi.fn(), restore: vi.fn(),
  callbacks: new Map<string, () => void>(), visible: false, minimized: false,
}));
vi.mock('electron', () => ({
  app: { getAppPath: () => 'C:/Example/fixture',getVersion:()=> '0.1.6' },
  BrowserWindow: class {
    constructor(options: unknown) { fake.created(options); }
    isDestroyed = () => false;
    isVisible = () => fake.visible;
    isMinimized = () => fake.minimized;
    restore = () => { fake.minimized = false; fake.restore(); };
    hide = () => { fake.visible = false; fake.hide(); };
    focus = fake.focus;
    show = () => { fake.visible = true; fake.show(); };
    loadFile = vi.fn().mockResolvedValue(undefined);
    once = (name: string, handler: () => void) => { fake.callbacks.set(name, handler); };
    on = (name: string, handler: () => void) => { fake.callbacks.set(name, handler); };
  },
}));
import { hideSettingsForStashFrame, openSettingsWindow, settingsWindowVisible } from '../../src/main/settings-window';
it('creates Settings only on request, reuses it and restores a minimized window', () => {
  expect(fake.created).not.toHaveBeenCalled();
  expect(settingsWindowVisible()).toBe(false);
  const window = openSettingsWindow();
  expect(fake.created).toHaveBeenCalledWith(expect.objectContaining({ show: false,title:'Exile Compass | v. 0.1.6' }));
  expect(fake.show).not.toHaveBeenCalled();
  fake.callbacks.get('ready-to-show')!();
  expect(settingsWindowVisible()).toBe(true);
  fake.minimized = true;
  expect(openSettingsWindow()).toBe(window);
  expect(fake.created).toHaveBeenCalledOnce();
  expect(fake.restore).toHaveBeenCalledOnce();
  const restore = hideSettingsForStashFrame();
  expect(settingsWindowVisible()).toBe(false); expect(fake.hide).toHaveBeenCalledOnce();
  restore(); expect(settingsWindowVisible()).toBe(true);
  fake.callbacks.get('closed')!();
  expect(settingsWindowVisible()).toBe(false);
});
