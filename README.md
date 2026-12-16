<p align="center">
  <img src="assets/exilecompass-banner.png" alt="Exile Compass — Path of Exile 2 companion overlay: trade, campaign and endgame" width="100%">
</p>

<p align="center">
  <a href="https://github.com/Nicolayka/Exile-Compass/actions/workflows/ci.yml"><img src="https://github.com/Nicolayka/Exile-Compass/actions/workflows/ci.yml/badge.svg?branch=master" alt="CI Windows"></a>
  <img src="https://img.shields.io/badge/OS-Windows_x64_%7C_x86-0078D4" alt="Windows x64 and x86">
  <img src="https://img.shields.io/badge/Game-Path_of_Exile_2-b69a62" alt="Path of Exile 2">
  <img src="https://img.shields.io/badge/Version-0.1.6-35b8ba" alt="Version 0.1.6">
  <img src="https://img.shields.io/badge/Tauri_%2B_Vue-2_%7C_3-42b883" alt="Tauri 2 and Vue 3">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue" alt="MIT license"></a>
  <a href="https://discord.gg/9kdv7sntmn"><img src="https://img.shields.io/badge/Discord-Community-5865F2" alt="Discord community"></a>
</p>

# Exile Compass — оверлей для Path of Exile 2 (PoE 2)

<p align="center">
  <a href="#русский"><b>🇷🇺 Русский</b></a>&nbsp; · &nbsp;
  <a href="#english"><b>🇬🇧 English</b></a>&nbsp; · &nbsp;
  <a href="#screenshots"><b>🖼 Скриншоты / Screenshots</b></a>
</p>

## Русский

Для сканера Сехем можно выбрать два угла карты, поправить рамку мышью или числами и подтвердить область: следующие снимки содержат только эту область. Комнаты с золотыми, сиреневыми и серыми рамками и золотые переходы распознаются автоматически; результат и кнопка переноса комнат показаны над картой; область сохраняется общей кнопкой настроек. Для распознавания рамок автоматически выравнивается локальный контраст и подавляется мелкая текстура; исходный снимок не меняется.

В настройках Сехем можно включить открытие планировщика при первом появлении карты: требуется чтение журнала, заголовок карты проверяется локально на экране. Карточка открывается один раз за посещение, без переключения фокуса.

В карточке Сехем комнаты разделены на компактные блоки со значками действий и подсказками. Схема сохраняет расположение комнат со снимка, включая смещение рядов и пустые места. В Сехем добавлен каталог проклятий, благословений, обетов и наград с игровыми описаниями на русском и английском: эффекты выбираются вручную, сканирование текста подсказок пока не выполняется. До переноса схемы можно добавлять, переносить и удалять связи на снимке с привязкой к комнатам и отменой действий.

При сканировании этажа Сехем настройки временно скрываются, а оверлей показывает отсчёт 3 секунды; после снимка настройки возвращаются. Улучшена обработка крупных снимков и ошибок связи со служебным процессом.

Торговля принимает запросы с отдельной ценой вещи, общей договорной ценой вкладки и ценой на выкуп. Запросы без суммы показываются с пометкой «Цена не указана»; координаты предмета сохраняются.

При выключенном «Не беспокоить» входящие и исходящие торговые запросы автоматически показывают окно торговли. «Не беспокоить» отключает всплытие и звук.

Повторные одинаковые исходящие торговые запросы обновляют время существующей карточки без дублирования.

Торговые запросы распознаются на русском, английском, немецком, французском, испанском, португальском, корейском, японском, тайском и китайском (традиционном и упрощённом). Стандартные ответы подбираются по языку сообщения; язык интерфейса остаётся независимым.

Торговая очередь читает журнал игры: некоторые сообщения корейского клиента могут в нём отсутствовать. Проверяйте также игровой чат; сам алфавит никнейма не является ограничением.

В «О приложении» показано «Количество установок оверлея — более …»: округлённый счётчик скачиваний EXE всех версий из релизов GitHub.

Источники и лицензии сторонних компонентов доступны в свёрнутом блоке под обновлениями в «О приложении».

Текущая версия приложения видна в заголовке окна и рядом с названием в настройках. Уведомление об обновлении следует стилю настроек, а поверх игры — стилю уведомления о запуске.

Exile Compass (ранее MarketRitual) — бесплатный оверлей для PoE 2 на Windows x64 и x86. Помогает торговать, проходить кампанию и планировать эндгейм.

- Сехем, Хаос, Ритуал и Экспедиция доступны отдельными подвкладками внутри «Кампания и фарм → Эндгейм», без сворачивания содержимого и повторяющихся названий вкладок.
- Оружейные типы разделены: одноручные и двуручные булавы, мечи, топоры, самострелы, ловушки и другие классы не объединяются в общее правило «Оружие».
- Быстрое открытие недавно редактированных фильтров: дата изменения, последние сохранения и восстановление правил без поиска файла вручную.
- Редактор фильтра разделён на три вкладки: «Фильтр», «Правила», «Проверка и сохранение». Есть общий поиск правил, панель добавления по предмету или вручную, итог условия и предпросмотр перед экспортом.
- Значки добычи на мини-карте: форма, цвет, размер, предпросмотр и отключение; настройка доступна также для правил по образцу и загруженной основы.
- Отдельный выбор уровня неопознанного предмета 1–5 («Неопознано (2 уровень)»), с автоматическим считыванием отметки и сохранением в фильтре.
- Правила фильтра по образцу: выбор по типу предмета или названию базы, действия «Показать»/«Скрыть», редкости и диапазон уровня.
- Если игра пропустила копирование предмета, оверлей автоматически повторяет его один раз при неизменном наведении.
- Служебные окна раскрываются по содержимому при открытии; размер можно изменить мышью.
- Шапки служебных окон остаются на месте при прокрутке: название, перемещение, закрепление и закрытие всегда доступны.
- План экипировки: считывание или вставка в выбранный слот с подтверждением, автоматический список бонусов предмета, ручные дополнения из каталога и сохранение целей.
- Конструктор поиска по тайнику и торговцам: условия И/ИЛИ, исключения, целочисленные диапазоны, проверка по предмету и сохранение строк на языке игры.
- Подробности оценки: распределение и квартильный диапазон цен загруженной страницы, отдельная статистика валют и отключаемое исключение выбросов. Цены объявлений не означают завершённые продажи.
- Обновление основы фильтра с переносом отслеживаемых правок, выбором при конфликтах и отменой. Для старого или вручную изменённого текста требуется отдельное подтверждение замены основы.
- Настраиваемые сочетания опасных свойств путевых камней и накопленных осложнений Хаоса.
- Подбор размещения реликвий Сехем по двум взвешенным бонусам, размерам и доступным клеткам; сохранение схемы в наборе. Ограниченный поиск не гарантирует оптимум.
- Помощник Экспедиции: ручной порядок целей, вставка или считывание свойств, выбранные типы урона и накопленные предупреждения. Сканирование всей карты не выполняется.
- Проверка цены предмета и подбор по выбранным характеристикам: нажмите на свойство и задайте диапазон «От» и «До».
- Карточки с оформлением по редкости, отдельными группами собственных свойств, префиксов и суффиксов, цветами и тирами.
- Расчёт общего, физического и стихийного УВС оружия. Если данных для расчёта нет, УВС скрыт.
- Количество гнёзд у экипировки и выбор количества гнёзд поддержки при поиске камней умений.
- Красная подсветка невыполненных требований к уровню и характеристикам персонажа; значения персонажа можно задать в настройках.
- Сравнение до пяти предметов из прайс-чека и поиска. В поиске нажмите «Надетая вещь» и за три секунды наведите курсор на предмет в экипировке. Считанная вещь служит базой сравнения до закрытия поиска. Таблица открывается в отдельном перетаскиваемом окне. Из неё можно написать продавцу.
- Страницы объявлений и сортировка по цене, редкости, уровню предмета, УВС и дате размещения. Доступные варианты зависят от предмета.
- Статус продавца, игровые иконки валют с переведёнными названиями при наведении и кнопка письма с просмотром сообщения перед отправкой.
- Избранные поиски с сохранением свойств, диапазонов, лиги и сортировки; записи можно изменять и удалять.
- Шаблоны выбранных свойств и диапазонов для класса предметов с применением к другой вещи и удалением шаблонов.
- Исключение аккаунтов продавцов из результатов и расчёта цены. Список с удалением из исключений доступен под карточкой и в настройках прайс-чека.
- Торговые уведомления, быстрые ответы и подсветка предметов в тайнике.
- Отдельные вкладки для входящих и исходящих торговых запросов и истории. Из исходящего запроса можно проверить игрока, перейти в его убежище, запросить обмен или пригласить в группу.
- Готовые и редактируемые шаблоны ответов на русском и английском. Для ответа продавцу учитывается язык его объявления.
- Помощник крафта со считыванием предмета через 3 секунды, разбором аффиксов и подсказками действий. Редактор локальных фильтров с категориями валюты, материалов, экипировки, камней, карт и реликвий; поиском на русском и английском, предпросмотром правил, выбором и прослушиванием сигналов, загрузкой своих звуков и резервными копиями.
- Правила фильтра для групп экипировки с исключениями и готовыми шаблонами, например скрытие белых вещей с сохранением колец, поясов и амулетов.
- Правила фильтра по считанному предмету: показать или скрыть базовый тип либо всю группу, выбрать одну или несколько редкостей и диапазон уровня предмета. Сохранённые правила можно редактировать. При сохранении по умолчанию предлагается папка фильтров в «Документах»; можно выбрать другую. Поддерживаются все игровые базовые типы встроенного каталога; для неоднозначных названий есть выбор.
- Выбор звука торговых уведомлений с прослушиванием и проверкой громкости.
- Быстрое меню модулей (**Shift+F10**) с русскими/английскими названиями и сочетаниями клавиш, история последних 30 вещей и передача описаний между прайс-чеком, сравнением, крафтом и проверкой фильтра.
- План улучшения экипировки с целями и бюджетом, до 10 раскладок окон с привязкой к сетке и закреплением, отдельная история подтверждённых продаж.
- Единое считывание предметов с отсчётом и отменой; собственное окончание имени фильтра после `ExileCompass`.
- Служебные окна и диалоги оформлены в едином стиле. В фильтре добычи можно выбирать несколько исключений, включая отдельные виды внутри групп.
- Торговля объединяет запросы, прайс-чек, поиск, сравнение и тайник. Ритуал находится в «Кампания и фарм → Эндгейм»; крафт, инстилляция и фильтр — в «Экипировка и добыча».
- Скрытие предметов по образцу: считайте вещь и добавьте исключение по точному базовому типу и редкости. Основа фильтра сохраняется; исключения можно удалить или отменить. Есть объяснение сработавшего правила.
- Инстилляция амулетов: поиск пассивных умений, рецепты и подсчёт недостающих эмоций.
- Помощник Ритуала: список считанных наград, ориентировочные цены, стоимость в дани и отметки покупок.
- Сравнение до пяти вещей одного типа из инвентаря со считыванием через три секунды.
- Общая группа «Готовые фильтры»: NeverSink (7 уровней строгости) и Path of Filter (рыночная подсветка валюты и уникальных предметов). Загрузка без регистрации, дата версии и предпросмотр перед выбором основы. Path of Filter оставляет остальные категории видимыми. Свои правила сохраняются и восстанавливаются при повторной загрузке файла. Правила основы доступны для поиска и изменения оформления.
- Русский и английский интерфейс, прозрачность фона окон и единая настройка сочетаний модулей в «Общие → Горячие клавиши». Верхние вкладки настроек всегда остаются видимыми при прокрутке.
- Выбор лиги с переведёнными названиями и автоматическое определение по журналу игры, когда лига в нём указана.
- Размещение прайс-чека в центре игрового окна или у курсора; закрытие крестиком или щелчком по игре.
- Системный трей с настройками, выходом и тихим автозапуском вместе с игрой. В начале игровой сессии оверлей подтверждает запуск и проверяет обновления.
- Уведомления о новых версиях на GitHub.
- Вкладка «Что нового» с историей по версиям открывается при первом запуске после обновления.
- Путеводитель по актам 1–6 с сюжетными и побочными целями, боссами и наградами. Включается в сворачиваемом блоке «Путеводитель по кампании» на вкладке «Кампания и фарм».
- Карта постоянных наград с подсказками, где их получить, и фильтром по актам.
- Поиск предметов в оверлее по Shift + R. Сочетание можно изменить в настройках. Можно искать по категории без выбора конкретной базы, задать фильтры вручную или загрузить поиск по ссылке с торговой площадки. Результаты появляются под фильтрами в том же окне. Размер окна можно менять за правый нижний угол.
- Автоматический дневник визитов с временем в локации и событиями из журнала игры.
- На вкладке «Кампания и фарм» задайте список опасных свойств путевых камней. Прайс-чек покажет совпадения над свойствами камня.
- В прайс-чеке нажмите «Осквернено», чтобы искать только осквернённые предметы.
- Маршрут Сехем можно открыть отдельной карточкой в игре, перемещать и закреплять. Доступны наборы реликвий с суммой бонусов и сравнением.
- Помощник испытания Хаоса распознаёт варианты осложнений, подсвечивает заданные опасные свойства и ведёт список выбранных осложнений.
- Планировщик испытания Сехем автоматически считывает комнаты и золотые переходы внутри выбранной области карты; ручная калибровка остаётся запасным способом. Схему можно проверить, поправить и построить маршрут по риску и награде.

- Маршрут кампании показывает следующую сюжетную локацию и награды без подтверждения в посещённых областях.
- В группе «Эндгейм» можно сохранить и найти реликвии Сехем по их свойствам. Карточка Атласа по Shift + F9 показывает босса, схему и среднее время визита для 128 карт Атласа PoE 2 1.0.

Настройки открываются по **Shift+Space**, проверка предмета — **Shift+E**. Сочетания можно изменить в параметрах.

Пояснения к выбору свойств и режиму поиска доступны на кнопках **i**. Общие настройки, прайс-чек, кампания и инструменты разделены на верхние вкладки; настройки вкладок тайника и разделы с несколькими группами изначально свёрнуты. Одиночные группы доступны сразу.

Настройки, журналы, избранное и шаблоны хранятся в подпапке `ExileCompass` внутри папки игры. При первом запуске 0.1.4 данные из прежней папки `MarketRitual` переносятся автоматически без перезаписи существующих файлов; старая папка остаётся резервной копией. Если папка игры недоступна, приложение использует прежнее хранилище Windows.

<a id="screenshots"></a>

<a id="screenshots"></a>

## Скриншоты / Screenshots

Текущий интерфейс с демонстрационными предметами, именами и ценами. Нажмите на миниатюру, чтобы открыть полный снимок.

Current interface with sample items, names and prices. Click a thumbnail to open the full image.

**Новое в 0.1.6 / New in 0.1.6**

<table>
<tr>
<td align="center" width="50%"><a href="assets/readme/gallery-sekhema-016.png"><img src="assets/readme/gallery-sekhema-016.png" width="360" height="270" alt="Сехем 0.1.6: расположение комнат со снимка и игровые описания"></a><br><b>Планировщик Сехем</b><br>Расположение комнат как на снимке, игровые награды и действия со значками.<br><b>Sekhema planner</b><br>Captured room positions, game reward descriptions and icon actions.</td>
<td align="center" width="50%"><a href="assets/readme/gallery-effects-016.png"><img src="assets/readme/gallery-effects-016.png" width="360" height="270" alt="Каталог проклятий, благословений, наград и обетов Сехем с поиском"></a><br><b>Награды и эффекты</b><br>Поиск по названию и описанию; несколько наград, проклятий и благословений для комнаты.<br><b>Rewards and effects</b><br>Search names and descriptions; select multiple rewards, Afflictions and Boons.</td>
</tr>
</table>

**Прайс-чек, сравнение и торговля / Price check, comparison and trading**

<table>

<tr>
<td align="center" width="50%"><a href="assets/readme/gallery-filter-014.png"><img src="assets/readme/gallery-filter-014.png" width="360" height="270" alt="Новый редактор фильтра: правила по образцу, группы, несколько редкостей, уровни и редактирование"></a><br><b>Правила фильтра по образцу</b><br>Показ или скрытие группы предметов, выбор нескольких редкостей и уровней, редактирование правил.<br><b>Sample-based filter rules</b><br>Show or hide item groups, select multiple rarities and item levels, and edit saved rules.</td>
<td align="center" width="50%"><a href="assets/readme/gallery-quick-014.png"><img src="assets/readme/gallery-quick-014.png" width="360" height="270" alt="Быстрое меню Exile Compass с поиском модулей и сочетаниями клавиш"></a><br><b>Быстрое меню · Shift+F10</b><br>Все инструменты в одном окне: поиск по названию и подсказки горячих клавиш.<br><b>Quick menu · Shift+F10</b><br>Find any module by name and see its assigned shortcut.</td>
</tr>
<tr>
<td align="center"><a href="assets/readme/gallery-history-014.png"><img src="assets/readme/gallery-history-014.png" width="360" height="270" alt="История считанных предметов с передачей в прайс-чек, сравнение, крафт и фильтр"></a><br><b>История предметов</b><br>Последние 30 вещей с поиском и передачей в другие инструменты без повторного считывания.<br><b>Item history</b><br>Search the last 30 captured items and reuse them in other tools without another capture.</td>
<td align="center"><a href="assets/readme/gallery-gear-014.png"><img src="assets/readme/gallery-gear-014.png" width="360" height="270" alt="План экипировки: текущие характеристики, цели, недостающие значения и бюджет"></a><br><b>План улучшения экипировки</b><br>Сохранение вещей по слотам, цели характеристик и поиск замены с учётом бюджета.<br><b>Equipment upgrade plan</b><br>Save equipped items, set stat goals and search for replacements within your budget.</td>
</tr>

<tr>
<td align="center" width="50%"><a href="assets/readme/gallery-price.png"><img src="assets/readme/gallery-price.png" width="360" height="270" alt="Актуальный прайс-чек: цветные группы свойств, избранное, шаблоны, исключения и действия у объявлений"></a><br><b>Проверка цены</b><br>Выбор свойств, УВС, сортировка, избранное, шаблоны и исключения продавцов.<br><b>Price check</b><br>Select properties and DPS filters; access favourites, templates and exclusions.</td>
<td align="center" width="50%"><a href="assets/readme/gallery-comparison.png"><img src="assets/readme/gallery-comparison.png" width="360" height="270" alt="Сравнение своего предмета с объявлением и разница характеристик"></a><br><b>Сравнение предметов</b><br>Характеристики рядом и разница значений. Окно можно перемещать.<br><b>Item comparison</b><br>Compare properties and differences side by side in a movable window.</td>
</tr>
<tr>
<td align="center"><a href="assets/readme/gallery-trade-016.png"><img src="assets/readme/gallery-trade-016.png" width="360" height="270" alt="Торговый запрос с быстрыми действиями и выбором языка ответа"></a><br><b>Торговые запросы</b><br>Очередь покупателей, быстрые ответы, язык сообщения и подсветка в тайнике.<br><b>Trade requests</b><br>Buyer queue, quick replies, reply language and stash highlighting.</td>
<td align="center"><a href="assets/readme/gallery-settings.png"><img src="assets/readme/gallery-settings.png" width="360" height="270" alt="Параметры приложения: вертикальные вкладки, язык, сочетание клавиш и запуск с игрой"></a><br><b>Параметры</b><br>Язык, запись сочетаний клавиш, прайс-чек, тайник и запуск вместе с игрой.<br><b>Settings</b><br>Language, shortcut recording, price checks, stash and game startup.</td>
</tr>
<tr>
<td align="center"><a href="assets/readme/gallery-market.png"><img src="assets/readme/gallery-market.png" width="360" height="270" alt="Поиск предметов Path of Exile 2 в оверлее MarketRitual с категориями, фильтрами и объявлениями"></a><br><b>Поиск предметов PoE 2</b><br>Категории, фильтры, импорт ссылок и объявления в одном окне.<br><b>PoE 2 item search</b><br>Categories, filters, trade link import and listings in one window.</td>
<td align="center"><a href="assets/readme/gallery-changelog.png"><img src="assets/readme/gallery-changelog.png" width="360" height="270" alt="Вкладка Что нового в MarketRitual с историей изменений по версиям"></a><br><b>Что нового</b><br>История изменений по версиям с автоматическим открытием после обновления.<br><b>What’s New</b><br>Version history opens automatically after an update.</td>
</tr>
</table>

**Сохранённые поиски и исключения / Saved searches and seller exclusions**

<table>
<tr>
<td align="center" width="50%"><a href="assets/readme/gallery-favorites.png"><img src="assets/readme/gallery-favorites.png" width="360" height="270" alt="Избранные поиски с раскрытыми свойствами и диапазонами"></a><br><b>Избранное</b><br>Сохранённые поиски со свойствами, диапазонами, лигой и сортировкой.<br><b>Favourite searches</b><br>Saved properties, ranges, league and sorting.</td>
<td align="center" width="50%"><a href="assets/readme/gallery-favorite-edit.png"><img src="assets/readme/gallery-favorite-edit.png" width="360" height="270" alt="Редактирование названия, лиги и сортировки избранного поиска"></a><br><b>Настройка избранного</b><br>Изменение названия, лиги и порядка сортировки; удаление ненужных поисков.<br><b>Edit favourites</b><br>Change the name, league and sorting, or delete a search.</td>
</tr>
<tr>
<td align="center"><a href="assets/readme/gallery-templates.png"><img src="assets/readme/gallery-templates.png" width="360" height="270" alt="Шаблоны свойств с диапазонами для разных классов предметов"></a><br><b>Шаблоны поиска</b><br>Применение сохранённых свойств и диапазонов к другой вещи того же класса.<br><b>Search templates</b><br>Apply saved properties and ranges to another item of the same class.</td>
<td align="center"><a href="assets/readme/gallery-excluded.png"><img src="assets/readme/gallery-excluded.png" width="360" height="270" alt="Список исключённых продавцов с кнопками удаления из исключений"></a><br><b>Исключённые продавцы</b><br>Управление списком под карточкой и в настройках. Удалите аккаунт, чтобы вернуть его объявления.<br><b>Excluded sellers</b><br>Manage the list below the item card or in settings; remove an account to restore its listings.</td>
</tr>
</table>

**Атлас и испытания / Atlas and trials**

<table><tr>
<td width="33%" align="center"><a href="assets/readme/gallery-atlas.png"><img src="assets/readme/gallery-atlas.png" width="300" height="225" alt="Карточка Атласа / Atlas map card"></a><br>Атлас — босс, планировка и время визита.<br>Atlas — boss, layout and visit time.</td>
<td width="33%" align="center"><a href="assets/readme/gallery-sekhema-016.png"><img src="assets/readme/gallery-sekhema-016.png" width="300" height="225" alt="Маршрут Сехем / Sekhemas route"></a><br>Схема маршрута Сехем.<br>Sekhemas route planner.</td>
<td width="33%" align="center"><a href="assets/readme/gallery-chaos.png"><img src="assets/readme/gallery-chaos.png" width="300" height="225" alt="Помощник Хаоса / Chaos helper"></a><br>Осложнения испытания Хаоса.<br>Trial of Chaos tribulations.</td>
</tr></table>

**Редактор фильтра и сравнение / Filter editor and comparison**

<table>
<tr>
<td align="center" width="50%"><a href="assets/readme/gallery-filter-rules-015.png"><img src="assets/readme/gallery-filter-rules-015.png" width="360" height="270" alt="Редактор правил фильтра Exile Compass"></a><br><b>Правила фильтра / Filter rules</b><br>Поиск, правила по предмету и ручная настройка.<br>Search, item-based rules and manual editing.</td>
<td align="center" width="50%"><a href="assets/readme/gallery-filter-review-015.png"><img src="assets/readme/gallery-filter-review-015.png" width="360" height="270" alt="Предпросмотр фильтра перед сохранением"></a><br><b>Проверка фильтра / Filter preview</b><br>Предпросмотр оформления перед сохранением.<br>Review loot appearance before saving.</td>
</tr>
<tr>
<td align="center"><a href="assets/readme/gallery-comparison-015.png"><img src="assets/readme/gallery-comparison-015.png" width="360" height="270" alt="Сравнение предметов в растягиваемом окне"></a><br><b>Сравнение / Comparison</b><br>Растягивайте за нижний правый угол; размер сохраняется.<br>Resize using the bottom-right corner; dimensions are saved.</td>
<td align="center"><a href="assets/readme/gallery-filter-files-015.png"><img src="assets/readme/gallery-filter-files-015.png" width="360" height="270" alt="Недавно редактированные и готовые фильтры"></a><br><b>Быстрое открытие / Quick reopening</b><br>Недавние фильтры с датой изменения и готовые основы.<br>Recently edited filters with dates and ready-made bases.</td>
</tr>
</table>

## Скачать и запустить

[Скачать Exile Compass для Windows x64 или x86](https://github.com/Nicolayka/Exile-Compass/releases/latest).

Если Microsoft Edge WebView2 Runtime отсутствует, [скачайте его с официального сайта Microsoft](https://developer.microsoft.com/microsoft-edge/webview2/). Выберите **Evergreen Bootstrapper** или установщик для своей системы.

Для запуска из исходников:

```sh
npm install
npm start
```

[Скачать релиз](https://github.com/Nicolayka/Exile-Compass/releases) · [Discord](https://discord.gg/9kdv7sntmn)

Разработчик: Nicolayka. [Лицензия MIT](LICENSE).
Игровые изображения и материалы принадлежат Grinding Gear Games.

## English

Trade requests support per-item prices, tab-wide negotiable prices and tab-wide buyout prices. Requests without an amount display “Price not specified” and retain stash coordinates.

Select two corners of the Sekhema map, adjust its frame with the mouse or numeric fields, and confirm to capture only that area on subsequent scans. Gold, purple and gray room frames and golden connections are detected automatically; results and the transfer button appear above the map; save settings to retain the selected area. Room detection uses local contrast normalization and texture suppression without changing the original capture.

Sekhema settings can automatically open the planner when the map first appears. Log reading is required; the map title is checked locally on screen. The card opens once per visit without taking focus.

The Sekhema card groups rooms into compact blocks with labelled icon actions. Its map preserves captured room positions, including staggered rows and gaps. Sekhema includes a searchable catalog of Afflictions, Boons, Pledges and rewards with Russian and English game descriptions. Effects are selected manually; room-tooltip text is not scanned yet. Before transferring the map, add, move or delete connections with room-center snapping and undo.

Sekhema floor capture temporarily hides settings and shows a three-second countdown, then restores settings after capture. Large screenshot responses and service disconnections are handled more reliably.

Incoming and outgoing trade requests automatically show the trade window when Do Not Disturb is off. DND disables automatic popups and sounds.

Identical outgoing trade requests refresh the existing card timestamp instead of creating duplicate cards.

Trade requests support Russian, English, German, French, Spanish, Portuguese, Korean, Japanese, Thai and Traditional/Simplified Chinese. Built-in replies follow the message language independently of the app language.

The trade queue reads the game log; some Korean-client messages may be absent from it. Check in-game chat as well. Nickname characters alone are not a restriction.

About shows a rounded overlay installation estimate based on EXE downloads across all GitHub releases.

Third-party sources and licenses are grouped below updates in a collapsed About section.

The running app version appears in the window title and beside the name in settings. Update notifications match settings in the app and the startup toast in game.

Exile Compass (formerly MarketRitual) is a free Path of Exile 2 overlay for Windows x64 and x86. It includes in-game trading tools, a campaign guide and endgame tools.

- Sekhema, Chaos, Ritual and Expedition have separate subtabs under Campaign and farming → Endgame, with their contents expanded.
- Weapon types stay separate: one- and two-handed maces, swords, axes, crossbows, traps and other classes are not broadened to all weapons.
- Quickly reopen recently edited filters with modification dates and restored rules, without browsing for the file again.
- The filter editor has three tabs: Filter, Rules, and Review and save. Includes rule search, an item-based or manual editing panel, condition summaries and a preview before export.
- Loot minimap icons: shape, colour, size, preview and disabling, including sample rules and imported base-filter rules.
- Separate unidentified item tier selection (1–5), automatically read from the item text and preserved in exported filters.
- Sample filter rules support item type or base name, Show/Hide, rarities and item level ranges.
- If the game misses an item copy, the overlay retries once while the hovered target remains unchanged.
- Utility windows fit their initial content when opened and can be resized with the mouse.
- Utility window headers stay visible while scrolling, keeping the title, drag handle, pin and close controls accessible.
- Gear planner: capture or paste into the selected slot with confirmation, automatically list item bonuses, add catalog bonuses manually, and save targets.
- Stash and vendor query builder: AND/OR clauses, exclusions, integer ranges, item testing and saved queries in the game language.
- Price context: loaded-page distribution and quartiles, separate currency statistics and optional outlier trimming. Asking prices are not completed sales.
- Base-filter updates with tracked edit migration, conflict choices and undo. Legacy or manually changed text requires explicit confirmation before replacing the base.
- Configurable dangerous combinations for waystones and accumulated Chaos tribulations.
- Sekhema relic placement using two weighted bonuses, dimensions and available cells; save the layout with a set. Bounded search does not guarantee an optimum.
- Expedition helper: manual target ordering, pasted or captured modifier text, chosen damage types and cumulative warnings. Does not scan the entire map.
- Check item prices and search by selected properties: click a property and set its minimum and maximum values.
- Item cards styled by rarity, with separate implicit, prefix and suffix groups, colours and tiers.
- Calculated total, physical and elemental weapon DPS. DPS is hidden when the required data is unavailable.
- Equipment socket counts and a support socket count filter when searching for skill gems.
- Unmet level and attribute requirements highlighted in red; character values can be entered in settings.
- Compare up to five items from price checks and search. Select **Equipped item** in item search and hover over the item within three seconds. The captured item is the comparison baseline until the search window closes. The table opens in a separate movable window and lets you message sellers.
- Paginated listings sorted by price, rarity, item level, DPS or listing date, depending on the item.
- Seller online status, in-game currency icons with translated tooltips, and a message preview before contacting a seller.
- Favourite searches with saved properties, ranges, league and sorting; entries can be edited or deleted.
- Search templates that apply saved properties and ranges to another item of the same class.
- Exclude seller accounts from results and price statistics. Manage exclusions below the item card or in price-check settings.
- Trade notifications, quick replies and stash item highlighting.
- Separate tabs for incoming requests, outgoing requests and history. Sent requests can be used to locate a player, visit their hideout, request a trade or invite them to a party.
- Default and editable quick replies in Russian and English. Replies to sellers use the listing language when available.
- Crafting helper with a three-second item capture, affix inspection and action hints. Local loot filter editor with currency, materials, equipment, gems, maps and relic categories; Russian and English search, rule previews, sound selection and playback, custom audio uploads and backups.
- Sample-based filter rules: show or hide a base type or its entire group, with one or multiple rarities and item level bounds. Saved rules can be edited. Saving starts in the game’s Documents filter folder, with the option to choose another folder. All player-visible base types in the bundled catalog are supported; ambiguous names offer an explicit choice.
- Choose and preview trade notification sounds and test their volume.
- Quick module menu (**Shift+F10**) with Russian/English module names and keyboard shortcuts, the last 30 captured items, and direct transfers between price check, comparison, crafting and filter inspection.
- Equipment upgrade goals and budget, up to 10 window layouts (**Shift+F11**) with grid snapping and pinning, and a separate confirmed sales ledger.
- Consistent item capture with countdown and cancellation; custom filter filename suffixes after `ExileCompass`.
- Consistent service windows and dialogs. Loot filters support multiple exceptions, including individual types within groups.
- Trading groups requests, price checks, item search, comparison and stash settings. Ritual is under Campaign and farming → Endgame; crafting, instilling and filters are under Equipment and loot.
- Hide items from a sample: capture an item and exclude its exact base type and rarity. The filter base is preserved; exclusions can be removed or undone. Matching rules can also be inspected.
- Amulet instilling: search passives, view recipes and calculate missing emotions.
- Ritual helper: captured rewards, market estimates, tribute costs and purchase planning.
- Compare up to five inventory items of the same type with a three-second capture countdown.
- Equipment group filter rules with exceptions and ready-made templates, including hiding normal gear while keeping rings, belts and amulets visible.
- Ready-made filters: NeverSink (7 strictness levels) and Path of Filter (market-based currency and unique highlights). No-registration downloads, version dates and a preview before applying a base. Path of Filter leaves other categories visible. Your rules are preserved and restored when reopening the file. Base filter rules can be searched and their appearance edited.
- Russian and English interface, window background opacity and a central module shortcut editor in General → Hotkeys. Settings subtabs stay visible while scrolling.
- Translated league names and automatic league detection when available in the game log.
- Price-check placement at the centre of the game window or near the cursor; close it with the × button or a click inside the game.
- System tray menu for settings and exit, with silent startup alongside the game. The overlay confirms it is running and checks for updates at the start of a game session.
- Notifications about new GitHub releases.
- What’s New opens once after an update and lists changes by version.
- An optional campaign guide for Acts 1–6 with story objectives, side objectives, bosses and rewards. Enable it in the collapsible Campaign Guide section under Campaign and Farming.
- A permanent rewards checklist with locations, instructions and an act filter.
- Press Shift + R to open item search in the overlay. You can change the shortcut in Settings. Search by category without selecting a base type, set filters manually, or load a search from a trade site link. Listings appear below the filters in the same window. Drag the bottom-right corner to resize it.
- An automatic visit journal with time in each area and events from the game log.
- Set dangerous waystone modifiers under Campaign and Farming. Price Check highlights matches above the waystone’s stats.
- Select Corrupted in Price Check to search for corrupted items only.
- Automatically scan rooms and golden connections within the selected Trial of the Sekhemas map area; manual calibration remains available. Review and edit the detected rooms and connections, then plan a route based on risk and rewards.

- The campaign guide shows the next story area and unconfirmed rewards in visited areas.
- In Endgame, save Sekhemas relics and search their modifiers. Press Shift + F9 to see a supported Atlas map’s boss, schematic and average visit time.

Open settings with **Shift+Space** and check an item with **Shift+E**. Both shortcuts can be changed in settings. The **i** buttons explain property selection and search modes. General settings, price checks, campaign features and tools have fixed subtabs; stash tab profiles and sections with multiple groups start collapsed. Single groups are available immediately.

Settings, logs, favourites and templates are stored in the `ExileCompass` folder inside the game installation. Version 0.1.4 automatically migrates data from the old `MarketRitual` folder without overwriting existing files; the old folder remains as a backup. If the game folder is unavailable, the app uses the previous Windows storage location.

[View screenshots](#screenshots) · [Download for Windows x64 or x86](https://github.com/Nicolayka/Exile-Compass/releases/latest) · [Discord](https://discord.gg/9kdv7sntmn)

If Microsoft Edge WebView2 Runtime is missing, [download it from Microsoft](https://developer.microsoft.com/microsoft-edge/webview2/). Choose the **Evergreen Bootstrapper** or the installer matching your system.

To run from source:

```sh
npm install
npm start
```

Developer: Nicolayka. [MIT licence](LICENSE). Game images and materials belong to Grinding Gear Games.


### Сторонние компоненты / Third-party components

Готовые основы фильтров: [NeverSink-Filter-for-PoE2](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2), автор NeverSink, лицензия MIT. Исходные уведомления сохраняются при изменении и экспорте. [Полный текст лицензии](assets/licenses/NeverSink-Filter-for-PoE2-LICENSE.txt).

Filter presets: [NeverSink-Filter-for-PoE2](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2) by NeverSink, licensed under MIT. Original notices are preserved when editing and exporting. [Full license](assets/licenses/NeverSink-Filter-for-PoE2-LICENSE.txt).

Дополнительная основа: [Path of Filter](https://github.com/KenSnyderCode/Path-of-Filter), PoE2 Community Loot Filter Contributors, MIT. [Текст лицензии](assets/licenses/Path-of-Filter-LICENSE.txt). Экспорт содержит лицензию Exile Compass со ссылкой на этот репозиторий; лицензии сторонних основ сохраняются отдельно.

Additional base: [Path of Filter](https://github.com/KenSnyderCode/Path-of-Filter), PoE2 Community Loot Filter Contributors, MIT. [License text](assets/licenses/Path-of-Filter-LICENSE.txt). Exports include the Exile Compass license and repository link, preserving third-party base licenses separately.
