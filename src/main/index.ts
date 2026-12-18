import {campaignContributionLinks} from '../shared/community';
import {validTemple,templeRooms,type TemplePlan} from '../core/features/temple';
import {templeDocument,parseTempleDocument,type TempleDocument} from '../core/features/temple-document';
import {scanChaosOptions} from './chaos-scan';
import {CampaignRewardOverrides} from './campaign-reward-overrides';
import {CampaignMapLibrary} from './campaign-map-library';
import {validCampaignMapDocument,documentMosaic,campaignMapDocument} from '../core/features/campaign-map-document';
import {restoreCampaignMosaic} from './campaign-mosaic-restore';
import {CampaignSampleLocation} from './campaign-sample-location';
import {automaticCampaignArea,resolveCampaignArea} from '../core/features/campaign-minimap-area';
import {optionalTrialCaptureArea,trialCaptureBounds,type TrialCaptureArea} from '../core/features/trial-capture-area';
import {trialCaptureSession} from './trial-capture-session';
import {CampaignSampleStore,readCampaignSampleFile} from './campaign-samples';
import {decodeMapPreview} from './map-preview-pixels';
import {visibleMinimap} from '../core/features/minimap-visible';
import {SekhemaAutoOpen,SekhemaMapVisibility,isSekhemaArea} from '../core/features/sekhema-auto-open';
import {incomingWhisperPrefixes,outgoingWhisperPrefixes} from '../core/platform/client-log/trade-languages';
import {GitHubDownloadCounter} from '../core/features/updates/github-downloads';
import {neverSinkRepository} from '../core/features/neversink-notice';
import { validNotificationAsset, validNotificationSound } from '../shared/notification-sound';
import currencyCatalog from '../../data/currencies.json';
import {addConfirmedSale} from '../core/features/sales-ledger';
import {CompanionStore} from './companion-store';
import {changeCompanion,rememberItem,validItemText,type CompanionCommand} from '../core/features/companion';
import {filterFileName} from '../core/features/loot-filter';
import { pathOfFilterRepository } from '../core/features/filter-preset-notice';
import { RecentFiltersStore } from './recent-filters';
import { defaultFilterDirectory, saveLootFilter } from './loot-filter-store';
import { loadFilterPreset } from './filter-presets';
import { captureTrialScreen,savedCampaignPreview } from './trial-screen';
import {combinedRisks} from '../core/features/risk-combinations';
import { dangerousWaystoneMods, validEndgame } from '../core/features/endgame';
import type { PriceSearchResult } from '../core/features/price-check/rarity-search';
import { marketItem, prepareMarketSearch, searchMarketCatalog, type MarketSearchDraft } from '../core/features/market-api/manual-search';
import { importedMarketFields, marketQueryBody, parseMarketLink, type ImportedMarketFields } from '../core/features/market-api/import-search';
import type { SearchBody } from '../core/features/market-api/types';
import { createHash, randomUUID } from 'node:crypto';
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
import { validTradeWhisper, type TradeChatAction } from '../core/features/price-check/whisper';
import { normalizeAccelerator } from '../core/platform/hotkeys';
import { normalizeModuleHotkeys, hotkeySignature, moduleActions, type ModuleAction } from '../core/platform/hotkeys/modules';
import { sourceItemView } from '../core/features/price-check/source-item-view';
import { createGameWindowReader } from './native-game-window';
import { StatCatalogCache } from '../core/features/market-api/stat-catalog-cache';
import { matchItemStats, validateSelectedStats, type ItemStatRow, type SelectedStat } from '../core/features/market-api/stat-catalog';
import type { StashFrameDraft, StashFrameView } from '../shared/ipc';
import type { StashAnchor } from '../core/features/stash/highlight';
import { BaseCatalogCache } from '../core/features/market-api/base-catalog-cache';
import { parseItemString, type ParsedItem } from '../core/features/price-check/item-parser';
import { StashNavigator } from '../core/features/stash/navigation';
import { stashNative } from './stash-navigation';
import { parseKeyPair } from '../core/platform/hotkeys/key-pair';
import { PriceShortcut } from './price-shortcut';
import { captureHoveredItem, type CaptureError } from '../core/features/price-check/capture';
import { itemCapturePort } from './item-capture';
import { OfferBook } from '../core/features/offers/book';
import { OfferController } from '../core/features/offers/controller';
import { tradeReply, type OfferAction } from '../core/features/offers/actions';
import { copiedComparison } from '../core/features/price-check/comparison-snapshots';
import { sellerReplyLanguage, validReplyLanguage, type ReplyLanguageMode } from '../core/features/offers/reply-language';
import { validTabProfile } from '../core/features/stash/offer-highlight';
import { FarmJournal, validFarmSettings } from '../core/features/farm-journal';
import { farmCsv } from '../core/features/farm-report';
import { FarmPauseReader } from './farm-pause-reader';
import { readFarmHistory, writeFarmHistory } from './farm-journal-store';
import { AreaProgress } from '../core/features/area-progress';
import { validEmotionInventory } from '../core/features/instilling';
import { readTribute, type RitualQuote } from '../core/features/ritual';
import { normalizeRarity } from '../core/features/price-check/item-parser';
import { readAtlasScreen } from './atlas-reader';
import { atlasAverage, atlasMapIds, matchAtlasScreen, type AtlasCard } from '../core/features/atlas-guide';
import { campaignRoute } from '../core/features/campaign-route';
import { campaignGuide, validAreaGuide } from '../core/features/area-guide';
import { campaignRewardStatus } from '../core/features/campaign-rewards';
import { CampaignRewardHistory, isRewardHistoryLine } from '../core/features/campaign-reward-history';
import { clientLineEpochMs, parseClientLine } from '../core/platform/client-log/line';
import { parseReceivedWhisper, parseSentWhisper, parseTradeRequest } from '../core/platform/client-log/trade-line';
import { recordTradeConversation } from '../core/features/offers/conversation';
import { TradeLogMonitor } from './trade-log';
import { currentGameWindow, trackGameWindow } from './game-window';
import { resolveGameWindow, validRect } from '../core/platform/window/game-window';
import { app, BrowserWindow, clipboard, dialog, ipcMain, screen, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { defaultReplyTemplate, editableReplies, editableReplyTexts, prepareReply, validReplyTexts, type QuickReplyTemplate } from '../core/features/offers/quick-replies';
import { TradeClient } from '../core/features/market-api/client';
import { runPriceCheck, type PriceCheckOutcome } from '../core/features/price-check/price-check';
import { formatPrice } from '../core/features/price-check/price-stats';
import { validPanelSize, type Lang, type Rect } from '../shared/types';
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
import { shouldShowChangelog } from '../shared/changelog';
import { buildSnapshot, findGamePaths } from './snapshot';
import { ProfileStorage } from './profile-storage';
import { Diagnostics, SettingsStore } from './stores';

const downloadCounter = new GitHubDownloadCounter((url,init)=>fetch(url,init));
const releaseChecker = new GitHubReleaseChecker(app.getVersion(), (url, init) => fetch(url, init));
let updateStartup: ReturnType<typeof setTimeout> | null = null;
let updateTimer: ReturnType<typeof setInterval> | null = null;
let lastGameUpdatePid: number | undefined;
async function checkAppUpdates(manual = false) {
  const state = await releaseChecker.check(manual);
  for (const window of BrowserWindow.getAllWindows()) if (!window.isDestroyed()) window.webContents.send(IpcChannel.updatesChanged, state);
  return state;
}
let stashNavigator: StashNavigator | null = null;
let stashNavigationBusy = false;
const navigator = () => stashNavigator ??= new StashNavigator(stashNative().port);
const profile = new ProfileStorage(app.getPath('userData'));
const settingsStore = new SettingsStore(() => profile.directory);
const favoriteStore = new FavoriteStore(() => profile.file('saved-searches.json'));
const recentFilterStore=new RecentFiltersStore(()=>profile.file('recent-filters.json'));
const companionStore = new CompanionStore(() => profile.file('companion.json'));
function saveCompanion(state:import('../core/features/companion').CompanionState){companionStore.save(state);overlay?.send(IpcChannel.companionChanged,null);}
function rememberCaptured(text:string):void {try {const s=companionStore.load();rememberItem(s,text,randomUUID(),Date.now());saveCompanion(s);}catch{diag.log('warn','companion','History could not be saved');}}
const searchToolsStore = new SearchToolsStore(() => profile.file('search-tools.json'));
function broadcastFavorites(): void {
  const entries = favoriteStore.list().map(savedSearchSummary);
  for (const window of BrowserWindow.getAllWindows()) if (!window.isDestroyed()) window.webContents.send(IpcChannel.favoritesChanged, entries);
}
const baseCatalogs = new BaseCatalogCache({
  now: Date.now,
  read: locale => JSON.parse(fs.readFileSync(profile.file('catalogs', `item-bases.${locale}.json`), 'utf8')),
  write: catalog => {
    const directory = profile.file('catalogs');
    fs.mkdirSync(directory, { recursive: true });
    const file = path.join(directory, `item-bases.${catalog.locale}.json`);
    fs.writeFileSync(file + '.tmp', JSON.stringify(catalog), 'utf8'); fs.renameSync(file + '.tmp', file);
  },
  fetch: locale => getTradeClient(settingsStore.load().league, locale).itemBases(),
});
const statCatalogs = new StatCatalogCache({
  now: Date.now,
  read: locale => JSON.parse(fs.readFileSync(profile.file('catalogs', `item-stats.${locale}.json`), 'utf8')),
  write: catalog => {
    const directory = profile.file('catalogs'); fs.mkdirSync(directory, { recursive: true });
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
let priceSearch: { id: string; text: string; cursor: { x: number; y: number }; rows: ItemStatRow[]; filters: SelectedStat[]; busy: boolean; version: number; panel: Rect | null; page?: number; sort?: PriceSort; order?: PriceOrder; queryKey?: string; resultQuery?: PriceSearchResult; whispers?: Map<string, string>; sent?: Set<string>; baseType?: string; league?: string; status?: 'any' | 'online' | 'onlineleague'; actualLeague?: string; actualStatus?: 'any' | 'online' | 'onlineleague'; actualBaseType?: string; favoriteName?: string; marketItem?: ParsedItem; marketBody?: SearchBody; marketOptions?: Pick<MarketSearchDraft, 'price' | 'rarity' | 'category' | 'match' | 'minMatches'> } | null = null;
const diag = new Diagnostics(() => profile.directory);

function initializeProfile(): void {
  const remembered = profile.rememberedInstall();
  const oldProfile = remembered ? profile.existingProfile(remembered) : profile.fallback;
  const source = fs.existsSync(path.join(oldProfile, 'settings.json')) ? oldProfile : profile.fallback;
  let manual: string | null = remembered;
  try {
    const value = JSON.parse(fs.readFileSync(path.join(source, 'settings.json'), 'utf8')).manual?.installDir;
    if (typeof value === 'string') manual = value;
  } catch { /* Game discovery still works without a readable profile. */ }
  try {
    const { installDir } = findGamePaths(manual, { log: () => {} });
    if (installDir) profile.activate(installDir, source);
  } catch (error) {
    diag.log('warn', 'storage', `не удалось открыть профиль в каталоге игры: ${String(error)}`);
  }
}

function relocateProfile(manual: string | null): void {
  try {
    const { installDir } = findGamePaths(manual, diag);
    if (!installDir) return;
    const target = profile.existingProfile(installDir);
    if (!path.relative(profile.directory, target)) return;
    if (fs.existsSync(path.join(target, 'settings.json'))) {
      diag.log('info', 'storage', 'существующий профиль выбранной установки будет загружен при перезапуске');
      return;
    }
    farm?.finish(Date.now());
    profile.activate(installDir);
  } catch (error) {
    diag.log('warn', 'storage', `не удалось перенести профиль в каталог игры: ${String(error)}`);
  }
}
const hotkeys = new HotkeyRegistry();
let marketHotkeyFocused: boolean | undefined;
function syncMarketHotkey(foreground: boolean): void {
  if (marketHotkeyFocused === foreground) return;
  marketHotkeyFocused = foreground;
  if (!foreground) hotkeys.release('openMarket');
  else if (!hotkeys.replace('openMarket', settingsStore.load().overlayHotkeys.openMarket, showMarketFromGame)) {
    diag.log('warn', 'hotkeys', 'не удалось зарегистрировать клавиши поиска предметов');
  }
}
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
  if (priceSearch?.marketItem || overlayInteractive || pointerInsidePrice() || !overlay?.isVisible()) return;
  const game = currentGameWindow(settingsStore.load());
  const point = screen.getCursorScreenPoint();
  const bounds = game.detected;
  if (bounds && point.x >= bounds.x && point.y >= bounds.y && point.x < bounds.x + bounds.width && point.y < bounds.y + bounds.height) { priceSearch = null; overlay.send(IpcChannel.priceCheckClear, null); }
});
let campaignShortcutHandler:()=>Promise<void>=async()=>{};
const campaignCaptureKeys=new PriceShortcut(()=>{void campaignShortcutHandler();},()=>createGameWindowReader()().foreground,()=>{},true);
const ordinaryModuleBindings=(bindings:Record<string,string>)=>({...bindings,campaignCapture:''});
const offers = new OfferBook();
const tradeLog = new TradeLogMonitor();
const offerController = new OfferController(offers, {
  sendReply: async text => {
    if(frameEditor||hoveredPriceBusy||stashNavigationBusy||playerCheckBusy)return{ok:false,code:'busy'};
    playerCheckBusy=true;const resume=priceShortcut.suspend(true);
    try{priceInputFocused=false;overlay?.setInputFocus(false);return await priceWhisperSender().sendTradeReply(text);}
    catch{return{ok:false,code:'error'};}
    finally{resume();playerCheckBusy=false;}
  },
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
  initializeProfile();
  app.setAppUserModelId('io.github.nicolayka.marketritual');
  tray = createAppTray(path.join(app.getAppPath(), 'assets', process.platform === 'win32' ? 'exilecompass.ico' : 'exilecompass-icon-256.png'), activeLang(), { settings: showSettings, quit: () => app.quit() });

  const settings = settingsStore.load();
  if (autostartExecutable()) void setGameAutostart(settings.launchWithGame).catch(() => diag.log('warn', 'startup', 'не удалось обновить автозапуск с игрой'));
  overlay = createOverlay();
  overlay.window.on('blur', () => {
    const wasEditing = priceInputFocused; const lostContext = priceSearch; priceInputFocused = false;
    if (wasEditing && Date.now() - priceShortcut.lastPointerDownAt < 250) setTimeout(() => {
      try {
        if (priceSearch === lostContext && !pointerInsidePrice() && createGameWindowReader()().foreground) { priceSearch = null; overlay?.setInputFocus(false); overlay?.send(IpcChannel.priceCheckClear, null); }
      } catch { /* A failed window read must not dismiss a new search. */ }
    }, 0);
  });
  overlay.window.webContents.on('render-process-gone', () => { equippedCapture = null; endStashFrame(); });
  overlay.window.webContents.on('did-start-loading', () => { equippedCapture = null; if (frameEditor) endStashFrame(); });
  overlay.window.webContents.once('did-finish-load', () => {
    rendererLoadedAt = Date.now();
    diag.log('info', 'overlay', 'renderer загружен');
    syncGameWindow();
    showAreaGuide();
    sendFarm();
    if (app.isPackaged && shouldShowChangelog(app.getVersion(), settingsStore.load().lastSeenChangelog)) showSettings();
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

  diag.log('info', 'app', `готов; профиль=${profile.directory}`);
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
  trialMapReader.stop();
  farmPauseReader.stop();
  farm?.finish(Date.now());
  if (updateStartup) clearTimeout(updateStartup);
  if (updateTimer) clearInterval(updateTimer);
  tray?.destroy(); tray = null;
  stopWindowTracking?.();
  if (tradeTimer) clearInterval(tradeTimer);
  campaignCaptureKeys.stop();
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

function tradeState(newRequestDirection?: TradeState['newRequestDirection'], newOfferId?: string): TradeState {
  const settings = settingsStore.load();
  return { ...offers.snapshot(), revision: tradeRevision, logStatus: tradeLog.status, doNotDisturb: settings.doNotDisturb,
    showTradeConversation: settings.showTradeConversation,
    sound: { ...settings.sound }, notify: !!newRequestDirection && !settings.doNotDisturb, newOfferId, newRequestDirection };
}

function broadcastOffers(newRequestDirection?: TradeState['newRequestDirection'], newOfferId?: string): void {
  tradeRevision += 1;
  const state = tradeState(newRequestDirection, newOfferId);
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) window.webContents.send(IpcChannel.offersUpdated, state);
  }
}

const areaProgress = new AreaProgress();

let campaignInstance:{pid:number;areaId:string;key:string}|undefined;
let campaignFallbackInstance:{pid:number;areaId:string;key:string}|undefined;
function observeCampaignInstance(raw:string){const line=parseClientLine(raw);if(!line||line.level!=='DEBUG')return;const match=/^Generating level \d+ area "([\w-]+)" with seed (\d+)\b/u.exec(line.message);if(match)campaignInstance={pid:line.pid,areaId:match[1]!.toLowerCase(),key:`log:${line.date}:${line.pid}:${match[1]!.toLowerCase()}:${match[2]}`};}

let rewardHistory = new CampaignRewardHistory();
let rewardScan = new AbortController();
let rewardScanStarted = false;
let rewardScanPending: string[] | null = null;

function scanCampaignRewardHistory(): void {
  if (rewardScanStarted) return;
  const history = rewardHistory;
  const signal = rewardScan.signal;
  const scan = tradeLog.scanHistory(line => history.observe(line), signal);
  if (!scan) return;
  rewardScanStarted = true;
  const pending: string[] = [];
  rewardScanPending = pending;
  void scan.catch(() => {
    if (!signal.aborted) diag.log('warn', 'campaign', 'Не удалось дочитать историю наград');
  }).then(() => {
    if (signal.aborted) return;
    for (const line of pending) history.observe(line);
    rewardScanPending = null;
    showAreaGuide(true);
  });
}
let farm: FarmJournal | undefined;
let farmEnabled = false;
const farmPauseReader = new FarmPauseReader(path.join(app.getAppPath(), 'assets', 'farm-pause-reader.ps1'));
const trialMapReader = new FarmPauseReader(path.join(app.getAppPath(), 'assets', 'farm-pause-reader.ps1'),'trial-map');
const trialAutoOpen = new SekhemaAutoOpen();
let trialCapturePending = false;
const trialMapVisibility = new SekhemaMapVisibility();
let trialMapWatch = false, trialVisible = false;
function sendTrialMapVisibility(value:boolean|null):void {
  const visible=trialMapVisibility.sample(value,Date.now());
  if(visible!==trialVisible){trialVisible=visible;overlay?.send(IpcChannel.trialMapVisibility,visible);}
}
let lastTrialMapProbeAt = 0, trialMapProbePending = false;
function pollTrialAutoOpen():void {
  const settings=settingsStore.load(),area=areaProgress.area;
  const waiting=trialAutoOpen.update(Boolean(settings.gameFiles.readLog&&settings.endgame.trialAutoOpen),area?.id,area?.pid);
  const watching=trialMapWatch&&settings.gameFiles.readLog&&isSekhemaArea(area?.id);
  if(!waiting&&!watching){sendTrialMapVisibility(false);trialMapReader.stop();return;}
  if(frameEditor||trialCapturePending){sendTrialMapVisibility(false);return;}
  if(trialMapProbePending||Date.now()-lastTrialMapProbeAt<750||!overlay)return;
  const game=createGameWindowReader()();
  if(!game.foreground||!game.bounds||game.processId!==area?.pid){trialAutoOpen.sample(null,Date.now());sendTrialMapVisibility(false);trialMapReader.stop();return;}
  const epoch=trialAutoOpen.epoch;
  lastTrialMapProbeAt=Date.now();trialMapProbePending=true;
  void trialMapReader.read(game.processId!,game.bounds).then(visible=>{
    const current=settingsStore.load(),window=createGameWindowReader()();
    trialAutoOpen.update(Boolean(current.gameFiles.readLog&&current.endgame.trialAutoOpen),areaProgress.area?.id,areaProgress.area?.pid);
    if(epoch!==trialAutoOpen.epoch){sendTrialMapVisibility(false);return;}
    if(!window.foreground||window.processId!==game.processId||frameEditor||trialCapturePending||JSON.stringify(window.bounds)!==JSON.stringify(game.bounds)){trialAutoOpen.sample(null,Date.now());sendTrialMapVisibility(false);return;}
    if(trialMapWatch)sendTrialMapVisibility(visible);
    if(trialAutoOpen.sample(visible,Date.now())){
      if(!trialMapWatch){overlay?.send(IpcChannel.trialPlan,current.endgame.trialRooms);overlay?.setVisible(true);}
      if(!trialMapWatch)trialMapReader.stop();
    }
  }).catch(()=>{trialAutoOpen.sample(null,Date.now());sendTrialMapVisibility(false);}).finally(()=>{trialMapProbePending=false;});
}
let lastPauseProbeAt = 0;
let pauseProbePending = false;
let previousPauseSample: { visit: object; paused: boolean; at: number } | null = null;

function pollFarmPause(): void {
  const journal = farmEnabled ? farm : undefined;
  const visit = journal?.snapshot(100).current;
  const pid = journal?.activePid;
  if (!journal || !visit || !pid) {
    farmPauseReader.stop();
    previousPauseSample = null;
    return;
  }
  const now = Date.now();
  if (pauseProbePending || now - lastPauseProbeAt < 500) return;
  const game = createGameWindowReader()();
  if (!game.foreground || !game.bounds || game.processId !== pid) {
    if(journal.setPaused(true,now))sendFarm();
    previousPauseSample = null;
    return;
  }
  lastPauseProbeAt = now;
  pauseProbePending = true;
  void farmPauseReader.read(pid, game.bounds).then(paused => {
    if (paused === null || !farmEnabled || journal.snapshot(100).current !== visit || !createGameWindowReader()().foreground) {
      previousPauseSample = null;
      return;
    }
    const previous = previousPauseSample;
    if (previous?.visit === visit && previous.paused === paused && now - previous.at <= 2000) {
      if (journal.setPaused(paused, previous.at)) sendFarm();
    }
    previousPauseSample = { visit, paused, at: now };
  }).catch(() => { previousPauseSample = null; }).finally(() => { pauseProbePending = false; });
}

function sendFarm(): void {
  overlay?.send(IpcChannel.farmChanged, farmEnabled && farm ? farm.snapshot(settingsStore.load().farm.opacity) : null);
}

function configureFarm(enabled: boolean, changedLog: boolean): void {
  if (!enabled || changedLog) farm?.finish(Date.now());
  if (!enabled || changedLog) farmPauseReader.stop();
  farmEnabled = enabled;
  if (enabled && !farm) {
    try {
      farm = new FarmJournal(readFarmHistory(profile.file('farm-journal.json')), history => {
        try {
          fs.mkdirSync(profile.directory, { recursive: true });
          writeFarmHistory(profile.file('farm-journal.json'), history);
        } catch { diag.log('warn', 'farm', 'Не удалось сохранить дневник фарма'); }
      });
    } catch { diag.log('warn', 'farm', 'Не удалось прочитать дневник фарма'); }
  }
  if(enabled&&farm&&!farm.activePid){const game=createGameWindowReader()();if(game.processId)farm.resumeFromRecent(tradeLog.recentLines(),game.processId,Date.now());}
  sendFarm();
}
let atlasBusy = false;
let moduleHotkeyState = '';
function syncAtlasHotkey(active: boolean): void {
  const bindings = settingsStore.load().moduleHotkeys;
  const settings = settingsStore.load();
  const enabled = { ...bindings,campaignCapture:'',
    areaGuide: settings.areaGuide.enabled && settings.gameFiles.readLog ? bindings.areaGuide : '',
    farm: settings.farm.enabled && settings.gameFiles.readLog ? bindings.farm : '',
    atlas: settings.endgame.atlasEnabled ? bindings.atlas : '',
  };
  const signature = JSON.stringify([active, enabled,bindings.campaignCapture]);
  if (signature === moduleHotkeyState) return;
  moduleHotkeyState = signature;
  if(!campaignCaptureKeys.configure(active&&bindings.campaignCapture?bindings.campaignCapture:null))diag.log('warn','hotkeys','Campaign capture shortcut unavailable');
  if (!hotkeys.replaceGroup('module_', active ? enabled : {}, action => runModuleShortcut(action as ModuleAction)))
    diag.log('warn', 'hotkeys', 'Module shortcut unavailable');
}
function runModuleShortcut(action: ModuleAction, fromUi=false): void {
  if ((!fromUi && !createGameWindowReader()().foreground) || frameEditor) return;
  const settings = settingsStore.load();
  if(action==='campaignCapture'){void campaignShortcutHandler();return;}
  if (['filter', 'relics', 'rewards', 'waystone', 'templates', 'stash'].includes(action)) {
    showSettings();
    const window = openSettingsWindow();
    const send = () => window.webContents.send(IpcChannel.moduleShortcut, action);
    if (window.webContents.isLoading()) window.webContents.once('did-finish-load', send); else send();
    return;
  }
  overlay?.setVisible(true);
  if (action === 'atlas') { void showAtlasCard(); return; }
  if (action === 'areaGuide') { showAreaGuide(); return; }
  if (action === 'farm') sendFarm();
  if (action === 'trial') overlay?.send(IpcChannel.trialPlan, settings.endgame.trialRooms);
  overlay?.setVisible(true);
  overlay?.send(IpcChannel.moduleShortcut, action);
}
async function showAtlasCard(): Promise<void> {
  const settings = settingsStore.load();
  if (!settings.endgame.atlasEnabled || atlasBusy || process.platform !== 'win32' || frameEditor) return;
  atlasBusy = true;
  try {
    const target = itemCapturePort(() => true).target();
    if (!target) return;
    overlay?.send(IpcChannel.atlasCard, null);
    const script = path.join(app.getAppPath().replace(/\.asar$/i, '.asar.unpacked'), 'assets', 'farm-pause-reader.ps1');
    const id = matchAtlasScreen(await readAtlasScreen(script, target.processId, target.bounds, target.cursor));
    const game = createGameWindowReader()();
    if (!game.foreground || game.processId !== target.processId || !settingsStore.load().endgame.atlasEnabled) return;
    let history: ReturnType<typeof readFarmHistory> = [];
    try { history = readFarmHistory(profile.file('farm-journal.json')); } catch { /* No readable diary. */ }
    const averages: AtlasCard['averages'] = {};
    for (const map of atlasMapIds) {
      const average = atlasAverage(map, history);
      if (average) averages[map] = average;
    }
    overlay?.send(IpcChannel.atlasCard, { id: id ?? null, averages });
  } catch { overlay?.send(IpcChannel.atlasCard, { id: null, averages: {} }); }
  finally { atlasBusy = false; }
}

let guideAwaitingFocus = false;

function showAreaGuide(progressOnly = false): void {
  const settings = settingsStore.load();
  guideAwaitingFocus = false;
  if (!settings.areaGuide.enabled || !settings.gameFiles.readLog) {
    overlay?.send(IpcChannel.areaGuideChanged, null);
    return;
  }
  const game = createGameWindowReader()();
  const id = areaProgress.area?.pid === game.processId ? areaProgress.area?.id : undefined;
  if (!id || !Object.hasOwn(campaignGuide, id)) {
    overlay?.send(IpcChannel.areaGuideChanged, null);
  } else if (game.foreground) {
    const pid = game.processId!;
    const visited = rewardScanPending ? undefined : rewardHistory.visited(pid);
    const route = campaignRoute(id, visited && (key => rewardHistory.received(pid, key)), visited);
    overlay?.send(IpcChannel.areaGuideChanged, { id, settings: settings.areaGuide, completed: areaProgress.completed(id), progressOnly, route });
  } else guideAwaitingFocus = true;
}

function configureTradeLog(): void {
  const settings = settingsStore.load();
  // Path discovery alone is allowed with file reading disabled; no log is opened in that case.
  const snapshot = settings.gameFiles.readLog ? buildSnapshot(settings, diag) : null;
  const files = snapshot?.installDir ? ['Client.txt', 'LatestClient.txt'].map(name => path.join(snapshot.installDir!, 'logs', name)) : [];
  const changedLog = tradeLog.configure(settings.gameFiles.readLog, files);
  configureFarm(settings.gameFiles.readLog && settings.farm.enabled, changedLog);
  detectedLeague = null;
  if (changedLog) {
    areaProgress.reset();
    rewardScan.abort();
    rewardScan = new AbortController();
    rewardHistory = new CampaignRewardHistory();
    rewardScanPending = null;
    rewardScanStarted = false;
  }
  scanCampaignRewardHistory();
  const replayGuide = !areaProgress.area;
  for (const raw of tradeLog.recentLines()) {
    observeCampaignInstance(raw);
    observeLeague(raw);
    if (replayGuide) areaProgress.observe(raw);
    if (changedLog) recordSentWhisper(raw);
  }
  showAreaGuide();
  broadcastOffers();
}

function recordSentWhisper(raw: string): boolean {
  if (!new RegExp('@(?:'+outgoingWhisperPrefixes+')\\s','iu').test(raw)) return false;
  const line = parseClientLine(raw);
  if (line?.level !== 'INFO') return false;
  const message = parseSentWhisper(line.message);
  const sentAt = clientLineEpochMs(line);
  if (!message || !Number.isFinite(sentAt)) return false;
  const key = createHash('sha256').update(raw.trimEnd()).digest('hex');
  return !settingsStore.load().deletedSentTradeKeys.includes(key) && offers.recordOutgoing(message, key, sentAt);
}

function pollTradeLog(): void {
  const previousStatus = tradeLog.status;
  const lines = tradeLog.poll();
  if (previousStatus === 'waiting' && tradeLog.status === 'reading') {
    for (const raw of tradeLog.recentLines()) recordSentWhisper(raw);
  }
  scanCampaignRewardHistory();
  let changed = false;
  let newRequestDirection: TradeState['newRequestDirection'];
  let newId: string | undefined;
  const previousArea = areaProgress.area;
  let guideChanged = false;
  let farmChanged = false;
  let rewardChanged = false;
  for (const raw of lines) {
    observeCampaignInstance(raw);
    observeLeague(raw);
    if (recordSentWhisper(raw)) { changed = true; newRequestDirection = 'outgoing'; }
    if (rewardScanPending) {
      if (isRewardHistoryLine(raw)) rewardScanPending.push(raw);
    } else {
      rewardHistory.observe(raw);
      if (/(?: has received | получили )/u.test(raw)) rewardChanged = true;
    }
    if (areaProgress.observe(raw)) guideChanged = true;
    if (farmEnabled && farm?.observe(raw, Date.now())) farmChanged = true;
    const line = parseClientLine(raw);
    if (!line) continue;
    const event = parseTradeRequest(line.message);
    if (!event) {
      if (recordTradeConversation(offers, raw)) changed = true;
      if (line.level === 'INFO' && new RegExp('^@(?:'+incomingWhisperPrefixes+')\\s','iu').test(line.message)) {
        const message = parseReceivedWhisper(line.message);
        const receivedAt = clientLineEpochMs(line);
        if (message && Number.isFinite(receivedAt) && offers.recordIncoming(message, raw, receivedAt)) { changed = true; newRequestDirection = 'incoming'; }
      }
      continue;
    }
    const sentAt = clientLineEpochMs(line);
    const result = offers.ingest(event, raw, Number.isFinite(sentAt) ? sentAt : Date.now());
    if (!result) continue;
    changed = true;
    newRequestDirection = 'incoming'; newId = result.offer.id;
  }
  if (farmEnabled) farm?.checkpoint(Date.now());
  if (farmChanged) sendFarm();
  pollFarmPause();
  pollTrialAutoOpen();
  if (guideChanged || rewardChanged) showAreaGuide(previousArea === areaProgress.area);
  if (changed || previousStatus !== tradeLog.status) broadcastOffers(newRequestDirection, newId);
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
  if (state.processId && state.processId !== lastGameUpdatePid) {
    lastGameUpdatePid = state.processId;
    void checkAppUpdates(true);
  }
  if (stashFrame && !state.detected) endStashFrame();
  if (frameEditor && (!state.detected || !state.bounds || state.minimized || state.bounds.width !== frameEditor.size.width || state.bounds.height !== frameEditor.size.height)) endStashFrame();
  priceShortcut.syncFocus(state.foreground);
  syncMarketHotkey(state.foreground);
  syncAtlasHotkey(state.foreground);
  if (!state.foreground) priceShortcut.reset();
  if (!state.detected && farm?.finish(Date.now())) sendFarm();
  if (state.foreground && guideAwaitingFocus) showAreaGuide();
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

function itemInfo(outcome: Extract<PriceCheckOutcome, { kind: 'ok' | 'no-results' | 'quest-item' }>) {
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
  if(outcome.kind==='quest-item')return {state:'quest-item',ranAt,item:itemInfo(outcome)};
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
  if (!existing?.marketItem && !settings.priceCheck.enabled) return { state: 'disabled', ranAt: Date.now() };
  if(!existing && validItemText(text))rememberCaptured(text);
  const parsed = existing?.marketItem ?? parseItemString(text);
  const locale = parsed.locale;
  const context: NonNullable<typeof priceSearch> = existing ?? { id: String(++priceSearchId), text, cursor, rows: matchItemStats(parsed, statCatalogs.get(locale)), filters: [], busy: false, version: 0, panel: null };
  if (!existing) priceSearch = context;
  const league = context.league ?? (settings.leagueMode === 'auto' && detectedLeague ? detectedLeague : settings.league);
  const status = context.status ?? settings.priceCheck.status;
  context.actualLeague = league; context.actualStatus = status;
  const queryKey = JSON.stringify([league, status, settings.priceCheck.maxListings, context.filters, context.sort, context.order]);
  if (queryKey !== context.queryKey) { context.resultQuery = undefined; context.page = 0; context.queryKey = queryKey; }
  const version = ++context.version;
  const outcome = await runPriceCheck({
    marketItem: context.marketItem,
    marketBody: context.marketBody,
    rarity: context.marketOptions?.rarity,
    category: context.marketOptions?.category,
    price: context.marketOptions?.price,
    priceCurrency: context.marketOptions?.price?.currency,
    statMatch: context.marketOptions?.match,
    minStatMatches: context.marketOptions?.minMatches,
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
  if (!context.marketItem && !settingsStore.load().priceCheck.enabled) return { state: 'disabled', ranAt: Date.now() };
  if (outcome.kind === 'ok') {
    const whispers = context.whispers ??= new Map<string, string>();
    for (const listing of outcome.listings) {
      if (!validTradeWhisper(listing.whisper)) continue;
      whispers.delete(listing.id);
      whispers.set(listing.id, listing.whisper);
      offers.rememberListingPreview(listing.whisper, listing.item.tooltip, listing.account?.language);
    }
    while (whispers.size > 500) whispers.delete(whispers.keys().next().value!);
    context.resultQuery = outcome.search;
    context.page = outcome.page;
  }
  const view = toView(outcome);
  if (outcome.kind === 'ok' || outcome.kind === 'no-results') context.actualBaseType = outcome.item.baseType;
  view.league = league; view.favoriteName = context.favoriteName;
  view.page = outcome.kind === 'ok' ? outcome.page : context.page;
  view.pages = outcome.kind === 'ok' ? outcome.pages : 0;
  view.availableListings = outcome.kind === 'ok' ? outcome.available : 0;
  view.sort = context.sort ?? 'price'; view.order = context.order ?? 'asc';
  view.searchVersion = version;
  view.totalMatches = outcome.kind === 'ok' || outcome.kind === 'no-results' ? outcome.total : null;
  if (context.marketItem) {
    view.marketSearch = true;
    view.marketImported = !!context.marketBody;
    view.item ??= { class: '', name: null, baseType: parsed.baseType, rarity: parsed.rarity, ilvl: null, mods: 0, unresolved: 0 };
  } else {
    view.sourceText = validItemText(text)?text:undefined;
    view.sourceItem = sourceItemView(parsed, settings.characterStats);
    if(!settings.showQuestHints)delete view.sourceItem.questHint;
    const dangerMods = dangerousWaystoneMods(parsed, settings.endgame.waystoneRules);
    if (/^(?:путевые камни|путевой камень|waystones?)$/iu.test(parsed.itemClass)) for(const risk of combinedRisks(parsed.mods.map(m=>m.text),settings.endgame.riskCombinations??[]))dangerMods.push(risk.name+' — '+risk.lines.join(' + '));
    if (dangerMods.length) view.sourceItem.dangerMods = dangerMods;
    view.comparisonItem = copiedComparison(parsed, context.rows, context.filters);
  }
  view.characterStats = { ...settings.characterStats };
  view.checkId = context.id; view.modifiers = context.rows; view.selectedStats = context.filters; view.appliedStats = context.filters.length;
  if (context.marketBody) view.appliedStats = context.marketBody.query.stats?.reduce((count, group) =>
    count + (group.disabled ? 0 : group.filters.filter(filter => filter && !filter.disabled).length), 0) ?? 0;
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
    replyTexts: editableReplyTexts(settings.quickReplies),
    characterStats: { ...settings.characterStats },
    appVersion: app.getVersion(), launchWithGame: settings.launchWithGame, gameAutostartAvailable: !!autostartExecutable(),
    showChangelog: app.isPackaged && shouldShowChangelog(app.getVersion(), settings.lastSeenChangelog),
    stashTabs: structuredClone(settings.stashTabs),
    doNotDisturb: settings.doNotDisturb,
    showTradeConversation: settings.showTradeConversation,
    sound: { ...settings.sound },
    windowCorrection: { ...settings.windowCorrection },
    showWindowFrame: settings.showWindowFrame,
    uiLanguage: settings.uiLanguage,
    hotkeys: { ...settings.overlayHotkeys, ...hotkeys.bindings },
    moduleHotkeys: { ...settings.moduleHotkeys },
    gameFiles: { ...settings.gameFiles },
    league: settings.league, leagueMode: settings.leagueMode, detectedLeague,
    manualInstallDir: settings.manual.installDir,
    gameWindow: settings.gameWindow,
    anchor: settings.stashAnchor,
    priceCheckEnabled: settings.priceCheck.enabled,
    showQuestHints: settings.showQuestHints,
    openSettingsHotkey: settings.overlayHotkeys.openSettings,
    openMarketHotkey: settings.overlayHotkeys.openMarket,
    priceCheckHotkey: settings.overlayHotkeys.priceCheck,
    priceMaxListings: settings.priceCheck.maxListings,
    priceStatus: settings.priceCheck.status,
    areaGuide: { ...settings.areaGuide },
    overlayTheme: settings.overlayTheme,
    windowOpacity: settings.windowOpacity,
    farm: { ...settings.farm },
    endgame: settings.endgame,
    pricePlacement: settings.priceCheck.placement,
    panels: { ...settings.panels },
  };
}

let hoveredPriceBusy = false;
let playerCheckBusy = false;

function captureFailure(code: CaptureError): PriceCheckView {
  return { state: 'copy-error', captureError: code, ranAt: Date.now() };
}
function showMarketWindow(): void {
  if (frameEditor) return;
  overlay?.setVisible(true);
  overlay?.send(IpcChannel.marketWindowShow, null);
}

function showMarketFromGame(): void {
  if (currentGameWindow(settingsStore.load()).foreground) showMarketWindow();
}

let equippedCapture: symbol | null = null;

async function priceCheckHovered(): Promise<PriceCheckView> {
  if (frameEditor || hoveredPriceBusy || stashNavigationBusy || playerCheckBusy) return captureFailure('busy');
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
  ipcMain.handle(IpcChannel.farmAction,(event,action)=>{
    if(!companionSender(event.sender)||!farmEnabled||!farm||!action||typeof action!=='object')return false;
    try {const result=farm.action(action,Date.now());if(result)sendFarm();return result;}catch{return false;}
  });
  ipcMain.handle(IpcChannel.farmExport,async(event)=>{
    if(!companionSender(event.sender)||!farm)return false;
    const snapshot=farm.snapshot(100),now=Date.now();
    const visits=[...(snapshot.current?[{...snapshot.current,durationMs:snapshot.current.durationMs+(snapshot.runningSince==null?0:Math.max(0,now-snapshot.runningSince))}]:[]),...snapshot.history];
    const chosen=await dialog.showSaveDialog({title:'Exile Compass — CSV',defaultPath:profile.file('ExileCompass-farm.csv'),filters:[{name:'CSV',extensions:['csv']}]});
    if(chosen.canceled||!chosen.filePath)return false;
    try{fs.writeFileSync(chosen.filePath,farmCsv(visits),'utf8');return true;}catch{return false;}
  });
  ipcMain.handle(IpcChannel.overlayContentVisible, (event, visible: boolean) => {
    if (event.sender === overlay?.window.webContents) overlay.setContentVisible(Boolean(visible));
  });
  ipcMain.handle(IpcChannel.offersShow, () => {
    overlay?.setVisible(true);
    overlay?.send(IpcChannel.offersWindowShow, null);
  });
  ipcMain.handle(IpcChannel.offersGet, () => tradeState());
  ipcMain.handle(IpcChannel.offersPlayerAction, async (event, id: string, action: TradeChatAction) => {
    if (event.sender !== overlay?.window.webContents || typeof id !== 'string' || typeof action !== 'string') return { ok: false, code: 'invalid' };
    const character = offers.playerFor(id);
    if (!character) return { ok: false, code: 'invalid' };
    const request = offers.sentRequest(id);
    if (frameEditor || hoveredPriceBusy || stashNavigationBusy || playerCheckBusy) return { ok: false, code: 'busy' };
    playerCheckBusy = true;
    const resume = priceShortcut.suspend(true);
    try {
      priceInputFocused = false;
      overlay?.setInputFocus(false);
      const settings = settingsStore.load();
      const sender = priceWhisperSender();
      switch (action) {
        case 'repeat':
        case 'thanks':
        case 'wait':
        case 'no': {
          if (!request || !/^[\p{L}\p{N}_-]{1,120}$/u.test(request.recipient)) return { ok: false, code: 'invalid' };
          if (action === 'repeat') return await sender.send(`@${request.recipient} ${request.text}`);
          const language = sellerReplyLanguage(request);
          return await sender.send(tradeReply(request.recipient, request, action, language, settings.quickReplies, language === 'ru' ? '5 мин' : '5 min'));
        }
        default: {
          const language = (buildSnapshot(settings, diag).config?.language ?? activeLang()) === 'ru' ? 'ru' : 'en';
          return action === 'leave' ? await sender.leaveParty(language) : await sender.playerAction(action, character, language);
        }
      }
    } catch { return { ok: false, code: 'error' }; }
    finally { resume(); playerCheckBusy = false; }
  });
  ipcMain.handle(IpcChannel.offersRemove, (event, id: string) => {
    if (event.sender !== overlay?.window.webContents || typeof id !== 'string') return false;
    const removed = offers.remove(id, key => settingsStore.update(settings => {
      settings.deletedSentTradeKeys = [...settings.deletedSentTradeKeys, key].slice(-2000);
    }));
    if (removed) broadcastOffers();
    return removed;
  });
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
  ipcMain.handle(IpcChannel.marketCatalog, (event, locale: Lang, query: string, kind: string) => {
    if (!updateSender(event.sender) || (locale !== 'ru' && locale !== 'en') || typeof query !== 'string' ||
      query.length > 300 || typeof kind !== 'string' || kind.length > 24) throw new Error('Invalid market catalog request');
    return searchMarketCatalog(baseCatalogs.get(locale), statCatalogs.get(locale), query, kind);
  });
  ipcMain.handle(IpcChannel.marketShow, event => {
    if (!updateSender(event.sender)) return;
    if (isSettingsSender(event.sender)) hideSettingsWindow();
    showMarketWindow();
  });
  ipcMain.handle(IpcChannel.atlasInputFocus, (event, focused: boolean) => {
    if (event.sender === overlay?.window.webContents && typeof focused === 'boolean' &&
        (!focused || settingsStore.load().endgame.atlasEnabled)) overlay?.setInputFocus(focused);
  });
  ipcMain.handle(IpcChannel.marketInputFocus, (event, focused: boolean) => {
    if (event.sender === overlay?.window.webContents && typeof focused === 'boolean') {
      if (focused) syncMarketHotkey(false);
      overlay?.setInputFocus(focused);
    }
  });
  ipcMain.handle(IpcChannel.marketSearch, async (event, draft: MarketSearchDraft | { link: string }) => {
    if (event.sender !== overlay?.window.webContents || !draft || typeof draft !== 'object') return { ok: false, code: 'invalid' };
    if (!overlay || !rendererLoadedAt || priceSearch?.busy || hoveredPriceBusy || frameEditor || stashNavigationBusy || playerCheckBusy) return { ok: false, code: 'busy' };
    const context: NonNullable<typeof priceSearch> = { id: String(++priceSearchId), text: '', rows: [], filters: [],
      cursor: screen.getCursorScreenPoint(), busy: true, version: 0, panel: null };
    const previous = priceSearch;
    let importedFields: ImportedMarketFields | undefined;
    try {
      if ('link' in draft) {
        const link = parseMarketLink(draft.link);
        const body = 'body' in link ? link.body : marketQueryBody(await getTradeClient(link.league, link.locale).savedSearch(link.id));
        if (priceSearch !== previous || hoveredPriceBusy || frameEditor || stashNavigationBusy || playerCheckBusy) return { ok: false, code: 'busy' };
        context.marketItem = marketItem(link.locale, body.query.type ?? '');
        context.marketBody = body;
        context.league = link.league;
        context.status = body.query.status.option;
        importedFields = importedMarketFields(body, link.league, statCatalogs.get(link.locale));
      } else {
        if (draft.locale !== 'ru' && draft.locale !== 'en') return { ok: false, code: 'invalid' };
        const leagues = leagueCatalog.get(draft.locale)?.entries ?? bundledLeagues(draft.locale);
        if (draft.league !== undefined && !leagues.some(entry => entry.id === draft.league)) return { ok: false, code: 'invalid' };
        const prepared = prepareMarketSearch(draft, baseCatalogs.get(draft.locale), statCatalogs.get(draft.locale));
        context.marketItem = prepared.item;
        context.rows = prepared.rows;
        context.filters = prepared.filters;
        context.league = draft.league;
        context.status = draft.status;
        context.marketOptions = { rarity: draft.rarity, category: draft.category, price: draft.price, match: draft.match, minMatches: draft.minMatches };
      }
    } catch { return { ok: false, code: 'link' in draft ? 'link' : 'invalid' }; }
    let published = false;
    priceSearch = context;
    try {
      const view = await priceCheckText('', context.cursor, context, false);
      if (priceSearch !== context) return { ok: false, code: 'stale' };
      if (!['ok', 'no-results'].includes(view.state)) return { ok: false, code: view.state };
      overlay.setVisible(true);
      overlay.send(IpcChannel.priceCheckResult, view);
      overlay.setInputFocus(false);
      published = true;
      return { ok: true, code: 'ready', importedFields };
    } catch { return { ok: false, code: 'error' }; }
    finally {
      context.busy = false;
      if (priceSearch === context && !published) priceSearch = previous;
    }
  });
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
  ipcMain.handle(IpcChannel.releaseDownloads, event => { if (!isSettingsSender(event.sender)) throw new Error('Settings window required'); return downloadCounter.check(); });
  ipcMain.handle(IpcChannel.updatesGet, event => { if (!updateSender(event.sender)) throw new Error('Application window required'); return releaseChecker.snapshot(); });
  ipcMain.handle(IpcChannel.updatesCheck, event => { if (!updateSender(event.sender)) throw new Error('Application window required'); return checkAppUpdates(true); });
  ipcMain.handle(IpcChannel.changelogSeen, event => {
    if (!isSettingsSender(event.sender)) return;
    const version = app.getVersion();
    if (shouldShowChangelog(version, settingsStore.load().lastSeenChangelog)) {
      settingsStore.update(settings => { settings.lastSeenChangelog = version; });
    }
  });
  ipcMain.handle(IpcChannel.updatesOpen, async event => {
    if (!updateSender(event.sender) || releaseChecker.snapshot().status !== 'available') throw new Error('No update available');
    await shell.openExternal(RELEASES_PAGE);
  });
  ipcMain.handle(IpcChannel.campaignContributionOpen,async(event,target:unknown)=>{if(!updateSender(event.sender)||(target!=='github'&&target!=='discord'))throw Error('Invalid contribution target');await shell.openExternal(campaignContributionLinks[target]);});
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
    const resume = priceShortcut.suspend(true);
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
  ipcMain.handle(IpcChannel.marketEquippedCancel, event => {
    if (event.sender === overlay?.window.webContents) equippedCapture = null;
  });
  ipcMain.handle(IpcChannel.marketEquippedCapture, async (event, panel: Rect) => {
    if (!overlay || event.sender !== overlay.window.webContents || !validRect(panel) || equippedCapture) return null;
    const request = Symbol();
    equippedCapture = request;
    const enabled = () => equippedCapture === request;
    try {
      overlay.setInputFocus(false);
      await new Promise(resolve => setTimeout(resolve, 3000));
      if (!enabled() || !overlay.isVisible() || frameEditor || hoveredPriceBusy || stashNavigationBusy || playerCheckBusy || priceSearch?.busy) return null;
      const bounds = overlay.window.getContentBounds();
      const cursor = screen.getCursorScreenPoint();
      const x = cursor.x - bounds.x, y = cursor.y - bounds.y;
      if (x >= panel.x && x < panel.x + panel.width && y >= panel.y && y < panel.y + panel.height) return null;
      hoveredPriceBusy = true;
      const resumeShortcut = priceShortcut.suspend();
      const resumeOverlay = overlay.suspendForCapture();
      try {
        const result = await captureHoveredItem(itemCapturePort(enabled));
        if (result.kind !== 'ok' || !enabled()) return null;
        rememberCaptured(result.text);
        const item = parseItemString(result.text);
        return copiedComparison(item, matchItemStats(item, statCatalogs.get(item.locale)));
      } finally {
        resumeOverlay();
        await new Promise(resolve => setTimeout(resolve, 80));
        resumeShortcut();
        hoveredPriceBusy = false;
      }
    } catch { return null; }
    finally { if (enabled()) equippedCapture = null; }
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
    if (!context.marketItem && !settingsStore.load().priceCheck.enabled) return { ok: false, code: 'disabled' };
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
    if (frameEditor || stashNavigationBusy || hoveredPriceBusy || playerCheckBusy) return { ok: false, code: 'busy' };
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
    if (_event.sender!==overlay?.window.webContents&& !isSettingsSender(_event.sender)) return {ok:false,code:'error'};
    if (typeof id !== 'string' || typeof action !== 'string') return { ok: false, code: 'error' };
    if (language !== undefined && !validReplyLanguage(language)) return { ok: false, code: 'error' };
    const result = await offerController.perform(id, action, language);
    if (result.ok) broadcastOffers();
    return result;
  });
  ipcMain.handle(IpcChannel.gameSnapshot, (): GameSnapshot => buildSnapshot(settingsStore.load(), diag));

  let toolCaptureGeneration=0;
  ipcMain.handle(IpcChannel.toolCaptureCancel,async event=>{if(isSettingsSender(event.sender)||event.sender===overlay?.window.webContents){toolCaptureGeneration++;overlay?.send(IpcChannel.captureProgress,{phase:'cancelled'});const deadline=Date.now()+1000;while(relicCapturePending&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,20));}});
  let relicCapturePending = false;
  const captureToolItem = async (sender: unknown, fromCraft = false): Promise<{ ok: true; text: string } | { ok: false; code: CaptureError }> => {
    const generation=toolCaptureGeneration;
    const authorized = () => generation===toolCaptureGeneration && (isSettingsSender(sender) || sender === overlay?.window.webContents);
    const failure = (code: CaptureError) => {
      diag.log('info', fromCraft ? 'craft-capture' : 'relic-capture', code);
      overlay?.send(IpcChannel.captureProgress,code==='disabled'&&generation!==toolCaptureGeneration?{phase:'cancelled'}:{phase:'error',error:code});
      return { ok: false as const, code };
    };
    if (!authorized()) return failure('disabled');
    if (relicCapturePending || trialCapturePending) return failure('busy');
    relicCapturePending = true;
    try {
      if (fromCraft && isSettingsSender(sender)) hideSettingsWindow();
      overlay?.setInputFocus(false);overlay?.setVisible(true);
      for(let seconds=3;seconds>0;seconds--){if(!authorized())return failure('disabled');overlay?.send(IpcChannel.captureProgress,{phase:'countdown',seconds});const deadline=Date.now()+1000;while(authorized()&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,40));}
      overlay?.send(IpcChannel.captureProgress,{phase:'reading'});
      if (!authorized()) return failure('disabled');
      if (!overlay || frameEditor || hoveredPriceBusy || stashNavigationBusy || playerCheckBusy || priceSearch?.busy || equippedCapture) return failure('busy');
      hoveredPriceBusy = true;
      const resumeShortcut = priceShortcut.suspend(true);
      const resumeOverlay = overlay.suspendForCapture();
      try {
        // The native host needs time to hide the WebView and restore the game's hover tooltip.
        await new Promise(resolve => setTimeout(resolve, 160));
        const result = await captureHoveredItem(itemCapturePort(authorized));
        if(result.kind==='ok'){rememberCaptured(result.text);overlay?.send(IpcChannel.captureProgress,{phase:'done'});}
        return result.kind === 'ok' ? { ok: true, text: result.text } : failure(result.code);
      } finally {
        resumeOverlay();
        await new Promise(resolve => setTimeout(resolve, 80));
        resumeShortcut();
        hoveredPriceBusy = false;
      }
    } catch { return failure('input-error'); }
    finally { relicCapturePending = false; }
  };
  let pendingFilterItem:string|null=null;
  ipcMain.handle(IpcChannel.filterItemTake,event=>{if(!isSettingsSender(event.sender))return null;const item=pendingFilterItem;pendingFilterItem=null;return item;});
  ipcMain.handle(IpcChannel.moduleOpen,(event,action:unknown)=>{
    if(!isSettingsSender(event.sender)&&event.sender!==overlay?.window.webContents)return;
    if(action==='settings'){showSettings();return;}
    if(action==='market'){hideSettingsWindow();showMarketWindow();return;}
    if(typeof action==='string'&&moduleActions.includes(action as ModuleAction)){hideSettingsWindow();runModuleShortcut(action as ModuleAction,true);}
  });
  const companionSender=(sender:unknown)=>isSettingsSender(sender)||sender===overlay?.window.webContents;
  ipcMain.handle(IpcChannel.templeProject,(event,plan:TemplePlan,candidate?:unknown)=>{
    if(!companionSender(event.sender)||!validTemple(plan)||!plan.scan||(candidate!==undefined&&(typeof candidate!=='string'||!Object.hasOwn(templeRooms,candidate))))throw Error('Invalid temple projection');
    hideSettingsWindow();overlay?.setInputFocus(false);overlay?.setVisible(true);overlay?.send(IpcChannel.templeProject,{plan,candidate});
  });
  ipcMain.handle(IpcChannel.templeExport,async(event,document:TempleDocument)=>{
    if(!companionSender(event.sender))throw Error('Unauthorized');const text=JSON.stringify(document);if(Buffer.byteLength(text)>128000)throw Error('Temple too large');const clean=parseTempleDocument(text);const chosen=await dialog.showOpenDialog({title:activeLang()==='ru'?'Куда сохранить план храма':'Choose temple export folder',properties:['openDirectory']});if(chosen.canceled||!chosen.filePaths[0])return null;const file=path.join(chosen.filePaths[0],`ExileCompass-Temple-${Date.now()}-${randomUUID().slice(0,8)}.json`);fs.writeFileSync(file,JSON.stringify(templeDocument(clean.plan,clean.name),null,2),{flag:'wx'});return file;
  });
  ipcMain.handle(IpcChannel.companionGet,event=>{if(!companionSender(event.sender))throw Error('Unauthorized');return companionStore.load();});
  ipcMain.handle(IpcChannel.companionChange,(event,command:CompanionCommand)=>{if(!companionSender(event.sender)||!command||typeof command!=='object')throw Error('Unauthorized');const s=changeCompanion(companionStore.load(),command,randomUUID());saveCompanion(s);return s;});
  ipcMain.handle(IpcChannel.companionLayoutApply,(event,id:string)=>{
    if(!companionSender(event.sender))throw Error('Unauthorized');const layout=companionStore.load().layouts.find(l=>l.id===id);if(!layout)throw Error('Missing layout');
    settingsStore.update(s=>{s.panels=structuredClone(layout.panels);});const data=companionStore.load();data.activeLayout=id;saveCompanion(data);overlay?.send(IpcChannel.companionLayout,layout);
  });
  ipcMain.handle(IpcChannel.companionSale,(event,id:string,price?:{amount:number;currency:string})=>{
    if(!companionSender(event.sender)||typeof id!=='string'||(price&&(!Number.isFinite(price.amount)||price.amount<0||price.amount>1e12||!currencyCatalog.entries.some(c=>c.id===price.currency))))return false;
    const offer=offers.get(id)??offers.snapshot().history.find(o=>o.id===id);if(!offer)return false;
    const s=companionStore.load();const category=baseCatalogs.get(offer.requestLanguage==='ru'?'ru':offer.requestLanguage==='en'?'en':activeLang()).groups?.find(g=>g.types.some(type=>offer.item.endsWith(type)))?.id??'other';
    if(addConfirmedSale(s,offer,randomUUID(),Date.now(),category,price))saveCompanion(s);if(offers.get(id)){offers.close(id,'sold',Date.now());broadcastOffers();}return true;
  });
  ipcMain.handle(IpcChannel.companionTransfer,async(event,target:string,text:unknown)=>{
    if(!companionSender(event.sender)||!['price','inventory','crafting','filter'].includes(target)||!validItemText(text))throw Error('Invalid item');
    rememberCaptured(text);
    if(target==='price'){if(!settingsStore.load().priceCheck.enabled)throw Error('Disabled');if(hoveredPriceBusy||priceSearch?.busy||frameEditor)throw Error('Busy');hideSettingsWindow();overlay?.setVisible(true);await priceCheckText(text);return;}
    if(target==='filter'){
      pendingFilterItem=text;
      showSettings();const win=openSettingsWindow();const send=()=>{win.webContents.send(IpcChannel.moduleShortcut,'filter');win.webContents.send(IpcChannel.companionItem,{target,text});};
      if(win.webContents.isLoading())win.webContents.once('did-finish-load',send);else send();return;
    }
    hideSettingsWindow();overlay?.setVisible(true);overlay?.send(IpcChannel.companionItem,{target,text});
  });
  ipcMain.handle(IpcChannel.emotionsSave, (event, owned:unknown) => {
    if ((!isSettingsSender(event.sender) && event.sender !== overlay?.window.webContents) || !validEmotionInventory(owned)) throw new Error('Invalid emotion inventory');
    settingsStore.update(current=>{current.endgame.instillingOwned={...owned};});
  });
  let ritualBusy=false;
  const ritualPrices=new Map<string,RitualQuote>();
  ipcMain.handle(IpcChannel.ritualPrice, async (event,text:unknown):Promise<RitualQuote> => {
    if(event.sender !== overlay?.window.webContents || typeof text!=='string' || text.length>24000 || ritualBusy) return {ok:false,code:'unavailable'};
    const item=parseItemString(text),settings=settingsStore.load();
    if(!['currency','unique','gem','normal'].includes(normalizeRarity(item.rarity)))return {ok:false,code:'equipment'};
    const league=settings.leagueMode==='auto'&&detectedLeague?detectedLeague:settings.league;
    const key=JSON.stringify([text,league]);const cached=ritualPrices.get(key);if(cached?.ok&&Date.now()-cached.checkedAt<60000)return cached;
    ritualBusy=true;
    try {
      const result=await runPriceCheck({client:getTradeClient(league,item.locale),readClipboard:()=>text,now:()=>Date.now(),maxListings:10,status:'online',catalog:baseCatalogs.get(item.locale)});
      if(result.kind==='rate-limited')return {ok:false,code:'rate-limited',retryAfterMs:result.retryAfterMs};
      if(result.kind!=='ok')return {ok:false,code:result.kind==='no-results'?'no-results':'unavailable'};
      const quote:RitualQuote={ok:true,prices:result.summaries.flatMap(p=>p.stats.median===null?[]:[{currency:p.currency,amount:p.stats.median,count:p.stats.count}]),checkedAt:Date.now(),league};
      ritualPrices.set(key,quote);if(ritualPrices.size>50)ritualPrices.delete(ritualPrices.keys().next().value!);return quote;
    } catch {return {ok:false,code:'unavailable'};}finally{ritualBusy=false;}
  });
  ipcMain.handle(IpcChannel.ritualCapture, async event => {
    if(event.sender!==overlay?.window.webContents)return {ok:false,code:'disabled'};
    const result=await captureToolItem(event.sender,true);if(!result.ok)return result;
    let tribute:number|null=null;
    const target=itemCapturePort(()=>true).target();
    if(target&&overlay){const resume=overlay.suspendForCapture();try{
      const script=path.join(app.getAppPath().replace(/\.asar$/i,'.asar.unpacked'),'assets','farm-pause-reader.ps1');
      tribute=readTribute(await readAtlasScreen(script,target.processId,target.bounds,target.cursor));
    }finally{resume();}}
    return {...result,tribute};
  });
  ipcMain.handle(IpcChannel.utilityShow, (event, name: unknown) => {
    if (!isSettingsSender(event.sender) || !['inventory', 'instilling', 'ritual', 'quick', 'history', 'gear', 'layouts', 'sales', 'stashSearch', 'expedition', 'temple'].includes(String(name))) return;
    hideSettingsWindow(); overlay?.setVisible(true); overlay?.send(IpcChannel.utilityShow, name);
  });
  ipcMain.handle(IpcChannel.craftCapture, event => captureToolItem(event.sender, true));
  ipcMain.handle(IpcChannel.relicCapture, async event => {
    const result = await captureToolItem(event.sender);
    return result.ok ? result.text : null;
  });
  let filterSaving = false;
  ipcMain.handle(IpcChannel.filterPreset, async (event, id: unknown) => {
    if (!isSettingsSender(event.sender)) throw new Error('Settings only');
    return loadFilterPreset(id);
  });
  ipcMain.handle(IpcChannel.filterSourceOpen,async (event,provider:unknown)=>{if(!isSettingsSender(event.sender))throw Error('Settings only');if(provider!==undefined&&provider!=='neversink'&&provider!=='path-of-filter')throw Error('Unknown filter provider');await shell.openExternal(provider==='path-of-filter'?pathOfFilterRepository:neverSinkRepository);});
  ipcMain.handle(IpcChannel.filterRecentList,event=>{if(!isSettingsSender(event.sender))throw Error('Settings only');return recentFilterStore.list(defaultFilterDirectory(app.getPath('documents')));});
  ipcMain.handle(IpcChannel.filterRecentOpen,(event,id:unknown)=>{if(!isSettingsSender(event.sender))throw Error('Settings only');return recentFilterStore.open(id,defaultFilterDirectory(app.getPath('documents')));});
  ipcMain.handle(IpcChannel.filterSave, async (event, text: unknown, sounds?: import('../core/features/loot-filter').LootFilterAudioAsset[], suffix?:string) => {
    if (!isSettingsSender(event.sender) || filterSaving || typeof text !== 'string' || Buffer.byteLength(text, 'utf8') > 2_000_000) throw new Error('Invalid filter');
    filterFileName(suffix??'');
    filterSaving = true;
    try {
      const defaultPath = defaultFilterDirectory(app.getPath('documents'));
      const result = await dialog.showOpenDialog({ title: activeLang() === 'ru' ? 'Сохранить фильтр: выберите папку' : 'Save filter: choose a folder', defaultPath, properties: ['openDirectory'] });
      if (result.canceled || !result.filePaths[0]) return null;
      const saved=saveLootFilter(result.filePaths[0], text, sounds, suffix);
      try{recentFilterStore.remember(saved.file);}catch{diag.log('warn','filter-recent','Не удалось обновить список недавних фильтров');}
      return saved;
    } finally { filterSaving = false; }
  });
  ipcMain.handle(IpcChannel.craftingShow, event => {
    if (!isSettingsSender(event.sender)) return;
    overlay?.send(IpcChannel.craftingShow, null);
    hideSettingsWindow();
    overlay?.setVisible(true);
  });
  let chaosScanning = false;
  ipcMain.handle(IpcChannel.chaosShow, event => {
    if (!isSettingsSender(event.sender)) return;
    overlay?.send(IpcChannel.chaosShow, null);
    hideSettingsWindow();
    overlay?.setVisible(true);
  });
  ipcMain.handle(IpcChannel.chaosScan, async event => {
    if(event.sender!==overlay?.window.webContents||chaosScanning||trialCapturePending||relicCapturePending)return[];
    chaosScanning=true;trialCapturePending=true;const generation=toolCaptureGeneration;
    try{return await scanChaosOptions({hideSettings:()=>()=>{},showOverlay:visible=>{overlay?.setInputFocus(false);overlay?.setVisible(visible);},progress:state=>overlay?.send(IpcChannel.captureProgress,{...state,kind:'chaos'}),authorized:()=>generation===toolCaptureGeneration&&event.sender===overlay?.window.webContents,capture:async()=>{const target=itemCapturePort(()=>true).target();if(!target)throw Error('Game must be active');const script=path.join(app.getAppPath().replace(/\.asar$/i,'.asar.unpacked'),'assets','farm-pause-reader.ps1');const lines=await readAtlasScreen(script,target.processId,target.bounds,target.cursor);const current=itemCapturePort(()=>true).target();if(!current||current.identity!==target.identity)throw Error('Game changed');return lines;}});}catch{return[];}finally{chaosScanning=false;trialCapturePending=false;}
  });
  ipcMain.handle(IpcChannel.trialShow, (event, rooms) => {
    if (!isSettingsSender(event.sender) || !validEndgame({ waystoneRules: '', trialRooms: rooms }) || !rooms.length) return;
    overlay?.send(IpcChannel.trialPlan, rooms);
    hideSettingsWindow();
    overlay?.setVisible(true);
  });
  ipcMain.handle(IpcChannel.trialMapWatch,(event,enabled)=>{
    if(event.sender!==overlay?.window.webContents||typeof enabled!=='boolean')return;
    trialMapWatch=enabled;sendTrialMapVisibility(false);pollTrialAutoOpen();
  });
  const campaignSampleLocation=new CampaignSampleLocation(name=>profile.file(name));
  const campaignSamples=new CampaignSampleStore(()=>campaignSampleLocation.directory());
  ipcMain.handle(IpcChannel.campaignMosaicSave,(event,sampleId:string,mosaic:import('../core/features/campaign-mosaic').CampaignMosaic)=>{if(!isSettingsSender(event.sender))throw Error('Settings only');try{return campaignSamples.saveMosaic(sampleId,mosaic);}catch(error){diag.log('warn','campaign-mosaic',String(error).slice(0,350));throw error;}});
  ipcMain.handle(IpcChannel.campaignSampleReplay,async(event,sampleId:string)=>{if(!isSettingsSender(event.sender))throw Error('Settings only');const sample=campaignSamples.readSample(sampleId);const root=app.getAppPath().replace(/\.asar$/i,'.asar.unpacked');const image=await savedCampaignPreview(path.join(root,'assets','campaign-sample-preview.ps1'),sample.file);return{image,sample};});
  const campaignMapLibrary=new CampaignMapLibrary(()=>profile.file('campaign-layouts'));
  const isCampaignReader=(sender:unknown)=>isSettingsSender(sender)||sender===overlay?.window.webContents;
  ipcMain.handle(IpcChannel.campaignMapList,event=>{if(!isCampaignReader(event.sender))throw Error('Overlay/settings only');return[...campaignSamples.savedMaps(),...campaignMapLibrary.list().map(entry=>({...entry,id:'layout:'+entry.id,kind:'layout' as const}))];});
  ipcMain.handle(IpcChannel.campaignMapRead,(event,id:string)=>{if(!isCampaignReader(event.sender)||typeof id!=='string')throw Error('Invalid map');if(id.startsWith('sample:'))return campaignSamples.loadMosaic(id.slice(7));if(id.startsWith('layout:'))return documentMosaic(campaignMapLibrary.read(id.slice(7)),id.slice(7));throw Error('Invalid map');});
  ipcMain.handle(IpcChannel.campaignLayoutSave,(event,document:import('../core/features/campaign-map-document').CampaignMapDocument,id?:string)=>{if(!isSettingsSender(event.sender))throw Error('Settings only');return campaignMapLibrary.save(document,id);});
  ipcMain.handle(IpcChannel.campaignLayoutList,event=>{if(!isSettingsSender(event.sender))throw Error('Settings only');return campaignMapLibrary.list();});
  ipcMain.handle(IpcChannel.campaignLayoutRead,(event,id:string)=>{if(!isSettingsSender(event.sender))throw Error('Settings only');return campaignMapLibrary.read(id);});
  ipcMain.handle(IpcChannel.campaignLayoutShow,(event,id:string)=>{if(!isSettingsSender(event.sender))throw Error('Settings only');const mosaic=documentMosaic(campaignMapLibrary.read(id),id);hideSettingsWindow();overlay?.setInputFocus(false);overlay?.setVisible(true);overlay?.send(IpcChannel.campaignMosaicChanged,mosaic);});
  ipcMain.handle(IpcChannel.campaignLayoutExport,async(event,document:import('../core/features/campaign-map-document').CampaignMapDocument)=>{if(!isSettingsSender(event.sender)||!validCampaignMapDocument(document))throw Error('Invalid map document');const body=JSON.stringify(campaignMapDocument(documentMosaic(document,'export')),null,2);if(Buffer.byteLength(body)>8000000)throw Error('Map too large');const chosen=await dialog.showOpenDialog({title:activeLang()==='ru'?'Куда сохранить схему карты':'Choose map export folder',properties:['openDirectory']});if(chosen.canceled||!chosen.filePaths[0])return null;const file=path.join(chosen.filePaths[0],`ExileCompass-${document.areaId}-${Date.now()}-${randomUUID().slice(0,8)}.json`);fs.writeFileSync(file,body,{flag:'wx'});return file;});
  ipcMain.handle(IpcChannel.campaignOffsetsGet,(event,id:string)=>{if(!isSettingsSender(event.sender))throw Error('Settings only');return campaignSamples.offsets(id);});
  ipcMain.handle(IpcChannel.campaignOffsetsSave,(event,id:string,offsets:import('../core/features/campaign-map-document').FragmentOffsets)=>{if(!isSettingsSender(event.sender))throw Error('Settings only');return campaignSamples.saveOffsets(id,offsets);});
  ipcMain.handle(IpcChannel.campaignMarkersGet,(event,sampleId:string)=>{if(!isSettingsSender(event.sender))throw Error('Settings only');return campaignSamples.markers(sampleId);});
  ipcMain.handle(IpcChannel.campaignMarkersSave,(event,sampleId:string,markers:import('../core/features/campaign-markers').CampaignMarker[])=>{if(!isSettingsSender(event.sender))throw Error('Settings only');return campaignSamples.saveMarkers(sampleId,markers);});
  ipcMain.handle(IpcChannel.campaignMosaicShow,(event,sampleId:string)=>{if(!isSettingsSender(event.sender))throw Error('Settings only');const mosaic=campaignSamples.loadMosaic(sampleId);if(!mosaic.fragments.length)throw Error('Empty campaign map');hideSettingsWindow();overlay?.setInputFocus(false);overlay?.setVisible(true);overlay?.send(IpcChannel.campaignMosaicChanged,mosaic);});
  ipcMain.handle(IpcChannel.campaignMosaicRestore,async(event,sampleId:string,colors:{boundary:number[];frontier:number[]})=>{if(!isSettingsSender(event.sender)||!colors||![colors.boundary,colors.frontier].every(c=>Array.isArray(c)&&c.length===3&&c.every(n=>Number.isInteger(n)&&n>=0&&n<=255)))throw Error('Invalid restoration');return restoreCampaignMosaic(campaignSamples,sampleId,colors,async file=>{try{return decodeMapPreview('data:image/png;base64,'+readCampaignSampleFile(file).toString('base64'));}catch{return decodeMapPreview(await savedCampaignPreview(path.join(app.getAppPath().replace(/\.asar$/i,'.asar.unpacked'),'assets','campaign-sample-preview.ps1'),file));}});});
  ipcMain.handle(IpcChannel.campaignSampleDirectory,async(event,reset:boolean)=>{if(!isSettingsSender(event.sender))throw Error('Settings only');if(collectingFrame||trialCapturePending)throw Error('Capture busy');let directory:string|null=null;if(!reset){const result=await dialog.showOpenDialog({title:activeLang()==='ru'?'Папка образцов миникарты':'Minimap sample folder',defaultPath:campaignSampleLocation.directory(),properties:['openDirectory']});if(result.canceled||!result.filePaths[0])return null;directory=path.basename(result.filePaths[0]).toLowerCase()==='campaign-map-samples'?result.filePaths[0]:path.join(result.filePaths[0],'campaign-map-samples');}campaignCollection=null;campaignSampleLocation.set(directory);return campaignSamples.info();});
  ipcMain.handle(IpcChannel.campaignSampleInfo,event=>{if(!isSettingsSender(event.sender))throw Error('Settings only');const info=campaignSamples.info(),bounds=createGameWindowReader()().bounds;return{...info,area:resolveCampaignArea(info.area,bounds??{width:1920,height:1080})};});
  type CollectRequest={areaId:string;area:TrialCaptureArea;save:true;note:string;colors:{boundary:number[];frontier:number[]}};
  let campaignCollection:{sender:BrowserWindow['webContents'];request:CollectRequest}|null=null,collectingFrame=false;
  const captureCampaign=async(event:{sender:unknown},request:unknown,fromShortcut=false,continuous=false)=>{
    if(!isSettingsSender(event.sender)||process.platform!=='win32')return{error:'unavailable'};
    if(trialCapturePending||relicCapturePending)return{error:'busy'};
    if(!request||typeof request!=='object')return{error:'invalid-request'};
    const r={...(request as {areaId:string;area?:TrialCaptureArea;save:boolean;note:string;colors?:{boundary:number[];frontier:number[]}})};const lease=campaignCollection;
    if(typeof r.areaId!=='string'||!Object.hasOwn(campaignGuide,r.areaId)||typeof r.save!=='boolean'||typeof r.note!=='string'||r.note.length>300)return{error:'invalid-request'};
    let area:TrialCaptureArea|undefined;try{area=optionalTrialCaptureArea(r.area);}catch{return{error:'invalid-request'};}
    if(r.save&&!area)area=automaticCampaignArea();
    trialCapturePending=true;const generation=toolCaptureGeneration;let capturedBounds:{width:number;height:number}|undefined;let failure='capture';let saving=false;let instanceKey:string|undefined;let temporary:string|undefined;let originalFile:string|undefined;
    try{
      if(continuous&&!createGameWindowReader()().foreground)return{error:'focus'};
      if(r.save){const directory=campaignSampleLocation.directory();fs.mkdirSync(directory,{recursive:true});temporary=fs.mkdtempSync(path.join(directory,'.capture-'));originalFile=path.join(temporary,'sample.png');}
      const reportError=(error:unknown)=>{const message=error instanceof Error?error.message:String(error);if(!continuous)diag.log('warn','campaign-samples',message.slice(0,350));if(message==='MINIMAP_HIDDEN')failure='minimap-hidden';else if(message==='COLLECTION_STOPPED')failure='cancelled';else if(message==='NO_GAME')failure='no-game';else if(message==='FOCUS'||message.includes('EXILE_CAPTURE_GAME_FOCUS'))failure='focus';else if(message==='Area changed')failure='area-mismatch';else if(message==='Target changed')failure='target';else if(message.includes('capture area'))failure='region';else if(message.includes('MAXBUFFER')||message.includes('maxBuffer'))failure=r.save?'image-too-large':'preview-too-large';};
      const takeFrame=async()=>{
          const game=createGameWindowReader()();if(!game.bounds||!game.processId)throw Error('NO_GAME');if(!game.foreground)throw Error('FOCUS');
          for(const raw of tradeLog.recentLines())observeCampaignInstance(raw);
          const observed=areaProgress.area?.pid===game.processId?areaProgress.area.id:undefined;
          if(continuous&&observed&&Object.hasOwn(campaignGuide,observed))r.areaId=observed;
          if(campaignFallbackInstance?.pid!==game.processId||campaignFallbackInstance.areaId!==r.areaId)campaignFallbackInstance={pid:game.processId,areaId:r.areaId,key:randomUUID()};
          instanceKey=campaignInstance?.pid===game.processId&&campaignInstance.areaId===r.areaId?campaignInstance.key:campaignFallbackInstance.key;
          if(r.save&&observed&&observed!==r.areaId)throw Error('Area changed');
          capturedBounds={width:game.bounds.width,height:game.bounds.height};if(r.save)area=resolveCampaignArea(area,capturedBounds);
          const root=app.getAppPath().replace(/\.asar$/i,'.asar.unpacked');
          const image=await captureTrialScreen(path.join(root,'assets','trial-screen.ps1'),game.processId,trialCaptureBounds(game.bounds,area),false,{maxWidth:1000,maxHeight:700,outputPath:originalFile});
          const current=createGameWindowReader()();if(current.processId!==game.processId||!current.foreground||generation!==toolCaptureGeneration)throw Error('Target changed');
          if(r.save&&observed&&(areaProgress.area?.id!==observed||(campaignInstance?.pid===game.processId&&campaignInstance.areaId===r.areaId&&campaignInstance.key!==instanceKey)))throw Error('Area changed');if(continuous){if(campaignCollection!==lease)throw Error('COLLECTION_STOPPED');if(!visibleMinimap(decodeMapPreview(image),r.colors!))throw Error('MINIMAP_HIDDEN');}return image;
      };
      const image=continuous?await takeFrame():await trialCaptureSession({
        hideSettings:fromShortcut?()=>()=>{}:hideSettingsForStashFrame,
        showOverlay:visible=>{overlay?.setInputFocus(false);overlay?.setVisible(visible);},
        progress:state=>overlay?.send(IpcChannel.captureProgress,{...state,kind:'campaign'}),
        authorized:()=>generation===toolCaptureGeneration&&isSettingsSender(event.sender),onError:reportError,capture:takeFrame,
      });
      if(image===''||generation!==toolCaptureGeneration||(continuous&&campaignCollection!==lease))return{error:'cancelled'};
      if(!image||!capturedBounds)return{error:failure};
      saving=r.save;
      return{image,...(r.save?{sample:campaignSamples.save(readCampaignSampleFile(originalFile!),{areaId:r.areaId,instanceKey,appVersion:app.getVersion(),bounds:capturedBounds,captureArea:area!,note:r.note})}:{})};
    }catch(error){const message=error instanceof Error?error.message:String(error);if(message==='MINIMAP_HIDDEN')failure='minimap-hidden';else if(message==='COLLECTION_STOPPED')failure='cancelled';else if(message==='FOCUS')failure='focus';else if(message==='NO_GAME')failure='no-game';else if(message==='Target changed')failure='target';else if(message==='Area changed')failure='area-mismatch';else if(message.includes('EXILE_CAPTURE_GAME_FOCUS'))failure='focus';if(!continuous||!['MINIMAP_HIDDEN','COLLECTION_STOPPED','FOCUS','NO_GAME'].includes(message))diag.log('warn','campaign-samples',String(error).slice(0,350));return{error:saving?(String(error).includes('Sample limit')?'limit':String(error).includes('image too large')?'image-too-large':'storage'):failure};}finally{try{if(originalFile&&fs.existsSync(originalFile))fs.unlinkSync(originalFile);if(temporary&&fs.existsSync(temporary))fs.rmdirSync(temporary);}catch{diag.log('warn','campaign-samples','Temporary image cleanup failed');}finally{trialCapturePending=false;}}
  };
  ipcMain.handle(IpcChannel.campaignSampleCapture,(event,request)=>captureCampaign(event,request));
  ipcMain.handle(IpcChannel.campaignCollectStart,(event,raw:unknown)=>{
    if(!isSettingsSender(event.sender)||process.platform!=='win32'||!raw||typeof raw!=='object')return false;
    const r=raw as CollectRequest;let region:TrialCaptureArea|undefined;try{region=optionalTrialCaptureArea(r.area);}catch{return false;}
    if(!region||r.save!==true||typeof r.areaId!=='string'||!Object.hasOwn(campaignGuide,r.areaId)||typeof r.note!=='string'||r.note.length>300||!r.colors||!['boundary','frontier'].every(key=>{const values=r.colors[key as keyof typeof r.colors];return Array.isArray(values)&&values.length===3&&values.every(n=>Number.isInteger(n)&&n>=0&&n<=255);}))return false;
    const game=createGameWindowReader()();if(!game.bounds)return false;region=resolveCampaignArea(region,game.bounds);const bounds=trialCaptureBounds(game.bounds,region);if(bounds.width/bounds.height<.6||bounds.width/bounds.height>1.8)return false;
    campaignFallbackInstance=undefined;campaignCollection={sender:event.sender,request:{areaId:r.areaId,area:region,save:true,note:r.note,colors:JSON.parse(JSON.stringify(r.colors))}};hideSettingsWindow();return true;
  });
  ipcMain.handle(IpcChannel.campaignCollectStop,event=>{if(isSettingsSender(event.sender)){campaignCollection=null;if(collectingFrame)toolCaptureGeneration++;}});
  ipcMain.handle(IpcChannel.campaignCollectFrame,async event=>{
    const lease=campaignCollection;if(!lease||lease.sender!==event.sender||!isSettingsSender(event.sender))return{error:'cancelled'};
    if(collectingFrame||trialCapturePending||relicCapturePending)return{error:'busy'};
    collectingFrame=true;try{return await captureCampaign(event,lease.request,true,true);}finally{collectingFrame=false;}
  });

  let campaignArmed:{sender:BrowserWindow['webContents'];request:{areaId:string;area:TrialCaptureArea;save:true;note:string}}|null=null;
  ipcMain.handle(IpcChannel.campaignSampleArm,(event,raw:unknown)=>{
    if(!isSettingsSender(event.sender))return false;
    if(raw===null){campaignArmed=null;return true;}
    if(!raw||typeof raw!=='object')return false;
    const r=raw as {areaId:string;area:TrialCaptureArea;save:true;note:string};
    let region:TrialCaptureArea|undefined;try{region=optionalTrialCaptureArea(r.area);}catch{return false;}
    if(!region||r.save!==true||typeof r.areaId!=='string'||!Object.hasOwn(campaignGuide,r.areaId)||typeof r.note!=='string'||r.note.length>300)return false;
    campaignArmed={sender:event.sender,request:{areaId:r.areaId,area:region,save:true,note:r.note}};return true;
  });
  campaignShortcutHandler=async()=>{
    const armed=campaignArmed;if(!armed||!isSettingsSender(armed.sender)){showSettings();return;}
    if(trialCapturePending||relicCapturePending)return;
    hideSettingsWindow();const result=await captureCampaign({sender:armed.sender},armed.request,true);
    if(isSettingsSender(armed.sender))armed.sender.send(IpcChannel.campaignSampleResult,result);
  };
  ipcMain.handle(IpcChannel.trialScreen, async (event,rawArea?:unknown,kind?:unknown) => {
    if(kind!==undefined&&kind!=='temple')return null;
    const allowed=()=>isSettingsSender(event.sender)||(kind==='temple'&&event.sender===overlay?.window.webContents);
    let area:TrialCaptureArea|undefined;
    try{area=optionalTrialCaptureArea(rawArea);}catch{return null;}
    if (!allowed() || process.platform !== 'win32' || trialCapturePending) return null;
    if(relicCapturePending)return null;
    trialCapturePending = true;
    const generation=toolCaptureGeneration;
    try {
      return await trialCaptureSession({
        hideSettings:hideSettingsForStashFrame,
        showOverlay:visible=>{overlay?.setInputFocus(false);overlay?.setVisible(visible);},
        progress:state=>overlay?.send(IpcChannel.captureProgress,kind==='temple'?{...state,kind:'temple'}:state),
        authorized:()=>generation===toolCaptureGeneration&&allowed(),
        capture:async()=>{
          const game=createGameWindowReader()();
          if(!game.foreground||!game.bounds||!game.processId)throw Error('Game must be foreground');
          const root=app.getAppPath().replace(/\.asar$/i,'.asar.unpacked');
          return captureTrialScreen(path.join(root,'assets','trial-screen.ps1'),game.processId,trialCaptureBounds(game.bounds,area));
        },
      });
    } finally { trialCapturePending=false; }
  });
  ipcMain.handle(IpcChannel.settingsGet, () => settingsView());
  const rewardOverrides=new CampaignRewardOverrides(()=>profile.file('campaign-rewards.json'));
  const campaignRewardsView=()=>{
    const pid=settingsStore.load().gameFiles.readLog?createGameWindowReader()().processId:undefined;
    const character=pid===undefined?undefined:rewardHistory.currentCharacter(pid),context=character?'character:'+character:'profile';
    const area=pid===undefined?undefined:rewardScanPending?(areaProgress.area?.pid===pid?areaProgress.area.id:undefined):rewardHistory.currentArea(pid);
    const view=campaignRewardStatus(area,key=>pid!==undefined&&!rewardScanPending&&rewardHistory.received(pid,key));
    return{...view,character:character??null,context,confirmed:rewardOverrides.resolve(context,view.confirmed)};
  };
  ipcMain.handle(IpcChannel.campaignRewards,event=>{if(!isSettingsSender(event.sender))throw Error('Settings only');return campaignRewardsView();});
  ipcMain.handle(IpcChannel.campaignRewardConfirm,(event,id:string,received:boolean,context:string)=>{if(!isSettingsSender(event.sender))throw Error('Settings only');const current=campaignRewardsView();if(context!==current.context)throw Error('Character changed');rewardOverrides.set(context,id,received);return campaignRewardsView();});

  ipcMain.handle(IpcChannel.settingsUpdate, async (_event, patch: SettingsPatch) => {
    const replyTexts = patch?.replyTexts;
    if (replyTexts !== undefined && !validReplyTexts(replyTexts)) throw new Error('Invalid trade message templates');
    if (!isSettingsSender(_event.sender)) throw new Error('Settings only');
    if (patch.anchor !== undefined && patch.anchor !== null && !validTabProfile({ name: 'default', kind: 'normal', anchor: patch.anchor })) throw new Error('Invalid default stash frame');
    if ('gameWindow' in patch && patch.gameWindow !== null && !validRect(patch.gameWindow)) throw new Error('Invalid game window rectangle');
    if (patch.windowCorrection && !Object.values(patch.windowCorrection).every(value => Number.isFinite(value) && Math.abs(value) <= 10000)) throw new Error('Invalid window correction');
    if (patch.windowCorrection && !['x', 'y', 'width', 'height'].every(key => key in patch.windowCorrection!)) throw new Error('Incomplete window correction');
    if (patch.stashTabs !== undefined && (!Array.isArray(patch.stashTabs) || patch.stashTabs.length > 100 || !patch.stashTabs.every(validTabProfile) || new Set(patch.stashTabs.map(tab => tab.name.trim())).size !== patch.stashTabs.length)) throw new Error('Invalid stash profiles');
    if (patch.sound && ((patch.sound.custom!==undefined&&!validNotificationAsset(patch.sound.custom))||(patch.sound.preset==='custom'&&!validNotificationAsset(patch.sound.custom))||typeof patch.sound.enabled !== 'boolean' || !Number.isFinite(patch.sound.volume) || patch.sound.volume < 0 || patch.sound.volume > 1 || (patch.sound.preset !== undefined && !validNotificationSound(patch.sound.preset)))) throw new Error('Invalid sound settings');
    stashNavigator?.disarm();
    const previous = settingsStore.load();
    const previousManualDir = previous.manual.installDir;
    if (patch.characterStats !== undefined && !validCharacterStats(patch.characterStats)) throw new Error('Invalid character stats');
    if (patch.launchWithGame !== undefined && typeof patch.launchWithGame !== 'boolean') throw new Error('Invalid game autostart setting');
    if (patch.priceCheckEnabled !== undefined && typeof patch.priceCheckEnabled !== 'boolean') throw new Error('Invalid price check toggle');
    if (patch.priceMaxListings !== undefined && (!Number.isInteger(patch.priceMaxListings) || patch.priceMaxListings < 1 || patch.priceMaxListings > 10)) throw new Error('Invalid listing count');
    if (patch.priceStatus !== undefined && !['online', 'any', 'onlineleague'].includes(patch.priceStatus)) throw new Error('Invalid seller status');
    if (patch.overlayTheme !== undefined && patch.overlayTheme !== 'ornate' && patch.overlayTheme !== 'simple') throw new Error('Invalid overlay theme');
    if (patch.windowOpacity !== undefined && (!Number.isInteger(patch.windowOpacity) || patch.windowOpacity < 30 || patch.windowOpacity > 100)) throw new Error('Invalid window opacity');
    if (patch.endgame !== undefined && !validEndgame(patch.endgame)) throw new Error('Invalid endgame settings');
    if (patch.farm !== undefined && !validFarmSettings(patch.farm)) throw new Error('Invalid farm settings');
    if (patch.areaGuide !== undefined && !validAreaGuide(patch.areaGuide)) throw new Error('Invalid area guide settings');
    if (patch.pricePlacement !== undefined && !['center', 'cursor'].includes(patch.pricePlacement)) throw new Error('Invalid price placement');
    const pricePair = parseKeyPair(patch.priceCheckHotkey ?? previous.overlayHotkeys.priceCheck);
    const settingsHotkey = normalizeAccelerator(patch.openSettingsHotkey ?? previous.overlayHotkeys.openSettings);
    const marketHotkey = normalizeAccelerator(patch.openMarketHotkey ?? previous.overlayHotkeys.openMarket);
    if (!settingsHotkey || !marketHotkey) throw new Error('Invalid overlay hotkey');
    const pairSignature = (raw: string) => raw.replace('CommandOrControl', 'Ctrl').toLowerCase().split('+').sort().join('+');
    if (!pricePair || new Set([pricePair.join('+'), settingsHotkey, marketHotkey].map(pairSignature)).size !== 3) throw new Error('Overlay hotkeys must be different');
    const priceHotkey = pricePair.join('+');
    const moduleHotkeys = normalizeModuleHotkeys(patch.moduleHotkeys ?? previous.moduleHotkeys);
    if(moduleHotkeys.campaignCapture&&!parseKeyPair(moduleHotkeys.campaignCapture))throw Error('Campaign capture requires two keys');
    const assigned = [settingsHotkey, marketHotkey, priceHotkey, previous.overlayHotkeys.hideAll, previous.overlayHotkeys.diagnostics, previous.overlayHotkeys.demoCard, ...previous.quickReplies.map(reply => reply.accelerator ?? ''), ...Object.values(moduleHotkeys)].filter(Boolean).map(hotkeySignature);
    if (new Set(assigned).size !== assigned.length) throw new Error('Hotkeys must be different');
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
    if (marketHotkey !== previous.overlayHotkeys.openMarket && !hotkeys.replace('openMarket', marketHotkey, showMarketFromGame)) {
      priceShortcut.configure(previous.priceCheck.enabled ? previous.overlayHotkeys.priceCheck : null);
      hotkeys.replace('openSettings', previous.overlayHotkeys.openSettings, showSettings);
      throw new Error('Market search hotkey is unavailable');
    }
    if (!marketHotkeyFocused) hotkeys.release('openMarket');
    if (!hotkeys.replaceGroup('module_', ordinaryModuleBindings(moduleHotkeys), action => runModuleShortcut(action as ModuleAction))) {
      priceShortcut.configure(previous.priceCheck.enabled ? previous.overlayHotkeys.priceCheck : null);
      hotkeys.replace('openSettings', previous.overlayHotkeys.openSettings, showSettings);
      if (marketHotkeyFocused) hotkeys.replace('openMarket', previous.overlayHotkeys.openMarket, showMarketFromGame);
      throw new Error('Module hotkey is unavailable');
    }
    moduleHotkeyState = '';
    if (patch.launchWithGame !== undefined && patch.launchWithGame !== previous.launchWithGame) {
      try { await setGameAutostart(patch.launchWithGame); }
      catch {
        hotkeys.replaceGroup('module_', marketHotkeyFocused ? ordinaryModuleBindings(previous.moduleHotkeys) : {}, action => runModuleShortcut(action as ModuleAction));
        priceShortcut.configure(previous.priceCheck.enabled ? previous.overlayHotkeys.priceCheck : null);
        hotkeys.replace('openSettings', previous.overlayHotkeys.openSettings, showSettings);
        if (marketHotkeyFocused) hotkeys.replace('openMarket', previous.overlayHotkeys.openMarket, showMarketFromGame);
        throw new Error('Could not update game autostart');
      }
    }
    const settings = settingsStore.update((current) => {
      if (patch.characterStats) current.characterStats = { ...patch.characterStats };
      if (patch.launchWithGame !== undefined) current.launchWithGame = patch.launchWithGame;
      current.overlayHotkeys.openSettings = settingsHotkey;
      current.overlayHotkeys.openMarket = marketHotkey;
      current.overlayHotkeys.priceCheck = priceHotkey;
      current.moduleHotkeys = moduleHotkeys;
      current.priceCheck.enabled = priceEnabled;
      if (patch.priceMaxListings !== undefined) current.priceCheck.maxListings = patch.priceMaxListings;
      if (patch.priceStatus !== undefined) current.priceCheck.status = patch.priceStatus;
      if (patch.stashTabs) current.stashTabs = patch.stashTabs.map(tab => ({ ...tab, name: tab.name.trim(), anchor: { ...tab.anchor }, ...(tab.folder ? { folder: { ...tab.folder, name: tab.folder.name.trim() } } : {}) }));
      if (typeof patch.doNotDisturb === 'boolean') current.doNotDisturb = patch.doNotDisturb;
      if(typeof patch.showQuestHints==='boolean')current.showQuestHints=patch.showQuestHints;
      if (typeof patch.showTradeConversation === 'boolean') current.showTradeConversation = patch.showTradeConversation;
      if (replyTexts) {
        for (const id of editableReplies) {
          const template = current.quickReplies.find(entry => entry.id === id);
          if (template) template.text = { ...replyTexts[id] };
          else current.quickReplies.push({ ...defaultReplyTemplate(id), text: { ...replyTexts[id] } });
        }
      }
      if (patch.sound) current.sound = { ...patch.sound };
      if (patch.windowCorrection) current.windowCorrection = { ...patch.windowCorrection };
      if (typeof patch.showWindowFrame === 'boolean') current.showWindowFrame = patch.showWindowFrame;
      if (patch.uiLanguage) current.uiLanguage = patch.uiLanguage;
      if (patch.leagueMode === 'auto' || patch.leagueMode === 'manual') current.leagueMode = patch.leagueMode;
      if (typeof patch.league === 'string' && patch.league.trim() !== '') current.league = patch.league.trim();
      if (patch.overlayTheme !== undefined) current.overlayTheme = patch.overlayTheme;
      if (patch.windowOpacity !== undefined) current.windowOpacity = patch.windowOpacity;
      if (patch.endgame !== undefined) current.endgame = patch.endgame;
      if (patch.farm !== undefined) current.farm = { ...patch.farm };
      if (patch.areaGuide !== undefined) current.areaGuide = { ...patch.areaGuide };
      if (patch.pricePlacement !== undefined) current.priceCheck.placement = patch.pricePlacement;
      if (patch.gameFiles) current.gameFiles = { ...patch.gameFiles };
      if ('manualInstallDir' in patch) current.manual.installDir = patch.manualInstallDir ?? null;
      if ('gameWindow' in patch) current.gameWindow = patch.gameWindow ?? null;
      if ('anchor' in patch) current.stashAnchor = patch.anchor ?? null;
    });
    if ('manualInstallDir' in patch && patch.manualInstallDir !== previousManualDir) relocateProfile(settings.manual.installDir);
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
    relocateProfile(chosen.filePaths[0] ?? null);
    diag.log('info', 'settings', `каталог игры указан вручную: ${chosen.filePaths[0]}`);
    configureTradeLog();
    const snapshot = buildSnapshot(settingsStore.load(), diag);
    overlay?.send(IpcChannel.snapshotUpdated, snapshot);
    return snapshot;
  });

  ipcMain.handle(IpcChannel.settingsWindowOpen, () => { showSettings(); });

  ipcMain.handle(IpcChannel.panelPositionSet, (_event, name: string, x: number, y: number, size?: unknown) => {
    if (typeof name !== 'string' || !/^[a-z][a-zA-Z0-9]{0,40}$/u.test(name) || !Number.isFinite(x) || !Number.isFinite(y)) return;
    if (size !== undefined && !validPanelSize(size)) return;
    settingsStore.update((current) => {
      const savedSize = size ?? (Object.hasOwn(current.panels, name) ? current.panels[name]?.size : undefined);
      current.panels[name] = { x: Math.round(x), y: Math.round(y), ...(savedSize ? { size: { width: savedSize.width, height: savedSize.height } } : {}) };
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
    if (!template.accelerator) continue;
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
  syncMarketHotkey(currentGameWindow(settings).foreground);

  diag.log('info', 'hotkeys', 'история текущего запуска доступна в торговой панели; хоткей журнала пока не подключён');
}
