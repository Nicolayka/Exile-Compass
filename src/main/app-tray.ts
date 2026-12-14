import { Menu, Tray } from 'electron';
import type { Lang } from '../shared/types';
export function createAppTray(icon: string, language: Lang, actions: { settings: () => void; quit: () => void }) {
  const tray = new Tray(icon);
  tray.setToolTip('Exile Compass');
  tray.on('double-click', actions.settings);
  const update = (lang: Lang) => tray.setContextMenu(Menu.buildFromTemplate([
    { label: lang === 'ru' ? 'Параметры' : 'Settings', click: actions.settings },
    { type: 'separator' },
    { label: lang === 'ru' ? 'Выйти' : 'Exit', click: actions.quit },
  ]));
  update(language);
  return { update, destroy: () => tray.destroy() };
}
