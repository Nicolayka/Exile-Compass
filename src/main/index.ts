import type { PriceSearchResult } from '../core/features/price-check/rarity-search';
import { randomUUID } from 'node:crypto';
import { FavoriteStore } from './favorite-store';
import { SearchToolsStore } from './search-tools-store';
import { accountKey, type SearchToolsAction } from '../core/features/price-check/search-tools';
import { savedSearchSummary, restoreSavedSearch, validFavoritePatch, type FavoritePatch, type FavoriteResult } from '../core/features/price-check/favorites';
import { GitHubReleaseChecker, RELEASES_PAGE } from '../core/features/updates/github-releases';
import type { PriceSort, PriceOrder } from '../core/features/market-api/query';
import { validCharacterStats } from '../core/features/price-check/requirements';
import { createAppTray } from './app-tray';
import { autostartExecutable, setGameAutostart } from './game-autostart';
import { bundledLeagues, leagueFromLog, type League } from '../core/features/market-api/leagues';
import { priceWhisperSender } from './price-whisper';
import { validTradeWhisper } from '../core/features/price-check/whisper';
import { normalizeAccelerator } from '../core/platform/hotkeys';
import { sourceItemView } from '../core/features/price-check/source-item-view';
import { createGameWindowReader } from './native-game-window';
import { StatCatalogCache } from '../core/features/market-api/stat-catalog-cache';
import { matchItemStats, validateSelectedStats, type ItemStatRow, type SelectedStat } from '../core/features/market-api/stat-catalog';
import type { StashFrameDraft, StashFrameView } from '../shared/ipc';
import type { StashAnchor } from '../core/features/stash/highlight';
import { BaseCatalogCache } from '../core/features/market-api/base-catalog-cache';
import { parseItemString } from '../core/features/price-check/item-parser';
import { StashNavigator } from '../core/features/stash/navigation';
import { stashNative } from './stash-navigation';
import { parseKeyPair } from '../core/platform/hotkeys/key-pair';
import { PriceShortcut } from './price-shortcut';
import { captureHoveredItem, type CaptureError } from '../core/features/price-check/capture';
import { itemCapturePort } from './item-capture';
import { OfferBook } from '../core/features/offers/book';
import { OfferController } from '../core/features/offers/controller';
import type { OfferAction } from '../core/features/offers/actions';
import { copiedComparison } from '../core/features/price-check/comparison-snapshots';
import { validReplyLanguage, type ReplyLanguageMode } from '../core/features/offers/reply-language';
import { validTabProfile } from '../core/features/stash/offer-highlight';
import { parseClientLine } from '../core/platform/client-log/line';
import { parseTradeRequest } from '../core/platform/client-log/trade-line';
import { TradeLogMonitor } from './trade-log';
import { currentGameWindow, trackGameWindow } from './game-window';
import { resolveGameWindow, validRect } from '../core/platform/window/game-window';
import { app, BrowserWindow, clipboard, dialog, ipcMain, screen, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { prepareReply, type QuickReplyTemplate } from '../core/features/offers/quick-replies';
import { TradeClient } from '../core/features/market-api/client';
import { runPriceCheck, type PriceCheckOutcome } from '../core/features/price-check/price-check';
import { formatPrice } from '../core/features/price-check/price-stats';
import type { Lang, Rect } from '../shared/types';
import {
  IpcChannel,
  type DemoCard,
  type TradeState,
  type GameSnapshot,
  type PriceCheckView,
  type SettingsPatch,
  type SettingsView,
} from '../shared/ipc';
import { HotkeyRegistry } from './hotkeys';
import { createOverlay, type Overlay } from './overlay-window';
import { openSettingsWindow, hideSettingsForStashFrame, isSettingsSender, hideSettingsWindow } from './settings-window';
import { buildSnapshot } from './snapshot';
import { Diagnostics, SettingsStore } from './stores';

const releaseChecker = new GitHubReleaseChecker(app.getVersion(), (url, init) => fetch(url, init));
let updateStartup: ReturnType<typeof setTimeout> | null = null;
let updateTimer: ReturnType<typeof setInterval> | null = null;
async function checkAppUpdates(manual = false) {
  const state = await releaseChecker.check(manual);
  for (const window of BrowserWindow.getAllWindows()) if (!window.isDestroyed()) window.webContents.send(IpcChannel.updatesChanged, state);
  return state;
}
let stashNavigator: StashNavigator | null = null;
let stashNavigationBusy = false;
const navigator = () => stashNavigator ??= new StashNavigator(stashNative().port);
const settingsStore = new SettingsStore();
const favoriteStore = new FavoriteStore(path.join(app.getPath('userData'), 'saved-searches.json'));
const searchToolsStore = new SearchToolsStore(path.join(app.getPath('userData'), 'search-tools.json'));
function broadcastFavorites(): void {
  const entries = favoriteStore.list().map(savedSearchSummary);
  for (const window of BrowserWindow.getAllWindows()) if (!window.isDestroyed()) window.webContents.send(IpcChannel.favoritesChanged, entries);
}
const baseCatalogs = new BaseCatalogCache({
  now: Date.now,
  read: locale => JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'catalogs', `item-bases.${locale}.json`), 'utf8')),
  write: catalog => {
    const directory = path.join(app.getPath('userData'), 'catalogs');
    fs.mkdirSync(directory, { recursive: true });
    const file = path.join(directory, `item-bases.${catalog.locale}.json`);
    fs.writeFileSync(file + '.tmp', JSON.stringify(catalog), 'utf8'); fs.renameSync(file + '.tmp', file);
  },
  fetch: locale => getTradeClient(settingsStore.load().league, locale).itemBases(),
});
const statCatalogs = new StatCatalogCache({
  now: Date.now,
  read: locale => JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'catalogs', `item-stats.${locale}.json`), 'utf8')),
  write: catalog => {
    const directory = path.join(app.getPath('userData'), 'catalogs'); fs.mkdirSync(directory, { recursive: true });
    const file = path.join(directory, `item-stats.${catalog.locale}.json`);
    fs.writeFileSync(file + '.tmp', JSON.stringify(catalog), 'utf8'); fs.renameSync(file + '.tmp', file);
  },
  fetch: locale => getTradeClient(settingsStore.load().league, locale).itemStats(),
});
let detectedLeague: string | null = null;
const leagueCatalog = new Map<Lang, { entries: League[]; at: number }>();
function observeLeague(raw: string): void {
  if (raw.includes('***** LOG FILE OPENING *****')) detectedLeague = null;
  const line = parseClientLine(raw); if (!line || line.level !== 'INFO') return;
  if (/^(Connecting to login server|Login successful|Abnormal disconnect|Disconnected from server)/.test(line.message)) detectedLeague = null;
  const entries = [...(leagueCatalog.get('ru')?.entries ?? bundledLeagues('ru')), ...(leagueCatalog.get('en')?.entries ?? bundledLeagues('en'))];
  const league = leagueFromLog(line.message, entries); if (league) detectedLeague = league;
}
let priceSearchId = 0;
let priceSearch: { id: string; text: string; cursor: { x: number; y: number }; rows: ItemStatRow[]; filters: SelectedStat[]; busy: boolean; version: number; panel: Rect | null; page?: number; sort?: PriceSort; order?: PriceOrder; queryKey?: string; resultQuery?: PriceSearchResult; whispers?: Map<string, string>; sent?: Set<string>; baseType?: string; league?: string; status?: 'any' | 'online' | 'onlineleague'; actualLeague?: string; actualStatus?: 'any' | 'online' | 'onlineleague'; actualBaseType?: string; favoriteName?: string } | null = null;
const diag = new Diagnostics();
const hotkeys = new HotkeyRegistry();
let overlayInteractive = false;
let priceInputFocused = false;
function pointerInsidePrice(): boolean {
  const panel = priceSearch?.panel; const origin = overlay?.window.getContentBounds();
  if (!panel || !origin) return false;
  const point = screen.getCursorScreenPoint();
  return point.x >= origin.x + panel.x && point.x < origin.x + panel.x + panel.width && point.y >= origin.y + panel.y && point.y < origin.y + panel.y + panel.height;
}
const priceShortcut = new PriceShortcut(() => {
  void priceCheckHovered();
}, () => currentGameWindow(settingsStore.load()).foreground, () => {
  if (overlayInteractive || pointerInsidePrice() || !overlay?.isVisible()) return;
  const game = currentGameWindow(settingsStore.load());
  const point = screen.getCursorScreenPoint();
  const bounds = game.detected;
  if (bounds && point.x >= bounds.x && point.y >= bounds.y && point.x < bounds.x + bounds.width && point.y < bounds.y + bounds.height) { priceSearch = null; overlay.send(IpcChannel.priceCheckClear, null); }
});
const offers = new OfferBook();
const tradeLog = new TradeLogMonitor();
const offerController = new OfferController(offers, {
  writeClipboard: text => clipboard.writeText(text),
  templates: () => settingsStore.load().quickReplies, now: () => Date.now(),
});
let tradeTimer: NodeJS.Timeout | null = null;
let tradeRevision = 0;

let stashFrame: StashFrameView | null = null;
let stashFrameId = 0;
let frameEditor: { size: { width: number; height: number }; resolve: (anchor: StashAnchor | null) => void; restore: () => void; resume: () => void } | null = null;
function validFrameDraft(draft: StashFrameDraft): boolean {
  return !!draft && typeof draft.label === 'string' && draft.label.length <= 200 && validTabProfile({ name: 'frame', kind: draft.kind, anchor: draft.anchor });
}
function endStashFrame(anchor: StashAnchor | null = null): void {
  const editing = frameEditor; frameEditor = null; stashFrame = null;
  overlay?.send(IpcChannel.stashFrameChanged, null);
  overlayInteractive = false; overlay?.setInteractive(false);
  if (editing) { editing.resume(); editing.restore(); editing.resolve(anchor); }
}
let tray: ReturnType<typeof createAppTray> | null = null;
let overlay: Overlay | null = null;
let configWatcher: fs.FSWatcher | null = null;
let refreshTimer: NodeJS.Timeout | null = null;
let rendererLoadedAt: number | null = null;
let stopWindowTracking: (() => void) | null = null;

const primaryInstance = app.requestSingleInstanceLock();
if (!primaryInstance) {
  app.quit();
}

void app.whenReady().then(() => {
  if (!primaryInstance) return;
  app.setAppUserModelId('io.github.nicolayka.marketritual');
  tray = createAppTray(path.join(app.getAppPath(), 'assets', process.platform === 'win32' ? 'marketritual.ico' : 'marketritual-icon-256.png'), activeLang(), { settings: showSettings, quit: () => app.quit() });

  const settings = settingsStore.load();
  if (settings.launchWithGame && autostartExecutable()) void setGameAutostart(true).catch(() => diag.log('warn', 'startup', 'не удалось восстановить автозапуск с игрой'));
  overlay = createOverlay();
  overlay.window.on('blur', () => {
    const wasEditing = priceInputFocused; const lostContext = priceSearch; priceInputFocused = false;
    if (wasEditing && Date.now() - priceShortcut.lastPointerDownAt < 250) setTimeout(() => {
      try {
        if (priceSearch === lostContext && !pointerInsidePrice() && createGameWindowReader()().foreground) { priceSearch = null; overlay?.setInputFocus(false); overlay?.send(IpcChannel.priceCheckClear, null); }
      } catch { /* A failed window read must not dismiss a new search. */ }
    }, 0);
  });
  overlay.window.webContents.on('render-process-gone', () => endStashFrame());
  overlay.window.webContents.on('did-start-loading', () => { if (frameEditor) endStashFrame(); });
  overlay.window.webContents.once('did-finish-load', () => {
    rendererLoadedAt = Date.now();
    diag.log('info', 'overlay', 'renderer загружен');
    syncGameWindow();
  });
  stopWindowTracking = trackGameWindow(syncGameWindow);
  registerIpc();
  updateStartup = setTimeout(() => { void checkAppUpdates(); }, 10000);
  updateTimer = setInterval(() => { void checkAppUpdates(); }, 4 * 60 * 60_000);
  registerHotkeys(settings);
  watchGameConfig();
  configureTradeLog();
  tradeTimer = setInterval(pollTradeLog, 200);
  overlay.setVisible(true);

  diag.log('info', 'app', `готов; userData=${app.getPath('userData')}`);
  for (const problem of settingsStore.problems) {
    diag.log('warn', 'settings', problem);
  }

  if (process.env.MR_SMOKE === '1') {
    let reported = false;
    const report = (): void => {
      if (reported) return;
      reported = true;

      const snapshot = buildSnapshot(settingsStore.load(), diag);
      console.log(
        `MR_SMOKE renderer=${rendererLoadedAt ? 'загружен' : 'НЕ загружен'} game=${snapshot.gameFound} ` +
          `source=${snapshot.source} config=${Boolean(snapshot.config)} log=${snapshot.clientLogName ?? 'нет'} ` +
          `tabs=${snapshot.tabKinds.total}/${snapshot.tabKinds.verified} ` +
          `anchor=${snapshot.anchor ? 'есть' : 'нет'} window=${JSON.stringify(snapshot.windowState)} ` +
          `hotkeys=${JSON.stringify(hotkeys.bindings)} pricePair=${settings.overlayHotkeys.priceCheck}`,
      );
      if (snapshot.problems.length > 0) {
        console.log(`MR_SMOKE problems: ${snapshot.problems.join(' | ')}`);
      }
      app.quit();
    };

    overlay.window.webContents.once('did-finish-load', () => setTimeout(report, 400));
    setTimeout(report, 8000);
  }

  if (process.env.MR_SMOKE_PRICE === '1') {
    // Проверка всей цепочки на живом сайте: фикстура → буфер → парсер → search → fetch.
    const fixture = path.join(app.getAppPath(), 'fixtures', 'clipboard', '2026-12-12T21-15-03__003-Нательные доспехи.txt');
    void priceCheckText(fs.readFileSync(fixture, 'utf8')).then((view) => {
      const first = view.listings?.[0];
      console.log(
        `MR_PRICE state=${view.state} item=${view.item?.baseType ?? '—'} count=${view.stats?.count ?? 0} ` +
          `median=${view.stats?.median ?? '—'} min=${view.stats?.min ?? '—'} currency=${view.currency ?? '—'} ` +
          `tookMs=${view.tookMs ?? '—'} first=${first?.price ?? '—'} ` +
          `cell=${first?.column ?? '?'}/${first?.row ?? '?'} ` +
          `tooltip=${first ? `${first.tooltip.lines.length} строк, рамка ${first.tooltip.frameType ?? '?'}` : '—'} ` +
          `at=${view.at ? `${view.at.x},${view.at.y}` : 'нет'}`,
      );
      if (view.message) console.log(`MR_PRICE message: ${view.message}`);
      app.quit();
    });
  }
});

app.on('window-all-closed', () => {
  // Ничего не делаем: закрытие окна не должно завершать приложение, оверлей живёт до явного выхода.
});

app.on('before-quit', () => {
  if (updateStartup) clearTimeout(updateStartup);
  if (updateTimer) clearInterval(updateTimer);
  tray?.destroy(); tray = null;
  stopWindowTracking?.();
  if (tradeTimer) clearInterval(tradeTimer);
  priceShortcut.stop();
  hotkeys.unregisterAll();
  configWatcher?.close();
  if (refreshTimer) clearTimeout(refreshTimer);
});

function activeLang(): Lang {
  const settings = settingsStore.load();
  return settings.uiLanguage === 'auto' ? detectUiLanguage() : settings.uiLanguage;
}

function detectUiLanguage(): Lang {
  const locale = app.getLocale().toLowerCase();
  return locale.startsWith('ru') ? 'ru' : 'en';
}

function tradeState(notify = false, newOfferId?: string): TradeState {
  const settings = settingsStore.load();
  return { ...offers.snapshot(), revision: tradeRevision, logStatus: tradeLog.status, doNotDisturb: settings.doNotDisturb,
    sound: { ...settings.sound }, notify: notify && !settings.doNotDisturb, newOfferId };
}

function broadcastOffers(notify = false, newOfferId?: string): void {
  tradeRevision += 1;
  const state = tradeState(notify, newOfferId);
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) window.webContents.send(IpcChannel.offersUpdated, state);
  }
}

function configureTradeLog(): void {
  const settings = settingsStore.load();
  // Path discovery alone is allowed with file reading disabled; no log is opened in that case.
  const snapshot = settings.gameFiles.readLog ? buildSnapshot(settings, diag) : null;
  const files = snapshot?.installDir ? ['Client.txt', 'LatestClient.txt'].map(name => path.join(snapshot.installDir!, 'logs', name)) : [];
  tradeLog.configure(settings.gameFiles.readLog, files);
  detectedLeague = null;
  for (const raw of tradeLog.recentLines()) observeLeague(raw);
  broadcastOffers();
}

function pollTradeLog(): void {
  const previousStatus = tradeLog.status;
  const lines = tradeLog.poll();
  let changed = false;
  let notify = false;
  let newId: string | undefined;
  for (const raw of lines) {
    observeLeague(raw);
    const line = parseClientLine(raw);
    if (!line) continue;
    const event = parseTradeRequest(line.message);
    if (!event) continue;
    const result = offers.ingest(event, raw, Date.now());
    if (!result) continue;
    changed = true;
    if (!result.repeated) { notify = true; newId = result.offer.id; }
  }
  if (changed || previousStatus !== tradeLog.status) broadcastOffers(notify, newId);
}

const trackedSettingsWindows = new WeakSet<BrowserWindow>();
function showSettings(): void {
  if (frameEditor) endStashFrame();
  const window = openSettingsWindow();
  if (window.webContents.isLoading()) {
    window.once('ready-to-show', syncGameWindow);
  }
  if (!trackedSettingsWindows.has(window)) {
    trackedSettingsWindows.add(window);
    window.once('closed', () => { endStashFrame(); syncGameWindow(); });
  }
  syncGameWindow();
}

function syncGameWindow(): void {
  stashNavigator?.observe();
  const state = currentGameWindow(settingsStore.load());
  if (stashFrame && !state.detected) endStashFrame();
  if (frameEditor && (!state.detected || !state.bounds || state.minimized || state.bounds.width !== frameEditor.size.width || state.bounds.height !== frameEditor.size.height)) endStashFrame();
  if (!state.foreground) priceShortcut.reset();
  overlay?.followGameWindow(state.bounds, state.minimized);
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) window.webContents.send(IpcChannel.gameWindowUpdated, state);
  }
}

function pushSnapshot(): void {
  const snapshot = buildSnapshot(settingsStore.load(), diag);
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) window.webContents.send(IpcChannel.snapshotUpdated, snapshot);
  }
}

/** Перечитать Config.ini после того, как игрок сменил разрешение, язык или масштаб тайника (F-73, F-83). */
function watchGameConfig(): void {
  const settings = settingsStore.load();
  if (!settings.gameFiles.readConfig) {
    configWatcher?.close();
    configWatcher = null;
    return;
  }

  const snapshot = buildSnapshot(settings, diag);
  if (!snapshot.configPath || !overlay) return;

  const watched = snapshot.configPath;
  try {
    configWatcher?.close();
    configWatcher = fs.watch(path.dirname(watched), (_event, filename) => {
      if (filename && !path.basename(watched).includes(filename)) return;
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(pushSnapshot, 700);
    });
    diag.log('info', 'watch', `следим за ${watched}`);
  } catch (error) {
    diag.log('warn', 'watch', `наблюдение не запущено: ${String(error)}`);
  }
}

/**
 * Демонстрация модели «показать, но не нажимать»: хоткей готовит ответ и кладёт его в буфер обмена,
 * игрок вставляет сам. Данные карточки синтетические — приём реальных запросов ещё не сделан.
 */
function showDemoCard(): void {
  if (!overlay) return;

  const card: DemoCard = {
    buyer: 'ПримерПокупателя',
    item: 'Божественная сфера',
    price: '12 хаос',
    tab: '12. Currency',
    cell: 'D7',
  };

  const settings = settingsStore.load();
  const lang = activeLang();
  const template: QuickReplyTemplate | undefined = settings.quickReplies.find((item) => item.id === 'sold');

  if (!template) {
    diag.log('warn', 'demo', 'нет шаблона sold — буфер не заполнен');
  } else {
    const prepared = prepareReply(template, lang, { name: card.buyer, price: card.price, item: card.item, time: '5m' });
    clipboard.writeText(prepared.text);
    if (prepared.unresolved.length > 0) {
      diag.log('warn', 'demo', `не подставлены переменные: ${prepared.unresolved.join(', ')}`);
    }
  }

  overlay.send(IpcChannel.demoCard, card);
}

/** Один клиент на лигу: иначе локальная очередь лимита обнулялась бы при каждом запросе. */
const tradeClients = new Map<string, TradeClient>();

function getTradeClient(league: string, lang: Lang): TradeClient {
  const key = `${league}|${lang}`;
  let client = tradeClients.get(key);
  if (!client) {
    client = new TradeClient({ league, lang });
    tradeClients.set(key, client);
  }
  return client;
}

function itemInfo(outcome: Extract<PriceCheckOutcome, { kind: 'ok' | 'no-results' }>) {
  return {
    class: outcome.item.itemClass,
    name: outcome.item.name,
    baseType: outcome.item.baseType,
    rarity: outcome.item.rarity,
    ilvl: outcome.item.ilvl,
    mods: outcome.item.mods.length,
    unresolved: outcome.kind === 'ok' ? outcome.unresolved.length : 0,
  };
}

function toView(outcome: PriceCheckOutcome): PriceCheckView {
  const ranAt = Date.now();

  if (outcome.kind === 'ok') {
    return {
      state: 'ok',
      ranAt,
      tookMs: outcome.tookMs,
      item: itemInfo(outcome),
      summaries: outcome.summaries,
      stats: outcome.stats,
      currency: outcome.currency,
      listings: outcome.listings.map((listing) => ({
        id: listing.id, amount: listing.price?.amount ?? null, currency: listing.price?.currency ?? null, canWhisper: validTradeWhisper(listing.whisper), whisperText: validTradeWhisper(listing.whisper) ? listing.whisper : undefined,
        price: formatPrice(listing.price?.amount ?? null, listing.price?.currency ?? null),
        account: listing.account?.name ?? null, indexed: listing.indexed, ilvl: listing.item.ilvl,
        online: listing.account?.online ?? false,
        tab: listing.tabName,
        column: listing.column,
        row: listing.row,
        tooltip: listing.item.tooltip,
        comparison: listing.item.comparison,
      })),
    };
  }
  if (outcome.kind === 'no-results') {
    return { state: 'no-results', ranAt, item: itemInfo(outcome) };
  }
  if (outcome.kind === 'empty-clipboard') {
    return { state: 'empty', ranAt };
  }
  if (outcome.kind === 'not-an-item') {
    return { state: 'not-item', ranAt };
  }
  if (outcome.kind === 'rate-limited') {
    return { state: 'rate', ranAt, retryAfterMs: outcome.retryAfterMs };
  }
  return { state: 'error', ranAt, message: `${outcome.where}: ${outcome.message}` };
}

/** Price only the immutable text returned by the current capture, never reread an old clipboard. */
async function priceCheckText(text: string, cursor = screen.getCursorScreenPoint(), existing?: NonNullable<typeof priceSearch>, publish = true): Promise<PriceCheckView> {
  const settings = settingsStore.load();
  if (!settings.priceCheck.enabled) return { state: 'disabled', ranAt: Date.now() };
  const parsed = parseItemString(text);
  const locale = parsed.locale;
  const context: NonNullable<typeof priceSearch> = existing ?? { id: String(++priceSearchId), text, cursor, rows: matchItemStats(parsed, statCatalogs.get(locale)), filters: [], busy: false, version: 0, panel: null };
  if (!existing) priceSearch = context;
  const league = context.league ?? (settings.leagueMode === 'auto' && detectedLeague ? detectedLeague : settings.league);
  const status = context.status ?? settings.priceCheck.status;
  context.actualLeague = league; context.actualStatus = status;
  const queryKey = JSON.stringify([league, status, settings.priceCheck.maxListings, context.filters, context.sort, context.order]);
  if (queryKey !== context.queryKey) { context.resultQuery = undefined; context.page = 0; context.queryKey = queryKey; }
  const version = ++context.version;
  context.whispers = new Map();
  const outcome = await runPriceCheck({
    excludedAccounts: searchToolsStore.load().excluded,
    baseType: context.baseType,
    selectedStats: context.filters,
    cancelled: () => priceSearch !== context,
    page: context.page, sort: context.sort, order: context.order, search: context.resultQuery,
    catalog: baseCatalogs.get(locale),
    client: getTradeClient(league, locale),
    readClipboard: () => text,
    now: () => Date.now(),
    maxListings: settings.priceCheck.maxListings,
    status,
  });
  void baseCatalogs.refreshIfStale(locale).then(() => statCatalogs.refreshIfStale(locale));
  if (!settingsStore.load().priceCheck.enabled) return { state: 'disabled', ranAt: Date.now() };
  if (outcome.kind === 'ok') context.whispers = new Map(outcome.listings.filter(listing => validTradeWhisper(listing.whisper)).map(listing => [listing.id, listing.whisper!]));
  if (outcome.kind === 'ok') { context.resultQuery = outcome.search; context.page = outcome.page; }
  const view = toView(outcome);
  if (outcome.kind === 'ok' || outcome.kind === 'no-results') context.actualBaseType = outcome.item.baseType;
  view.league = league; view.favoriteName = context.favoriteName;
  view.page = outcome.kind === 'ok' ? outcome.page : context.page;
  view.pages = outcome.kind === 'ok' ? outcome.pages : 0;
  view.availableListings = outcome.kind === 'ok' ? outcome.available : 0;
  view.sort = context.sort ?? 'price'; view.order = context.order ?? 'asc';
  view.searchVersion = version;
  view.totalMatches = outcome.kind === 'ok' || outcome.kind === 'no-results' ? outcome.total : null;
  view.sourceItem = sourceItemView(parsed, settings.characterStats);
  view.comparisonItem = copiedComparison(parsed, context.rows, context.filters);
  view.characterStats = { ...settings.characterStats };
  view.checkId = context.id; view.modifiers = context.rows; view.selectedStats = context.filters; view.appliedStats = context.filters.length;
  if (view.item) { view.item.mods = context.rows.length; view.item.unresolved = context.rows.filter(row => !row.candidates.length).length; }

  // Панель появляется там, где в момент вызова стоял курсор, — то есть у предмета, а не в углу экрана.
  const bounds = overlay?.window.getContentBounds() ?? { x: 0, y: 0, width: 0, height: 0 };
  view.at = { x: cursor.x - bounds.x, y: cursor.y - bounds.y };

  view.area = { x: 0, y: 0, width: bounds.width, height: bounds.height };

  diag.log(
    'info',
    'price-check',
    `${view.state} filters=${context.filters.length} search=${version} total=${view.totalMatches ?? 'unknown'}${view.item ? ` ${view.item.baseType}` : ''}${view.message ? `: ${view.message}` : ''}`,
  );
  if (publish && priceSearch === context) overlay?.send(IpcChannel.priceCheckResult, view);
  return view;
}

function settingsView(): SettingsView {
  const settings = settingsStore.load();
  return {
    characterStats: { ...settings.characterStats },
    appVersion: app.getVersion(), launchWithGame: settings.launchWithGame, gameAutostartAvailable: !!autostartExecutable(),
    stashTabs: structuredClone(settings.stashTabs),
    doNotDisturb: settings.doNotDisturb,
    sound: { ...settings.sound },
    windowCorrection: { ...settings.windowCorrection },
    showWindowFrame: settings.showWindowFrame,
    uiLanguage: settings.uiLanguage,
    hotkeys: { ...settings.overlayHotkeys, ...hotkeys.bindings },
    gameFiles: { ...settings.gameFiles },
    league: settings.league, leagueMode: settings.leagueMode, detectedLeague,
    manualInstallDir: settings.manual.installDir,
    gameWindow: settings.gameWindow,
    anchor: settings.stashAnchor,
    priceCheckEnabled: settings.priceCheck.enabled,
    openSettingsHotkey: settings.overlayHotkeys.openSettings,
    priceCheckHotkey: settings.overlayHotkeys.priceCheck,
    priceMaxListings: settings.priceCheck.maxListings,
    priceStatus: settings.priceCheck.status,
    pricePlacement: settings.priceCheck.placement,
    panels: { ...settings.panels },
  };
}

let hoveredPriceBusy = false;

function captureFailure(code: CaptureError): PriceCheckView {
  return { state: 'copy-error', captureError: code, ranAt: Date.now() };
}

async function priceCheckHovered(): Promise<PriceCheckView> {
  if (frameEditor || hoveredPriceBusy || stashNavigationBusy) return captureFailure('busy');
  if (!settingsStore.load().priceCheck.enabled) return { state: 'disabled', ranAt: Date.now() };
  priceSearch = null;
  hoveredPriceBusy = true;
  const resumeShortcut = priceShortcut.suspend();
  const resumeOverlay = overlay?.suspendForCapture();
  overlay?.send(IpcChannel.priceCheckClear, null);
  try {
    const result = await captureHoveredItem(itemCapturePort(() => settingsStore.load().priceCheck.enabled));
    if (result.kind === 'ok') {
      return await priceCheckText(result.text, screen.screenToDipPoint(result.target.cursor));
    }
    const view = captureFailure(result.code);
    // Do not surface a popup over another application after Alt+Tab.
    if (!['no-game', 'focus-lost', 'disabled'].includes(result.code)) overlay?.send(IpcChannel.priceCheckResult, view);
    diag.log('info', 'item-capture', result.code);
    return view;
  } catch {
    const view = captureFailure('input-error');
    overlay?.send(IpcChannel.priceCheckResult, view);
    return view;
  } finally {
    resumeOverlay?.();
    // Drain queued native notifications for our Ctrl+C before enabling its detector again.
    await new Promise(resolve => setTimeout(resolve, 80));
    resumeShortcut(); hoveredPriceBusy = false;
  }
}

function registerIpc(): void {
  ipcMain.handle(IpcChannel.overlayContentVisible, (event, visible: boolean) => {
    if (event.sender === overlay?.window.webContents) overlay.setContentVisible(Boolean(visible));
  });
  ipcMain.handle(IpcChannel.offersShow, () => {
    overlay?.setVisible(true);
    overlay?.send(IpcChannel.offersWindowShow, null);
  });
  ipcMain.handle(IpcChannel.offersGet, () => tradeState());
  ipcMain.handle(IpcChannel.stashFramePreview, (event, draft: StashFrameDraft | null) => {
    if (!isSettingsSender(event.sender)) throw new Error('Settings only');
    if (frameEditor) return;
    if (draft === null) { endStashFrame(); return; }
    if (!validFrameDraft(draft) || !rendererLoadedAt || !currentGameWindow(settingsStore.load()).detected || !currentGameWindow(settingsStore.load()).bounds) throw new Error('Invalid stash frame or no game window');
    stashFrame = { id: ++stashFrameId, editable: false, draft: structuredClone(draft) };
    overlay?.setVisible(true); overlay?.send(IpcChannel.stashFrameChanged, stashFrame);
  });
  ipcMain.handle(IpcChannel.stashFrameEdit, (event, draft: StashFrameDraft) => {
    if (!isSettingsSender(event.sender)) throw new Error('Settings only');
    if (frameEditor || hoveredPriceBusy || stashNavigationBusy) throw new Error('Editor busy');
    const state = currentGameWindow(settingsStore.load());
    if (!validFrameDraft(draft) || !state.detected || !state.bounds || state.minimized || !overlay || !rendererLoadedAt) throw new Error('Cannot edit stash frame');
    stashNavigator?.disarm();
    const size = { width: state.bounds.width, height: state.bounds.height };
    return new Promise<StashAnchor | null>(resolve => {
      frameEditor = { size, resolve, resume: priceShortcut.suspend(), restore: hideSettingsForStashFrame() };
      stashFrame = { id: ++stashFrameId, editable: true, draft: structuredClone(draft) };
      overlay!.setVisible(true); overlay!.send(IpcChannel.stashFrameChanged, stashFrame);
    });
  });
  ipcMain.handle(IpcChannel.stashFrameFinish, (event, id: number, anchor: StashAnchor | null) => {
    if (event.sender !== overlay?.window.webContents || !frameEditor || !stashFrame?.editable || stashFrame.id !== id) return;
    if (anchor !== null && !validFrameDraft({ ...stashFrame.draft, anchor })) throw new Error('Invalid stash frame');
    endStashFrame(anchor);
  });
  const updateSender = (sender: unknown) => isSettingsSender(sender) || sender === overlay?.window.webContents;
  ipcMain.handle(IpcChannel.searchTools, event => {
    if (!updateSender(event.sender)) throw new Error('Application window required');
    return searchToolsStore.load();
  });
  ipcMain.handle(IpcChannel.searchToolsChange, (event, action: SearchToolsAction) => {
    if (!updateSender(event.sender) || !action || typeof action !== 'object') throw new Error('Invalid search tools action');
    const data = searchToolsStore.load();
    if (action.kind === 'exclude' || action.kind === 'restore') {
      if (typeof action.account !== 'string' || !action.account.trim() || action.account.length > 150 || /[\r\n\0]/u.test(action.account)) throw new Error('Invalid account');
      data.excluded = data.excluded.filter(name => accountKey(name) !== accountKey(action.account));
      if (action.kind === 'exclude') data.excluded.push(action.account.trim());
    } else if (action.kind === 'delete') {
      if (typeof action.id !== 'string') throw new Error('Invalid template');
      data.templates = data.templates.filter(t => t.id !== action.id);
    } else if (action.kind === 'save') {
      const context = priceSearch;
      if (event.sender !== overlay?.window.webContents || !context || context.id !== action.checkId || context.version !== action.version || context.busy) throw new Error('Stale search');
      const filters = validateSelectedStats(context.rows, action.filters);
      if (!filters.length || typeof action.name !== 'string') throw new Error('Invalid template');
      data.templates.unshift({ id: randomUUID(), name: action.name.trim(), itemClass: parseItemString(context.text).itemClass,
        filters: filters.map(f => ({ id: f.id, label: context.rows.find(r => r.key === f.row)!.text, ...(f.min !== undefined ? { min: f.min } : {}), ...(f.max !== undefined ? { max: f.max } : {}) })) });
    } else throw new Error('Invalid search tools action');
    searchToolsStore.save(data); return data;
  });
  ipcMain.handle(IpcChannel.favoritesList, event => {
    if (!updateSender(event.sender)) throw new Error('Application window required');
    return favoriteStore.list().map(savedSearchSummary);
  });
  ipcMain.handle(IpcChannel.favoritesSave, (event, id: string, version: number, name: string, filters: unknown): FavoriteResult => {
    const context = priceSearch;
    if (event.sender !== overlay?.window.webContents || !context || context.id !== id || context.version !== version) return { ok: false, code: 'stale' };
    if (context.busy) return { ok: false, code: 'busy' };
    try {
      const selected = validateSelectedStats(context.rows, filters), item = parseItemString(context.text);
      favoriteStore.add({ id: randomUUID(), name, itemText: context.text, baseType: context.baseType ?? context.actualBaseType ?? item.baseType, locale: item.locale,
        filters: selected, league: context.actualLeague ?? settingsStore.load().league, status: context.actualStatus ?? settingsStore.load().priceCheck.status,
        sort: context.sort ?? 'price', order: context.order ?? 'asc', savedAt: Date.now() });
      broadcastFavorites(); return { ok: true, code: 'saved' };
    } catch { return { ok: false, code: 'error' }; }
  });
  ipcMain.handle(IpcChannel.favoritesUpdate, (event, id: string, patch: FavoritePatch): FavoriteResult => {
    if (!updateSender(event.sender) || typeof id !== 'string' || !validFavoritePatch(patch)) return { ok: false, code: 'invalid' };
    try {
      const entry = favoriteStore.list().find(entry => entry.id === id);
      if (!entry) return { ok: false, code: 'not-found' };
      if (!savedSearchSummary(entry).sorts.includes(patch.sort)) return { ok: false, code: 'invalid' };
      favoriteStore.update(id, patch); broadcastFavorites(); return { ok: true, code: 'updated' };
    } catch { return { ok: false, code: 'error' }; }
  });
  ipcMain.handle(IpcChannel.favoritesDelete, (event, id: string): FavoriteResult => {
    if (!updateSender(event.sender) || typeof id !== 'string') return { ok: false, code: 'invalid' };
    try {
      if (!favoriteStore.remove(id)) return { ok: false, code: 'not-found' };
      broadcastFavorites(); return { ok: true, code: 'deleted' };
    } catch { return { ok: false, code: 'error' }; }
  });
  ipcMain.handle(IpcChannel.favoritesRun, async (event, id: string): Promise<FavoriteResult> => {
    if (!updateSender(event.sender) || typeof id !== 'string') return { ok: false, code: 'invalid' };
    if (!settingsStore.load().priceCheck.enabled) return { ok: false, code: 'disabled' };
    if (priceSearch?.busy || hoveredPriceBusy || frameEditor || stashNavigationBusy || !overlay || !rendererLoadedAt) return { ok: false, code: 'busy' };
    let restored, entry;
    try {
      entry = favoriteStore.list().find(entry => entry.id === id);
    } catch { return { ok: false, code: 'error' }; }
    if (!entry) return { ok: false, code: 'not-found' };
    try {
      restored = restoreSavedSearch(entry, matchItemStats(parseItemString(entry.itemText), statCatalogs.get(entry.locale)));
      if (!savedSearchSummary(entry).sorts.includes(restored.sort)) return { ok: false, code: 'unsupported' };
    } catch { return { ok: false, code: 'unsupported' }; }
    const context: NonNullable<typeof priceSearch> = { ...restored, id: String(++priceSearchId), cursor: screen.getCursorScreenPoint(), busy: true, version: 0, panel: null, favoriteName: entry.name };
    priceSearch = context;
    try {
      const view = await priceCheckText(context.text, context.cursor, context);
      if (priceSearch !== context) return { ok: false, code: 'stale' };
      if (!['ok', 'no-results'].includes(view.state)) return { ok: false, code: 'error' };
      overlay.setVisible(true);
      if (isSettingsSender(event.sender)) hideSettingsWindow();
      return { ok: true, code: 'ready' };
    } catch { return { ok: false, code: 'error' }; }
    finally { context.busy = false; }
  });
  ipcMain.handle(IpcChannel.updatesGet, event => { if (!updateSender(event.sender)) throw new Error('Application window required'); return releaseChecker.snapshot(); });
  ipcMain.handle(IpcChannel.updatesCheck, event => { if (!updateSender(event.sender)) throw new Error('Application window required'); return checkAppUpdates(true); });
  ipcMain.handle(IpcChannel.updatesOpen, async event => {
    if (!updateSender(event.sender) || releaseChecker.snapshot().status !== 'available') throw new Error('No update available');
    await shell.openExternal(RELEASES_PAGE);
  });
  ipcMain.handle(IpcChannel.supportOpen, async event => {
    if (!isSettingsSender(event.sender)) throw new Error('Settings only');
    await shell.openExternal('https://discord.gg/9kdv7sntmn');
  });

  ipcMain.handle(IpcChannel.leagues, async (_event, lang: Lang, refresh: boolean) => {
    if (lang !== 'ru' && lang !== 'en') throw new Error('Invalid language');
    let cached = leagueCatalog.get(lang); let stale = false;
    if (refresh || !cached || Date.now() - cached.at > 300000) {
      try { cached = { entries: await getTradeClient(settingsStore.load().league, lang).leagues(), at: Date.now() }; leagueCatalog.set(lang, cached); }
      catch { stale = true; }
    }
    return { entries: cached?.entries ?? bundledLeagues(lang), detected: detectedLeague, stale };
  });

  ipcMain.handle(IpcChannel.priceWhisper, async (event, id: string, version: number, listingId: string) => {
    const context = priceSearch;
    if (event.sender !== overlay?.window.webContents || !context || context.id !== id || context.version !== version || context.busy || typeof listingId !== 'string') return { ok: false, code: 'invalid' };
    const text = context.whispers?.get(listingId);
    if (!text || context.sent?.has(listingId)) return { ok: false, code: 'invalid' };
    const resume = priceShortcut.suspend();
    try {
      priceInputFocused = false; overlay?.setInputFocus(false);
      const result = await priceWhisperSender().send(text);
      if (result.ok) (context.sent ??= new Set()).add(listingId);
      return result;
    } catch { return { ok: false, code: 'error' }; }
    finally { resume(); }
  });

  ipcMain.handle(IpcChannel.pricePanelBounds, (event, id: string, rect: Rect | null) => {
    if (event.sender !== overlay?.window.webContents || priceSearch?.id !== id) return;
    if (rect !== null && !validRect(rect)) return;
    priceSearch.panel = rect;
  });
  ipcMain.handle(IpcChannel.priceInputFocus, (event, focused: boolean) => {
    if (event.sender !== overlay?.window.webContents) return;
    if (focused && !priceSearch) return;
    priceInputFocused = focused === true; overlay?.setInputFocus(priceInputFocused);
  });
  ipcMain.handle(IpcChannel.priceCheckClose, (event, id: string) => {
    if (event.sender === overlay?.window.webContents && priceSearch?.id === id) priceSearch = null;
  });
  ipcMain.handle(IpcChannel.priceCheckRefine, async (event, id: string, filters: unknown) => {
    if (event.sender !== overlay?.window.webContents) return { ok: false, code: 'invalid' };
    const context = priceSearch;
    if (!context || context.id !== id) return { ok: false, code: 'stale' };
    if (!settingsStore.load().priceCheck.enabled) return { ok: false, code: 'disabled' };
    if (context.busy || hoveredPriceBusy || frameEditor || stashNavigationBusy) return { ok: false, code: 'busy' };
    try { context.filters = validateSelectedStats(context.rows, filters); context.page = 0; context.resultQuery = undefined; }
    catch { return { ok: false, code: 'invalid' }; }
    context.busy = true;
    try { await priceCheckText(context.text, context.cursor, context); return { ok: priceSearch === context, code: priceSearch === context ? 'ready' : 'stale' }; }
    finally { context.busy = false; }
  });
  ipcMain.handle(IpcChannel.priceBrowse, async (event, id: string, version: number, options: { page?: number; sort?: PriceSort; order?: PriceOrder }) => {
    const context = priceSearch;
    if (event.sender !== overlay?.window.webContents || !context || context.id !== id || context.version !== version) return { ok: false, code: 'stale' };
    if (!settingsStore.load().priceCheck.enabled) return { ok: false, code: 'disabled' };
    if (context.busy || hoveredPriceBusy || frameEditor || stashNavigationBusy) return { ok: false, code: 'busy' };
    if (!options || typeof options !== 'object' || options.page !== undefined && (!Number.isInteger(options.page) || options.page < 0 || !context.resultQuery || options.page * settingsStore.load().priceCheck.maxListings >= context.resultQuery.result.length)) return { ok: false, code: 'invalid' };
    if (options.sort !== undefined && !['price','ilvl','dps','pdps','edps','indexed','rarity'].includes(options.sort) || options.order !== undefined && !['asc','desc'].includes(options.order)) return { ok: false, code: 'invalid' };
    if (options.sort && ['dps','pdps','edps'].includes(options.sort) && !context.rows.some(row => row.computed && row.candidates.length)) return { ok: false, code: 'invalid' };
    const previous = { page: context.page, sort: context.sort, order: context.order, resultQuery: context.resultQuery, queryKey: context.queryKey, version: context.version, whispers: context.whispers };
    if (options.sort !== undefined) { context.sort = options.sort; context.page = 0; context.resultQuery = undefined; }
    if (options.order !== undefined) { context.order = options.order; context.page = 0; context.resultQuery = undefined; }
    if (options.page !== undefined) context.page = options.page;
    context.busy = true;
    try {
      const view = await priceCheckText(context.text, context.cursor, context, false);
      if (priceSearch !== context) return { ok: false, code: 'stale' };
      if (view.state !== 'ok' && view.state !== 'no-results') { Object.assign(context, previous); return { ok: false, code: 'error' }; }
      overlay?.send(IpcChannel.priceCheckResult, view); return { ok: true, code: 'ready' };
    }
    finally { context.busy = false; }
  });
  ipcMain.handle(IpcChannel.baseCatalogs, async (_event, refresh?: boolean) => {
    const locales = ['ru', 'en'] as const;
    if (refresh === true) await Promise.all(locales.map(async locale => { await baseCatalogs.refresh(locale); await statCatalogs.refresh(locale); }));
    return locales.map(locale => { const catalog = baseCatalogs.get(locale); const stats = statCatalogs.get(locale); return { locale, count: catalog.types.length, updatedAt: catalog.updatedAt, statCount: stats.entries.length, statUpdatedAt: stats.updatedAt }; });
  });
  ipcMain.handle(IpcChannel.stashArm, (event, open: boolean, currentFolder?: string) => {
    if (event.sender !== overlay?.window.webContents) throw new Error('Overlay only');
    if (open !== true) { stashNavigator?.disarm(); return { ok: true, code: 'ready' }; }
    if (currentFolder !== undefined && (typeof currentFolder !== 'string' || currentFolder.length > 200 || /[\r\n]/.test(currentFolder) || (currentFolder && !settingsStore.load().stashTabs.some(tab => tab.folder?.name === currentFolder)))) return { ok: false, code: 'no-profile' };
    try { return navigator().arm(currentFolder); } catch { return { ok: false, code: 'no-game' }; }
  });
  ipcMain.handle(IpcChannel.stashCapture, async () => {
    // User moves the pointer to a visible tab during this countdown. No input is sent.
    await new Promise(resolve => setTimeout(resolve, 3000));
    try { return stashNative().capture(); } catch { return null; }
  });
  ipcMain.handle(IpcChannel.stashNavigate, async (event, id: string) => {
    if (event.sender !== overlay?.window.webContents) throw new Error('Overlay only');
    if (frameEditor || stashNavigationBusy || hoveredPriceBusy) return { ok: false, code: 'busy' };
    const offer = offers.get(id);
    if (!offer || !stashNavigator) return { ok: false, code: 'not-armed' };
    stashNavigationBusy = true;
    const resumeShortcut = priceShortcut.suspend();
    const resumeOverlay = overlay?.suspendForCapture();
    try {
      const result = await stashNavigator.navigate(offer, settingsStore.load().stashTabs, () => !!offers.get(id) && offers.snapshot().selectedId === id);
      if (result.ok && offers.get(id)) { offers.select(id); broadcastOffers(); }
      return result;
    } finally { resumeOverlay?.(); resumeShortcut(); stashNavigationBusy = false; }
  });
  ipcMain.handle(IpcChannel.offersAction, async (_event, id: string, action: OfferAction, language?: ReplyLanguageMode) => {
    if (typeof id !== 'string' || typeof action !== 'string') return { ok: false, code: 'error' };
    if (language !== undefined && !validReplyLanguage(language)) return { ok: false, code: 'error' };
    const result = await offerController.perform(id, action, language);
    if (result.ok) broadcastOffers();
    return result;
  });
  ipcMain.handle(IpcChannel.gameSnapshot, (): GameSnapshot => buildSnapshot(settingsStore.load(), diag));

  ipcMain.handle(IpcChannel.settingsGet, () => settingsView());

  ipcMain.handle(IpcChannel.settingsUpdate, async (_event, patch: SettingsPatch) => {
    if (!isSettingsSender(_event.sender)) throw new Error('Settings only');
    if (patch.anchor !== undefined && patch.anchor !== null && !validTabProfile({ name: 'default', kind: 'normal', anchor: patch.anchor })) throw new Error('Invalid default stash frame');
    if ('gameWindow' in patch && patch.gameWindow !== null && !validRect(patch.gameWindow)) throw new Error('Invalid game window rectangle');
    if (patch.windowCorrection && !Object.values(patch.windowCorrection).every(value => Number.isFinite(value) && Math.abs(value) <= 10000)) throw new Error('Invalid window correction');
    if (patch.windowCorrection && !['x', 'y', 'width', 'height'].every(key => key in patch.windowCorrection!)) throw new Error('Incomplete window correction');
    if (patch.stashTabs !== undefined && (!Array.isArray(patch.stashTabs) || patch.stashTabs.length > 100 || !patch.stashTabs.every(validTabProfile) || new Set(patch.stashTabs.map(tab => tab.name.trim())).size !== patch.stashTabs.length)) throw new Error('Invalid stash profiles');
    if (patch.sound && (typeof patch.sound.enabled !== 'boolean' || !Number.isFinite(patch.sound.volume) || patch.sound.volume < 0 || patch.sound.volume > 1)) throw new Error('Invalid sound settings');
    stashNavigator?.disarm();
    const previous = settingsStore.load();
    if (patch.characterStats !== undefined && !validCharacterStats(patch.characterStats)) throw new Error('Invalid character stats');
    if (patch.launchWithGame !== undefined && typeof patch.launchWithGame !== 'boolean') throw new Error('Invalid game autostart setting');
    if (patch.priceCheckEnabled !== undefined && typeof patch.priceCheckEnabled !== 'boolean') throw new Error('Invalid price check toggle');
    if (patch.priceMaxListings !== undefined && (!Number.isInteger(patch.priceMaxListings) || patch.priceMaxListings < 1 || patch.priceMaxListings > 10)) throw new Error('Invalid listing count');
    if (patch.priceStatus !== undefined && !['online', 'any', 'onlineleague'].includes(patch.priceStatus)) throw new Error('Invalid seller status');
    if (patch.pricePlacement !== undefined && !['center', 'cursor'].includes(patch.pricePlacement)) throw new Error('Invalid price placement');
    const pricePair = parseKeyPair(patch.priceCheckHotkey ?? previous.overlayHotkeys.priceCheck);
    const settingsHotkey = normalizeAccelerator(patch.openSettingsHotkey ?? previous.overlayHotkeys.openSettings);
    if (!settingsHotkey) throw new Error('Invalid settings hotkey');
    const pairSignature = (raw: string) => raw.replace('CommandOrControl', 'Ctrl').toLowerCase().split('+').sort().join('+');
    if (!pricePair || pairSignature(pricePair.join('+')) === pairSignature(settingsHotkey)) throw new Error('Price check and Settings must use different keys');
    const priceHotkey = pricePair.join('+');
    const manual = 'gameWindow' in patch ? patch.gameWindow ?? null : previous.gameWindow;
    const correction = patch.windowCorrection ?? previous.windowCorrection;
    const detected = currentGameWindow(previous).detected;
    if ((manual || detected) && !resolveGameWindow(detected, manual, correction)) throw new Error('Window correction produces invalid dimensions');
    const priceEnabled = patch.priceCheckEnabled ?? previous.priceCheck.enabled;
    if (!priceShortcut.configure(priceEnabled ? priceHotkey : null)) throw new Error('Price check hotkey is unavailable');
    if (!hotkeys.replace('openSettings', settingsHotkey, showSettings)) {
      priceShortcut.configure(previous.priceCheck.enabled ? previous.overlayHotkeys.priceCheck : null);
      throw new Error('Settings hotkey is unavailable');
    }
    if (patch.launchWithGame !== undefined && patch.launchWithGame !== previous.launchWithGame) {
      try { await setGameAutostart(patch.launchWithGame); }
      catch {
        priceShortcut.configure(previous.priceCheck.enabled ? previous.overlayHotkeys.priceCheck : null);
        hotkeys.replace('openSettings', previous.overlayHotkeys.openSettings, showSettings);
        throw new Error('Could not update game autostart');
      }
    }
    const settings = settingsStore.update((current) => {
      if (patch.characterStats) current.characterStats = { ...patch.characterStats };
      if (patch.launchWithGame !== undefined) current.launchWithGame = patch.launchWithGame;
      current.overlayHotkeys.openSettings = settingsHotkey;
      current.overlayHotkeys.priceCheck = priceHotkey;
      current.priceCheck.enabled = priceEnabled;
      if (patch.priceMaxListings !== undefined) current.priceCheck.maxListings = patch.priceMaxListings;
      if (patch.priceStatus !== undefined) current.priceCheck.status = patch.priceStatus;
      if (patch.stashTabs) current.stashTabs = patch.stashTabs.map(tab => ({ ...tab, name: tab.name.trim(), anchor: { ...tab.anchor }, ...(tab.folder ? { folder: { ...tab.folder, name: tab.folder.name.trim() } } : {}) }));
      if (typeof patch.doNotDisturb === 'boolean') current.doNotDisturb = patch.doNotDisturb;
      if (patch.sound) current.sound = { ...patch.sound };
      if (patch.windowCorrection) current.windowCorrection = { ...patch.windowCorrection };
      if (typeof patch.showWindowFrame === 'boolean') current.showWindowFrame = patch.showWindowFrame;
      if (patch.uiLanguage) current.uiLanguage = patch.uiLanguage;
      if (patch.leagueMode === 'auto' || patch.leagueMode === 'manual') current.leagueMode = patch.leagueMode;
      if (typeof patch.league === 'string' && patch.league.trim() !== '') current.league = patch.league.trim();
      if (patch.pricePlacement !== undefined) current.priceCheck.placement = patch.pricePlacement;
      if (patch.gameFiles) current.gameFiles = { ...patch.gameFiles };
      if ('manualInstallDir' in patch) current.manual.installDir = patch.manualInstallDir ?? null;
      if ('gameWindow' in patch) current.gameWindow = patch.gameWindow ?? null;
      if ('anchor' in patch) current.stashAnchor = patch.anchor ?? null;
    });
    tray?.update(activeLang());
    syncGameWindow();
    diag.log('info', 'settings', 'настройки обновлены');
    watchGameConfig();
    configureTradeLog();
    const snapshot = buildSnapshot(settings, diag);
    for (const window of BrowserWindow.getAllWindows()) window.webContents.send(IpcChannel.snapshotUpdated, snapshot);
    return settingsView();
  });

  ipcMain.handle(IpcChannel.gameDirPick, async () => {
    const chosen = await dialog.showOpenDialog({ title: 'Папка Path of Exile 2', properties: ['openDirectory'] });
    if (chosen.canceled || chosen.filePaths.length === 0) {
      return buildSnapshot(settingsStore.load(), diag);
    }

    settingsStore.update((current) => {
      current.manual.installDir = chosen.filePaths[0] ?? null;
    });
    diag.log('info', 'settings', `каталог игры указан вручную: ${chosen.filePaths[0]}`);
    configureTradeLog();
    const snapshot = buildSnapshot(settingsStore.load(), diag);
    overlay?.send(IpcChannel.snapshotUpdated, snapshot);
    return snapshot;
  });

  ipcMain.handle(IpcChannel.settingsWindowOpen, () => { showSettings(); });

  ipcMain.handle(IpcChannel.panelPositionSet, (_event, name: string, x: number, y: number) => {
    if (typeof name !== 'string' || !Number.isFinite(x) || !Number.isFinite(y)) return;
    settingsStore.update((current) => {
      current.panels[name] = { x: Math.round(x), y: Math.round(y) };
    });
  });

  ipcMain.handle(IpcChannel.gameFilesSet, (_event, readLog: boolean, readConfig: boolean) => {
    const settings = settingsStore.update((current) => {
      current.gameFiles.readLog = Boolean(readLog);
      current.gameFiles.readConfig = Boolean(readConfig);
    });
    configureTradeLog();
    diag.log('warn', 'settings', `доступ к файлам игры: log=${settings.gameFiles.readLog} config=${settings.gameFiles.readConfig}`);
    watchGameConfig();
    const snapshot = buildSnapshot(settings, diag);
    overlay?.send(IpcChannel.snapshotUpdated, snapshot);
    return snapshot;
  });

  ipcMain.handle(IpcChannel.priceCheckRun, () => priceCheckHovered());

  ipcMain.handle(IpcChannel.uiLanguageSet, (_event, lang: Lang) => {
    if (lang !== 'ru' && lang !== 'en') {
      throw new Error(`язык ${lang} не поддерживается`);
    }
    settingsStore.update((current) => {
      current.uiLanguage = lang;
    });
    diag.log('info', 'settings', `язык интерфейса: ${lang}`);
  });

  ipcMain.handle(IpcChannel.overlayVisible, (_event, visible: boolean) => {
    if (!visible && frameEditor) endStashFrame();
    overlay?.setVisible(Boolean(visible));
  });

  ipcMain.handle(IpcChannel.overlayInteractive, (_event, interactive: boolean) => {
    overlayInteractive = Boolean(interactive);
    overlay?.setInteractive(overlayInteractive);
  });

  ipcMain.handle(IpcChannel.demoCard, () => showDemoCard());

  ipcMain.handle(IpcChannel.diagnosticsDump, () => {
    const file = diag.dump();
    diag.log('info', 'diagnostics', `отчёт собран: ${file}`);
    return file;
  });
}

function registerHotkeys(settings: ReturnType<SettingsStore['load']>): void {
  const bindings: Record<string, string> = {
    openSettings: settings.overlayHotkeys.openSettings,
    hideAll: settings.overlayHotkeys.hideAll,
    diagnostics: settings.overlayHotkeys.diagnostics,
    demoCard: settings.overlayHotkeys.demoCard,
  };

  const handlers: Record<string, () => void> = {
    openSettings: showSettings,
    hideAll: () => {
      if (frameEditor) { endStashFrame(); return; }
      if (!overlay) return;
      overlay.setVisible(!overlay.isVisible());
    },
    diagnostics: () => {
      const file = diag.dump();
      diag.log('info', 'diagnostics', `отчёт собран по хоткею: ${file}`);
      overlay?.send(IpcChannel.snapshotUpdated, buildSnapshot(settingsStore.load(), diag));
    },
    demoCard: showDemoCard,
  };

  for (const template of settings.quickReplies) {
    if (!['sold', 'no', 'wait', 'fixed', 'thanks'].includes(template.id)) continue;
    const action = `reply_${template.id}`;
    bindings[action] = template.accelerator;
    handlers[action] = () => {
      if (!currentGameWindow(settingsStore.load()).foreground) return;
      const selectedId = offers.snapshot().selectedId;
      if (!selectedId) return;
      void offerController.perform(selectedId, template.id as OfferAction).then(result => {
        if (result.ok) broadcastOffers();
      });
    };
  }

  hotkeys.register(bindings, handlers, (action, reason) => {
    diag.log('warn', 'hotkeys', `${action}: ${reason}`);
  });

  if (!priceShortcut.configure(settings.priceCheck.enabled ? settings.overlayHotkeys.priceCheck : null)) {
    diag.log('warn', 'hotkeys', 'не удалось запустить обработчик двух клавиш прайс-чека');
  }

  diag.log('info', 'hotkeys', 'история текущего запуска доступна в торговой панели; хоткей журнала пока не подключён');
}
