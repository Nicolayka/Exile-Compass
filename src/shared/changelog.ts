import type { Lang } from './types';
import { newerVersion } from '../core/features/updates/github-releases';

type Changes = { added: string[]; changed: string[] };
type ReleaseNotes = { version: string } & Record<Lang, Changes>;

export const changelog: ReleaseNotes[] = [
  {
  "version": "0.1.3",
  "ru": {
    "added": [
      "Добавлены карточки 128 карт Атласа, поиск по названию, группировка локаций по актам, перемещение и закрепление.",
      "Добавлены сканирование этажа Сехем, игровая карточка маршрута и наборы реликвий со сравнением бонусов.",
      "Добавлен помощник Хаоса с каталогом осложнений, считыванием вариантов и подсветкой опасных свойств.",
      "Добавлены подсказки маршрута кампании и поиск по признаку осквернения."
    ],
    "changed": [
      "Приложение переименовано в Exile Compass. Обновлены оформление настроек, прозрачность окон и названия локаций.",
      "Исправлены расположение меток тиров, выбор источников свойств и перенос записи автозапуска на новое имя."
    ]
  },
  "en": {
    "added": [
      "Added 128 Atlas map cards, name search, campaign act groups, dragging and pinning.",
      "Added Sekhemas floor scanning, an in-game route card and relic sets with bonus comparison.",
      "Added a Chaos helper with tribulation catalog, screen reading and danger highlighting.",
      "Added campaign route hints and a Corrupted price-check filter."
    ],
    "changed": [
      "Renamed the app to Exile Compass. Updated settings appearance, window background opacity and area names.",
      "Fixed tier placement, modifier source selection and startup registration migration."
    ]
  }
},
  {
    version: '0.1.2',
    ru: {
      added: [
        'Поиск предметов по Shift + R с категориями, фильтрами и импортом ссылок торговой площадки. Объявления показаны под фильтрами в том же окне.',
        'Сравнение до пяти предметов с разницей под значениями. Кнопка «Надетая вещь» в поиске считывает предмет после трёхсекундного отсчёта.',
        'Путеводитель по актам, список постоянных наград кампании и дневник фарма.',
        'История изменений по версиям. После обновления автоматически открывается вкладка «Что нового».',
      ],
      changed: [
        'Очередь торговли разделена на входящие, исходящие и историю. Добавлены быстрые действия и настраиваемые ответы.',
        'При входе в Windows наблюдатель запускается без консоли. При запуске игры оверлей подтверждает запуск и проверяет обновления.',
        'Настройки и журналы переносятся в подпапку MarketRitual в каталоге игры при первом запуске новой версии.',
      ],
    },
    en: {
      added: [
        'Item search on Shift + R with categories, filters and trade link import. Listings appear below the filters in the same window.',
        'Compare up to five items with differences shown below each value. The Equipped item button in search captures the hovered item after a three-second countdown.',
        'Campaign act guide, permanent rewards checklist, and farming journal.',
        'Version history. What’s New opens automatically after an update.',
      ],
      changed: [
        'The trade queue now separates incoming requests, outgoing requests and history, with quick actions and editable replies.',
        'The watcher starts without a console at Windows sign-in. When the game starts, the overlay confirms it is running and checks for updates.',
        'Settings and logs are copied to the MarketRitual subfolder of the game installation on the first launch after updating.',
      ],
    },
  },
  {
    version: '0.1.1',
    ru: {
      added: ['Сравнение предмета с объявлением, избранные поиски, шаблоны свойств и исключения продавцов.'],
      changed: ['Исправлены статус продавца и отображение собственных свойств. Гнёзда показываются числом, префиксы и суффиксы получили разные цвета.'],
    },
    en: {
      added: ['Compare an item with a listing, save favourite searches and property templates, and exclude sellers.'],
      changed: ['Fixed seller status and implicit modifiers. Socket counts are numeric, and prefixes and suffixes use distinct colours.'],
    },
  },
  {
    version: '0.1.0',
    ru: { added: ['Первый выпуск для Windows с прайс-чеком, торговыми запросами, подсветкой тайника и русским и английским интерфейсом.'], changed: [] },
    en: { added: ['First Windows release with price checks, trade requests, stash highlighting, and Russian and English interfaces.'], changed: [] },
  },
];

export function shouldShowChangelog(version: string, lastSeen: string | null): boolean {
  return changelog.some(release => release.version === version) && (!lastSeen || newerVersion(version, lastSeen));
}
