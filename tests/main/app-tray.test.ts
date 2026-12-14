import { expect, it, vi } from 'vitest';
const fake = vi.hoisted(() => ({ menu: vi.fn(), tooltip: vi.fn(), on: vi.fn(), destroy: vi.fn(), icon: vi.fn() }));
vi.mock('electron', () => ({ Menu: { buildFromTemplate: (entries: unknown[]) => entries }, Tray: class { constructor(icon: string) { fake.icon(icon); } setContextMenu = fake.menu; setToolTip = fake.tooltip; on = fake.on; destroy = fake.destroy; } }));
import { createAppTray } from '../../src/main/app-tray';
it('shows the icon at startup, opens settings and exits only on explicit actions', () => {
  const settings = vi.fn(), quit = vi.fn(); const tray = createAppTray('icon.ico', 'ru', { settings, quit });
  expect(fake.icon).toHaveBeenCalledWith('icon.ico'); expect(fake.tooltip).toHaveBeenCalledWith('Exile Compass');
  expect(settings).not.toHaveBeenCalled(); expect(quit).not.toHaveBeenCalled();
  const entries = fake.menu.mock.calls.at(-1)![0];
  expect(entries.map((entry: {label?: string}) => entry.label)).toEqual(['Параметры', undefined, 'Выйти']);
  entries[0].click(); entries[2].click(); expect(settings).toHaveBeenCalledOnce(); expect(quit).toHaveBeenCalledOnce();
  expect(fake.on).toHaveBeenCalledWith('double-click', settings);
  tray.update('en'); expect(fake.menu.mock.calls.at(-1)![0][0].label).toBe('Settings');
  tray.destroy(); expect(fake.destroy).toHaveBeenCalledOnce();
});
