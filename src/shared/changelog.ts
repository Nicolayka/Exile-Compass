import type { Lang } from './types';
import { newerVersion } from '../core/features/updates/github-releases';

type Changes = { added: string[]; changed: string[] };
type ReleaseNotes = { version: string } & Record<Lang, Changes>;

/** Changes in development; do not rewrite the notes of published releases. */
export const upcomingChanges: Record<Lang, Changes> = { ru: { added: [], changed: [] }, en: { added: [], changed: [] } };

export const changelog: ReleaseNotes[] = [
{
  "version": "0.1.7",
  "ru": {
    "added": [
      "Добавлен поиск горячих клавиш по названию инструмента и комбинации.",
      "Добавлен каталог подсказок для 217 квестовых и местных предметов: куда отнести, кому передать или где применить. Архивные и неподтверждённые записи отмечены отдельно; торговые действия для предметов заданий скрыты.",
      "Добавлены вновь открытые карты Атласа из PoE 2 1.0.0c, отдельные категории щитов и актуальные каталоги предметов и свойств на русском и английском.",
      "Добавлена проверка пересечений правил фильтра с подсветкой, переходом к правилам и учётом порядка, редкости, уровней и исключений.",
      "Расширен дневник забегов: возврат в экземпляр, связанные подлокации, история с фильтрами, заметки и CSV; валюта и счётчики опыта/убийств фиксируются вручную.",
      "Добавлено наложение плана Сехем на игровую карту с цветными метками, маршрутом, прозрачностью и автоматическим скрытием при закрытии карты.",
      "Добавлена настройка показа переписки во входящих, исходящих и истории торговли.",
      "Добавлена раскрываемая переписка в карточках торговых запросов: входящие и отправленные сообщения с временем, сохранение в истории сделки до выхода из приложения.",
      "Добавлены инструкция помощи со схемами кампании и ссылки на закреплённую тему GitHub и Discord.",
      "Добавлена загрузка своего звука торговых уведомлений с предпрослушиванием и настройкой громкости.",
      "Добавлены библиотека планов храма, импорт и экспорт JSON, справка 32 типов комнат, цветные метки и прозрачное наложение схемы поверх игры.",
      "Добавлено чтение схемы храма по подписанным образцам: снимок с отсчётом, настройка сетки, проверка и перенос комнат без автоматического изменения соединений.",
      "Добавлен ручной планировщик Затерянного храма: комнаты, тиры, подсказки соседства, соединения, путь к цели и сохранение личной схемы.",
      "Добавлены две темы оверлея: классическая и простая с лёгким серым полупрозрачным фоном и обычными рамками, включая оформление настроек.",
      "Добавлена сводка эффектов осложнений Хаоса с отдельными обычными и максимальными сопротивлениями; считывание вариантов показывает отсчёт и скрывает оверлей на время снимка.",
      "Добавлены ручное подтверждение и отмена получения постоянных наград, отдельный список подтверждённых наград и сохранение отметок по персонажам.",
      "Добавлены общий вид накопленной карты, автоматическая стыковка подтверждённых перекрытий, ручные метки и совмещение мышью, импорт/экспорт JSON-схем с метками.",
      "Добавлены восстановление совмещения сохранённых кадров после перезапуска и выбор папки хранения образцов с предупреждением о нагрузке на диск игры.",
      "Добавлены ручной и автоматический сбор образцов миникарты, выбор интервала и приостановка сохранения при скрытой миникарте. Область редактируется мышью и числами с подтверждением или отменой. Кадры и сведения о локации сохраняются локально.",
      "Добавлены последовательный выбор акта и локации в одной строке, автоматическая область миникарты с необязательной калибровкой и отдельные папки с номерами для разных генераций локации.",
      "Подготовлен интерфейс наложения схем кампании с тихим закреплённым режимом без шапки и фона; каталог ожидает игровых образцов."
    ],
    "changed": [
      "README сокращён до общего описания; подробные руководства и скриншоты вынесены на отдельные страницы по разделам.",
      "Переработано сравнение: компактные названия в заголовках колонок, полная карточка при наведении, закрепление заголовков и характеристик, горизонтальная прокрутка до пяти вещей и тиры возле своих значений.",
      "Исправлены выбор свойств с обратным знаком, повторяющиеся варианты модификаторов, суммирование локальной защиты и порядок распространённых свойств в карточке.",
      "Исправлены старые перенаправления карточек Атласа, классификация текущих карт в дневнике фарма и поддержка классов экипировки в помощнике крафта.",
      "Исправлена совместимость фильтров с переименованиями валют PoE 2 1.0.0c при загрузке, проверке и сохранении; сохраняются собственные правила и история изменений основы.",
      "Уточнено объяснение фильтра добычи: результат относится к открытому файлу, добавлены подсказки проверки видимости в игре.",
      "Кнопки торговли получили понятные эмодзи и короткие подписи; подписаны вкладки и управление сундуком, группы действий переносятся по ширине окна.",
      "Исправлено просвечивание содержимого над закреплёнными вкладками редактора фильтра добычи в обеих темах.",
      "Исправлены совместимость избранного и шаблонов с объединёнными свойствами и сохранение ограничения редкости при сортировке.",
      "Исправлен поиск одинаково названных свойств уникальных предметов: варианты объединены и проверяются как альтернативы.",
      "Строка улучшения от осквернения оформлена компактной меткой с отдельными приглушёнными тегами.",
      "Выделены кнопки поиска в прайс-чеке, подсказка перенесена в угол, добавление и список избранного объединены в отдельную группу.",
      "Окно крафта получило закреплённую шапку, прокрутку содержимого и читаемую подложку. Кнопки инструментов центрированы; заголовки предметов разделены на светлую и тёмную половины в цветах редкости.",
      "Ответы в торговле по умолчанию на английском; язык уточняется по обычным сообщениям, ручной выбор доступен во входящих и исходящих карточках. Уплотнены сводки цены и уменьшены иконки валют.",
      "Исправлено переполнение сводки эффектов Хаоса в узком окне.",
      "Быстрое меню разделено на категории и подгруппы как в настройках; поиск работает по всем разделам.",
      "В помощнике Хаоса выбранные осложнения скрыты из доступных вариантов и показаны компактными метками с описанием при наведении.",
      "Исправлена отправка входящих торговых ответов и команд: кнопки вводят и отправляют их в игре вместо копирования для ручной вставки.",
      "Исправлены показ и управление схемой в игре: приём мыши, загрузка сохранённых карт через меню, поворот и масштаб.",
      "Убрано ограничение на 200 кадров миникарты; общий предел хранения увеличен до 2 ГБ без удаления исходников.",
      "Исправлена остановка автоматического сохранения снимков при достижении лимита фрагментов или ошибке построения схемы."
    ]
  },
  "en": {
    "added": [
      "Added hotkey search by tool name and key combination.",
      "Added guidance for 217 quest and instance-local items: destinations, recipients and usage targets. Legacy and unconfirmed records are labelled separately; quest cards hide trade controls.",
      "Added re-enabled PoE 2 1.0.0c Atlas maps, distinct shield categories, and current Russian and English item and modifier catalogues.",
      "Added loot filter overlap warnings with highlighted rules, direct editing, and checks for priority, rarity, levels and exceptions.",
      "Expanded the run journal with instance re-entry, linked subareas, history filters, notes and CSV; currency, experience and kill counters are recorded manually.",
      "Added a Sekhema game-map overlay with colored markers, routes, opacity control and automatic hiding when the map closes.",
      "Added a setting to show or hide conversations in incoming, outgoing and historical trade cards.",
      "Added expandable conversations inside trade requests, showing received and sent messages with timestamps and retaining them in deal history until the app closes.",
      "Added campaign map contribution guidance and links to the pinned GitHub issue and Discord.",
      "Added custom trade notification audio with preview and volume control.",
      "Added a temple plan library, JSON import/export, a 32-type room reference, manual colour marks and a transparent in-game layout projection.",
      "Added sample-based temple layout reading: capture countdown, grid alignment, labelled icon matching and reviewed room transfer without guessed connections.",
      "Added a manual Lost Temple planner with rooms, tiers, neighbour hints, confirmed connections, goal routes and saved personal layouts.",
      "Added classic and simple overlay themes; the simple theme uses translucent grey panels and plain borders, including Settings.",
      "Added a Chaos affliction effect summary with separate elemental and maximum resistances; option scans show a countdown and hide the overlay during capture.",
      "Added manual permanent reward confirmation and undo, a separate confirmed list, and per-character saved overrides.",
      "Added a whole-map overview, automatic stitching of verified overlaps, manual markers and drag alignment, and annotated map JSON import/export.",
      "Added saved map alignment recovery after restarting and a sample storage folder selector with a warning about game-drive writes.",
      "Added manual minimap capture and automatic collection with a selected interval, pausing saves when the minimap is hidden. Move or resize the area, enter coordinates, then apply or cancel. Frames and location metadata are stored locally.",
      "Added side-by-side act and location selectors, an automatic minimap area with optional calibration, and separate numbered folders for different location instances.",
      "Prepared the campaign layout overlay with a quiet pinned mode without a header or background; the catalogue awaits game samples."
    ],
    "changed": [
      "README now contains an overview, with detailed guides and screenshots on separate section pages.",
      "Redesigned comparison with compact column titles, full item previews on hover, sticky headers and properties, horizontal scrolling for up to five items and tiers beside each item’s values.",
      "Fixed inverse modifier selection, duplicate modifier choices, additive local defence totals and common tooltip stat order.",
      "Fixed obsolete Atlas card redirects, current map classification in the run journal, and equipment class support in the crafting helper.",
      "Fixed PoE 2 1.0.0c currency-name compatibility during filter import, preview and save, preserving custom rules and tracked base edits.",
      "Clarified that loot filter explanations describe the open file and added in-game visibility checks.",
      "Trade buttons now show clear emoji and short labels; tabs and stash controls are labelled and action groups wrap to the panel width.",
      "Fixed scrolling content appearing above the pinned loot filter editor tabs in both themes.",
      "Fixed favourite and template compatibility with grouped modifiers and preserved rarity restrictions when sorting.",
      "Fixed searches for identically worded unique modifiers by grouping their IDs as alternatives.",
      "Corruption upgrade metadata now uses a compact label with separate muted tags.",
      "Highlighted price-check search actions, moved help to the corner and grouped favourite creation with the saved-search list.",
      "Crafting now uses a fixed header, scrollable content and a readable surface. Item tool buttons are centred; item headers have light and dark halves tinted by rarity.",
      "Trade replies default to English and adapt to ordinary peer messages, with manual overrides for incoming and outgoing requests. Price summaries and currency icons are more compact.",
      "Fixed Chaos effect summary overflow in narrow windows.",
      "Quick menu modules follow Settings categories and subgroups, with search across all categories.",
      "The Chaos helper hides selected afflictions from available choices and shows them as compact chips with description tooltips.",
      "Fixed incoming trade replies and commands: buttons now enter and send them in game instead of requiring a manual paste.",
      "Fixed in-game map visibility and controls: mouse interaction, saved map loading from the menu, rotation and scaling.",
      "Removed the 200-frame minimap capture limit; raised the total storage budget to 2 GB without deleting originals.",
      "Fixed automatic frame collection stopping when the mosaic fragment limit was reached or mosaic processing failed."
    ]
  }
},
{
  "version": "0.1.6",
  "ru": {
    "added": [
      "Добавлена настройка автопоказа планировщика при первом появлении карты Сехем, с локальным распознаванием заголовка и без переключения фокуса.",
      "Добавлены каталог наград, проклятий, благословений и обетов Сехем с игровыми описаниями и выбором нескольких эффектов вместо числовых оценок.",
      "Добавлена правка переходов на снимке Сехем: добавление, перенос конца, удаление, привязка к комнатам и отмена до переноса в план.",
      "Добавлена сохраняемая область карты Сехем: выбор двумя углами, корректируемая рамка и подтверждение, передача только карты, автоматическое распознавание комнат и переходов без обязательной калибровки.",
      "Добавлены торговые запросы и стандартные ответы на немецком, французском, испанском, португальском, корейском, японском, тайском и двух вариантах китайского.",
      "Добавлено предупреждение о торговых запросах, отсутствующих в журнале корейского клиента, в «Запросы и ответы».",
      "Добавлен общий счётчик скачиваний EXE всех версий на GitHub в «О приложении»."
    ],
    "changed": [
      "Исправлено распознавание запросов без цены: сохранены координаты, добавлена пометка «Цена не указана»; проверены отдельная цена вещи, общая договорная цена и цена на выкуп.",
      "Сохранено расположение комнат Сехем со снимка: карточка маршрута повторяет игровые ряды, промежутки и пустые места, независимо от правки связей.",
      "Уплотнена карточка маршрута Сехем: отдельные блоки комнат, значки действий с подсказками и описания на всю ширину; поиск эффектов очищается при смене категории.",
      "Добавлены локальное выравнивание контраста Сехем с подавлением текстуры, проверка ободков по 48 точкам, тёмной середины на исходном снимке и согласованности переходов; исходный снимок не меняется.",
      "Уточнено распознавание переходов Сехем: исходное разрешение, непрерывность золотой линии и отсечение диагоналей через несколько рядов.",
      "Исправлен запуск распознавания сразу после трёх точек калибровки Сехем; результат и кнопка переноса показаны над картой.",
      "Исправлена передача выбранной области Сехем при немедленном повторном снимке после подтверждения рамки.",
      "Исправлено первое сканирование Сехем без выбранной области в Tauri; убраны дублирующие заголовки вкладок эндгейма.",
      "Исправлены обработка крупных снимков и обрыва канала Tauri; устранена повторная публикация одинаковой dev-сборки.",
      "Исправлено сканирование этажа Сехем: отсчёт 3 с, скрытие настроек на время снимка, отмена и возврат окна.",
      "Уточнён автопоказ торговли: входящие и исходящие запросы, включая повторные входящие, поднимают окно при выключенном «Не беспокоить».",
      "Повторные одинаковые исходящие торговые запросы обновляют время существующей карточки без дублирования.",
      "Компоненты и лицензии объединены в свёрнутый блок под обновлениями в «О приложении».",
      "Разделено оформление уведомления обновления: блок настроек в приложении и компактное уведомление в стиле запуска поверх игры.",
      "Добавлена версия приложения рядом с названием в заголовке окна и боковом меню настроек."
    ]
  },
  "en": {
    "added": [
      "Added optional planner auto-opening when the Sekhema map first appears, using local title recognition without taking focus.",
      "Added a Sekhema rewards, Afflictions, Boons and Pledges catalog with game descriptions and multiple selections instead of numerical scores.",
      "Added Sekhema screenshot connection editing: add, move endpoints, delete, snap to rooms and undo before transferring to the plan.",
      "Added a saved Sekhema map crop: two-corner selection, adjustable frame and confirmation, map-only transfer and automatic room and connection detection without required calibration.",
      "Added trade requests and built-in replies in German, French, Spanish, Portuguese, Korean, Japanese, Thai and both Chinese variants.",
      "Added a Requests and replies warning about Korean-client trade requests missing from the game log.",
      "Added total GitHub release EXE downloads across all versions in About."
    ],
    "changed": [
      "Fixed unpriced trade requests with retained stash coordinates and a Price not specified label; verified per-item, tab-wide negotiable and buyout prices.",
      "Preserved captured Sekhema room positions: the route card retains in-game rows, spacing and gaps independently of connection edits.",
      "Refined the Sekhema route card with compact room blocks, labelled icon actions and full-width descriptions; effect search clears when changing category.",
      "Added local Sekhema contrast normalization, texture suppression, 48-point room-rim verification, original-image dark-interior checks and corridor consistency checks without modifying the capture.",
      "Improved Sekhema connections with original-resolution pixels, gold-line continuity and rejection of diagonals spanning multiple rows.",
      "Fixed room detection immediately after Sekhema calibration; results and the transfer button are shown above the map.",
      "Fixed the Sekhema crop passed to the immediate recapture after frame confirmation.",
      "Fixed the first Sekhema scan without a saved crop in Tauri; removed duplicate endgame tab headings.",
      "Fixed large screenshot responses and disconnected Tauri pipes; unchanged dev builds no longer republish the service.",
      "Fixed Sekhema floor capture with a visible countdown, temporary settings hiding, cancellation and window restoration.",
      "Incoming and outgoing trade notifications, including repeat incoming requests, raise the trade window when DND is off.",
      "Identical outgoing trade requests refresh the existing card timestamp instead of creating duplicates.",
      "Grouped components and licenses into one collapsed section below updates in About.",
      "Separated update notification styles: a settings section in the app and a startup-style toast in game.",
      "Added the running app version beside its name in the window title and settings sidebar."
    ]
  }
},
  {version: '0.1.5', ...{
 ru:{added:[
  'Добавлены недавно редактированные фильтры с датой изменения и быстрым открытием, включая сохранения в других папках.',
  'Добавлены значки добычи на мини-карте: форма, цвет, размер, предпросмотр, отключение и восстановление из фильтра.',
  'Добавлен выбор уровней неопознанных предметов 1–5 в правилах фильтра, автоматическое считывание и восстановление после импорта.',
  'Добавлена общая библиотека готовых фильтров NeverSink и Path of Filter с предпросмотром; лицензии перенесены в «О приложении».',
  'В экспорт фильтров добавлены MIT-лицензия Exile Compass и ссылка на репозиторий с сохранением лицензий сторонних основ.',
  'Редактор фильтра разделён на вкладки «Фильтр», «Правила», «Проверка и сохранение» с общим поиском, панелью правил и предпросмотром.',
  'Добавлены подвкладки Сехем, Хаоса, Ритуала и Экспедиции внутри Эндгейма без сворачивания содержимого.',
  'Добавлен автоматический список бонусов считанного или вставленного предмета в плане экипировки; ручные дополнения сохраняются.',
  'Добавлены выбор и удаление бонусов из каталога в плане экипировки с сохранением списка и целей.',
  'Добавлен конструктор поиска по тайнику и торговцам: И/ИЛИ, исключения, целочисленные диапазоны, проверка предмета и сохранённые строки.',
  'Добавлены настраиваемые сочетания опасных свойств карт и осложнений Хаоса.',
  'Добавлен подбор размещения реликвий Сехем с закрытыми клетками, двумя взвешенными бонусами и сохранением схемы.',
  'Добавлен ручной план Экспедиции с порядком целей, типами урона и накопленными предупреждениями.'
 ],changed:[
  'Исправлен слишком маленький размер окна сравнения; добавлены растягивание мышью и сохранение размеров.',
  'Добавлено распознавание самострелов как отдельного типа оружия в правилах фильтра.',
  'Уточнено определение всех оружейных типов, щитов, фокусов и колчанов; убрано автоматическое расширение образца до всего оружия.',
  'Добавлен явный выбор правил фильтра по типу предмета или названию базы, с сохранением редкостей и уровня.',
  'Добавлен один повтор считывания при пропущенном игрой копировании, с проверкой окна и предмета под курсором.',
  'Исправлено открытие служебных окон с недостаточной высотой и сохранение размера при обычных щелчках.',
  'Закреплена шапка служебных окон при прокрутке: название, булавка и закрытие остаются доступны.',
  'Исправлены ложная блокировка считывания посторонними клавишами (включая NumPad 2), перезапись предмета устаревшим обновлением и передача целей через IPC.',
  'Добавлены распределение цен, квартильный диапазон и явное исключение выбросов по загруженной странице, отдельно для каждой валюты.',
  'Добавлен перенос отслеживаемых правок основы фильтра с проверкой конфликтов, предпросмотром и отменой.'
 ]},
 en:{added:[
  'Added recently edited filters with modification dates and quick reopening, including saves to other folders.',
  'Added loot minimap icons with shape, colour, size, preview, disabling and restoration from filter files.',
  'Added unidentified item tier selection (1–5) in filter rules, automatic capture and restoration on import.',
  'Added a shared NeverSink and Path of Filter library with previews; license details are in About.',
  'Filter exports now include the Exile Compass MIT license and repository link, preserving third-party base licenses.',
  'Reorganized the filter editor into Filter, Rules, and Review and save tabs with shared search, a rule panel and preview.',
  'Added Sekhema, Chaos, Ritual and Expedition subtabs within Endgame with expanded contents.',
  'Added automatic bonus selection from captured or pasted gear, preserving manually added bonuses.',
  'Added catalog bonus selection and removal in the gear planner, with saved rows and targets.',
  'Added a stash and vendor query builder with AND/OR, exclusions, integer ranges, item testing and saved queries.',
  'Added configurable dangerous combinations for waystones and Chaos tribulations.',
  'Added a Sekhema relic layout planner with blocked cells, two weighted bonuses and saved layouts.',
  'Added a manual Expedition plan with target ordering, damage types and cumulative warnings.'
 ],changed:[
  'Fixed undersized comparison windows; added mouse resizing and saved dimensions.',
  'Added Russian crossbow aliases for separate crossbow filter rules.',
  'Refined weapon, shield, focus and quiver classification; sample rules no longer broaden to all weapons.',
  'Added explicit item-type or base-name sample rules, preserving rarity and level selections.',
  'Added one retry when the game misses item copying, with window and hovered-target checks.',
  'Fixed undersized utility windows on opening and ordinary clicks freezing their dimensions.',
  'Kept utility window headers visible while scrolling, including title, pin and close controls.',
  'Fixed false capture blocking by unrelated keys (including NumPad 2), stale refreshes overwriting captured items, and IPC serialization of targets.',
  'Added price distribution, quartiles and explicit outlier trimming for the loaded page, separately per currency.',
  'Added tracked base-filter edit migration with conflict review, preview and undo.'
 ]},
}},
  {
  "version": "0.1.4",
  "ru": {
    "added": [
      "Добавлено редактирование правил фильтра по образцу с отменой и сохранением приоритета.",
      "Добавлены правила по образцу для всей группы предметов, с показом или скрытием по редкости и уровню; исправлено распознавание ростовых щитов.",
      "Добавлен выбор звука торговых уведомлений с прослушиванием и проверкой громкости.",
      "Добавлено скрытие предметов по считанному базовому типу и редкости: отдельные приоритетные правила, удаление и отмена без изменения основы фильтра.",
      "Добавлены быстрое меню, история 30 вещей, передача предметов между инструментами, план улучшения экипировки, раскладки окон и подтверждённые продажи.",
      "Добавлены объяснение правил фильтра, инстилляция амулетов, помощник Ритуала и сравнение до пяти вещей одного типа из инвентаря."
    ],
    "changed": [
      "Добавлены источник и MIT-лицензия фильтров NeverSink в интерфейс, документацию и экспорт готовой основы.",
      "Обновлены значок приложения и баннер Exile Compass: компас отражает торговлю, кампанию и эндгейм.",
      "Папки данных переименованы в ExileCompass: настройки, история и журналы переносятся автоматически, старая папка остаётся резервной копией.",
      "При сохранении фильтра по умолчанию открывается папка Path of Exile 2 в Документах, с возможностью выбрать другую.",
      "Проверены все игровые базовые типы каталога фильтра; исправлены пропуски оружия, камней и предметов испытаний, добавлен выбор неоднозначных названий.",
      "Добавлен сброс формы после создания правила по образцу с зелёным подтверждением.",
      "Унифицированы кнопки быстрого вызова; сочетания клавиш показаны текстовыми подсказками.",
      "Разделены блоки быстрого меню и запуска приложения; расположение окон перенесено в настройки рамки. Добавлен быстрый вызов раскладок Shift+F11.",
      "Добавлен множественный выбор редкости в правилах фильтра по образцу и обычном редакторе.",
      "Исправлена отправка команды считывания предмета: клавиша копирования удерживается между кадрами игры.",
      "Исправлены переводы названий поиска и окон, отображение сочетаний клавиш в быстром меню и настройках.",
      "Приведены к единому оформлению служебные окна и диалоги; исправлен множественный выбор вложенных исключений фильтра.",
      "Объединены отсчёт и отмена считывания предметов; добавлено окончание имени фильтра после ExileCompass.",
      "Унифицированы кнопки и пояснения. В торговле собраны запросы, прайс-чек, поиск, сравнение и тайник; Ритуал перенесён в эндгейм, инструменты переименованы в «Экипировка и добыча»."
    ]
  },
  "en": {
    "added": [
      "Added sample-based filter rule editing with cancellation and unchanged priority.",
      "Added sample-based Show/Hide rules for entire item groups with rarity and item level bounds; fixed tower shield recognition.",
      "Added trade notification sound selection with instant preview and volume testing.",
      "Added sample-based hiding by exact base type and rarity, with priority rules, removal and undo while preserving the original filter.",
      "Added a quick menu, 30-item history, transfers between tools, equipment upgrade plans, window layouts and confirmed sales.",
      "Added filter rule explanations, amulet instilling, Ritual reward planning and comparison of up to five inventory items of the same type."
    ],
    "changed": [
      "Added NeverSink source attribution and MIT license notices to the UI, documentation and preset exports.",
      "Redesigned the Exile Compass app icon and banner around trade, campaign and endgame navigation.",
      "Renamed data folders to ExileCompass with automatic settings, history and log migration, keeping the old folder as a backup.",
      "Filter saving now opens the Path of Exile 2 Documents folder by default, with the option to choose another folder.",
      "Verified all player-visible filter base types, filled missing weapon, gem and trial translations, and added a choice for ambiguous names.",
      "Reset the sample-rule form after adding a rule and show a green confirmation.",
      "Unified module launch buttons and displayed shortcuts as plain text hints.",
      "Separated quick menu and startup settings, moved layouts to overlay settings and added the Shift+F11 layout shortcut.",
      "Added multiple rarity selection to sample-based and regular filter rules.",
      "Improved item capture by holding the copy key across game frames.",
      "Fixed search and window title translations and shortcut labels in the quick menu and settings.",
      "Unified service windows and dialogs; fixed multi-selection of nested loot filter exceptions.",
      "Unified item capture countdown and cancellation; added custom filename suffixes after ExileCompass.",
      "Unified buttons and instructions. Trading groups requests, price checks, search, comparison and stash; Ritual moved to Endgame, and Tools became Equipment and loot."
    ]
  }
},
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
