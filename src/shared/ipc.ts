import type { UpdateState } from '../core/features/updates/github-releases';
import type { SearchTools, SearchToolsAction } from '../core/features/price-check/search-tools';
import type { SourceItemView } from '../core/features/price-check/source-item-view';
import type { ComparisonItem } from '../core/features/price-check/comparison';
import type { SavedSearchSummary, FavoritePatch, FavoriteResult } from '../core/features/price-check/favorites';
import type { ItemStatRow, SelectedStat } from '../core/features/market-api/stat-catalog';
import type { StashAnchor } from '../core/features/stash/highlight';
import type { NavigationResult } from '../core/features/stash/navigation';
import type { TabButton } from '../core/features/stash/offer-highlight';
import type { CaptureError } from '../core/features/price-check/capture';
import type { OfferSnapshot } from '../core/features/offers/book';
import type { OfferAction } from '../core/features/offers/actions';
import type { ReplyLanguageMode } from '../core/features/offers/reply-language';
import type { OfferActionResult } from '../core/features/offers/controller';
import type { StashTabProfile } from '../core/features/stash/offer-highlight';
import type { Rect } from './types';
import type { WindowCorrection } from '../core/platform/window/game-window';
import type { GameConfigView } from '../core/platform/game-client/game-config';
import type { ItemTooltip } from '../core/features/price-check/tooltip';
import type { Lang } from './types';

export type TradeState = OfferSnapshot & {
  revision: number;
  logStatus: 'disabled' | 'waiting' | 'reading' | 'error';
  doNotDisturb: boolean;
  sound: { enabled: boolean; volume: number };
  notify: boolean;
  newOfferId?: string;
};

export type GameWindowView = {
  detected: Rect | null;
  bounds: Rect | null;
  source: 'auto' | 'manual' | 'unavailable';
  minimized: boolean;
  foreground: boolean;
  showFrame: boolean;
  error: string | null;
};

/** Снимок состояния игры и справочников, который renderer показывает без доступа к файловой системе. */
export type GameSnapshot = {
  capturedAt: number;
  windowState: GameWindowView;
  gameFound: boolean;
  /** Откуда взят каталог: ручная папка, реестр, Steam — или не найден. Разные причины — разные подсказки. */
  source: 'manual' | 'registry' | 'steam' | 'not-found';
  installDir: string | null;
  clientLogName: string | null;
  configPath: string | null;
  config: GameConfigView | null;
  tabKinds: { total: number; verified: number };
  calibrationPresets: number;
  stashTabs: StashTabProfile[];
  /** Файлы игры читаются только по явному включению; иначе null не «потому что нет», а «потому что выключено». */
  gameFiles: { readLog: boolean; readConfig: boolean };
  /** Якорь рамки ячейки: прямоугольник окна игры в экранных координатах. */
  gameWindow: { x: number; y: number; width: number; height: number } | null;
  /** Якорь сетки тайника в долях окна игры; без него рамка не рисуется. */
  anchor: { originX: number; originY: number; cellWidth: number; cellHeight: number } | null;
  panels: Record<string, { x: number; y: number }>;
  pricePlacement: 'center' | 'cursor';
  problems: string[];
};

export type DemoCard = {
  buyer: string;
  item: string;
  price: string;
  tab: string;
  cell: string;
};

export type PriceCheckView = {
  league?: string;
  favoriteName?: string;
  page?: number; pages?: number; availableListings?: number;
  sort?: import('../core/features/market-api/query').PriceSort;
  order?: import('../core/features/market-api/query').PriceOrder;
  characterStats?: import('../core/features/price-check/requirements').CharacterStats;
  sourceItem?: SourceItemView;
  comparisonItem?: ComparisonItem;
  checkId?: string;
  modifiers?: ItemStatRow[];
  selectedStats?: SelectedStat[];
  appliedStats?: number;
  searchVersion?: number;
  totalMatches?: number | null;
  state: 'copy-error' | 'disabled' | 'ok' | 'empty' | 'not-item' | 'no-results' | 'rate' | 'error';
  ranAt: number;
  /** Точка появления панели в координатах окна оверлея — там, где был курсор при вызове. */
  at?: { x: number; y: number };
  /** Границы монитора с курсором в координатах оверлея: панель не разъезжается между экранами. */
  area?: { x: number; y: number; width: number; height: number };
  tookMs?: number;
  item?: { class: string; name: string | null; baseType: string; rarity: string; ilvl: number | null; mods: number; unresolved: number };
  stats?: { count: number; min: number | null; median: number | null; max: number | null; mode: number | null };
  summaries?: Array<{ currency: string; stats: { count: number; min: number | null; median: number | null; max: number | null; mode: number | null } }>;
  currency?: string | null;
  listings?: Array<{
    id?: string;
    amount?: number | null;
    currency?: string | null;
    canWhisper?: boolean;
    whisperText?: string;
    indexed?: string | null;
    ilvl?: number | null;
    price: string;
    account: string | null;
    online: boolean;
    tab: string | null;
    column: number | null;
    row: number | null;
    /** Тултип в виде, близком к игровому окну предмета. */
    tooltip: ItemTooltip;
    comparison?: ComparisonItem;
  }>;
  message?: string;
  retryAfterMs?: number;
  captureError?: CaptureError;
};

export const IpcChannel = {
  favoritesList: 'favorites:list',
  searchTools: 'search-tools:list',
  searchToolsChange: 'search-tools:change',
  favoritesSave: 'favorites:save',
  favoritesUpdate: 'favorites:update',
  favoritesDelete: 'favorites:delete',
  favoritesRun: 'favorites:run',
  favoritesChanged: 'favorites:changed',
  updatesGet: 'updates:get', updatesCheck: 'updates:check', updatesOpen: 'updates:open', updatesChanged: 'updates:changed',
  priceWhisper: 'price-check:whisper',
  leagues: 'trade:leagues',
  supportOpen: 'app:support-open',
  stashFramePreview: 'stash-frame:preview',
  stashFrameEdit: 'stash-frame:edit',
  stashFrameChanged: 'stash-frame:changed',
  stashFrameFinish: 'stash-frame:finish',
  baseCatalogs: 'price-check:base-catalogs',
  stashArm: 'stash:arm',
  stashNavigate: 'stash:navigate',
  stashCapture: 'stash:capture',
  offersShow: 'offers:show',
  offersWindowShow: 'offers:window-show',
  overlayContentVisible: 'overlay:content-visible',
  offersGet: 'offers:get',
  offersUpdated: 'offers:updated',
  offersAction: 'offers:action',
  gameSnapshot: 'game:snapshot',
  gameWindowUpdated: 'game:window-updated',
  snapshotUpdated: 'game:snapshot-updated',
  settingsGet: 'settings:get',
  settingsUpdate: 'settings:update',
  uiLanguageSet: 'settings:language',
  gameFilesSet: 'settings:game-files',
  gameDirPick: 'settings:game-dir-pick',
  settingsWindowOpen: 'settings:window',
  panelPositionSet: 'panel:position',
  overlayVisible: 'overlay:visible',
  overlayInteractive: 'overlay:interactive',
  demoCard: 'overlay:demo-card',
  pricePanelBounds: 'price-check:panel-bounds',
  priceInputFocus: 'price-check:input-focus',
  priceCheckRefine: 'price-check:refine',
  priceBrowse: 'price-check:browse',
  priceCheckClose: 'price-check:close',
  priceCheckClear: 'price-check:clear',
  priceCheckRun: 'price-check:run',
  priceCheckResult: 'price-check:result',
  diagnosticsDump: 'app:diagnostics',
} as const;

export type SettingsView = {
  characterStats?: import('../core/features/price-check/requirements').CharacterStats;
  appVersion?: string;
  launchWithGame?: boolean;
  gameAutostartAvailable?: boolean;
  stashTabs: StashTabProfile[];
  doNotDisturb: boolean;
  sound: { enabled: boolean; volume: number };
  windowCorrection: WindowCorrection;
  showWindowFrame: boolean;
  uiLanguage: 'auto' | Lang;
  hotkeys: Record<string, string>;
  gameFiles: { readLog: boolean; readConfig: boolean };
  league: string;
  leagueMode?: 'auto' | 'manual';
  detectedLeague?: string | null;
  manualInstallDir: string | null;
  gameWindow: { x: number; y: number; width: number; height: number } | null;
  anchor: { originX: number; originY: number; cellWidth: number; cellHeight: number } | null;
  priceCheckEnabled: boolean;
  openSettingsHotkey?: string;
  priceCheckHotkey: string;
  priceMaxListings: number;
  priceStatus: 'any' | 'online' | 'onlineleague';
  pricePlacement: 'center' | 'cursor';
  panels: Record<string, { x: number; y: number }>;
};

export type SettingsPatch = Partial<{
  characterStats: import('../core/features/price-check/requirements').CharacterStats;
  launchWithGame: boolean;
  stashTabs: StashTabProfile[];
  doNotDisturb: boolean;
  sound: { enabled: boolean; volume: number };
  windowCorrection: WindowCorrection;
  showWindowFrame: boolean;
  uiLanguage: 'auto' | Lang;
  league: string;
  leagueMode?: 'auto' | 'manual';
  detectedLeague?: string | null;
  gameFiles: { readLog: boolean; readConfig: boolean };
  manualInstallDir: string | null;
  gameWindow: { x: number; y: number; width: number; height: number } | null;
  anchor: { originX: number; originY: number; cellWidth: number; cellHeight: number } | null;
  priceCheckEnabled: boolean;
  openSettingsHotkey?: string;
  priceCheckHotkey: string;
  priceMaxListings: number;
  priceStatus: 'any' | 'online' | 'onlineleague';
  pricePlacement: 'center' | 'cursor';
}>;

export type StashFrameDraft = { label: string; kind: 'normal' | 'quad'; anchor: StashAnchor };
export type StashFrameView = { id: number; editable: boolean; draft: StashFrameDraft };

export type BaseCatalogView = { locale: Lang; count: number; updatedAt: number; statCount?: number; statUpdatedAt?: number };

export type OverlayApi = {
  searchTools: () => Promise<SearchTools>;
  changeSearchTools: (action: SearchToolsAction) => Promise<SearchTools>;
  favoriteSearches: () => Promise<SavedSearchSummary[]>;
  saveFavorite: (checkId: string, version: number, name: string, filters: SelectedStat[]) => Promise<FavoriteResult>;
  updateFavorite: (id: string, patch: FavoritePatch) => Promise<FavoriteResult>;
  deleteFavorite: (id: string) => Promise<FavoriteResult>;
  runFavorite: (id: string) => Promise<FavoriteResult>;
  onFavoritesChanged: (handler: (entries: SavedSearchSummary[]) => void) => () => void;
  updates: () => Promise<UpdateState>;
  checkUpdates: () => Promise<UpdateState>;
  openUpdate: () => Promise<void>;
  onUpdateAvailable: (handler: (state: UpdateState) => void) => void;
  browsePrice: (id: string, version: number, options: { page?: number; sort?: import('../core/features/market-api/query').PriceSort; order?: import('../core/features/market-api/query').PriceOrder }) => Promise<{ ok: boolean; code: string }>;
  openSupport: () => Promise<void>;
  leagues: (lang: Lang, refresh?: boolean) => Promise<{ entries: import('../core/features/market-api/leagues').League[]; detected: string | null; stale: boolean }>;
  whisperPrice: (checkId: string, version: number, listingId: string) => Promise<import('../core/features/price-check/whisper').WhisperResult>;
  setPricePanelBounds: (id: string, rect: Rect | null) => Promise<void>;
  setPriceInputFocus: (focused: boolean) => Promise<void>;
  refinePrice: (id: string, filters: SelectedStat[]) => Promise<{ ok: boolean; code: 'ready' | 'stale' | 'invalid' | 'busy' | 'disabled' }>;
  closePrice: (id: string) => Promise<void>;
  previewStashFrame: (draft: StashFrameDraft | null) => Promise<void>;
  editStashFrame: (draft: StashFrameDraft) => Promise<StashAnchor | null>;
  finishStashFrame: (id: number, anchor: StashAnchor | null) => Promise<void>;
  onStashFrame: (handler: (session: StashFrameView | null) => void) => void;
  baseCatalogs: (refresh?: boolean) => Promise<BaseCatalogView[]>;
  stashArm: (open: boolean, currentFolder?: string) => Promise<NavigationResult>;
  stashNavigate: (id: string) => Promise<NavigationResult>;
  stashCapture: () => Promise<TabButton | null>;
  showOffers: () => Promise<void>;
  onShowOffers: (handler: () => void) => void;
  setContentVisible: (visible: boolean) => Promise<void>;
  offers: () => Promise<TradeState>;
  offerAction: (id: string, action: OfferAction, language?: ReplyLanguageMode) => Promise<OfferActionResult>;
  onOffersUpdate: (handler: (state: TradeState) => void) => void;
  snapshot: () => Promise<GameSnapshot>;
  settings: () => Promise<SettingsView>;
  updateSettings: (patch: SettingsPatch) => Promise<SettingsView>;
  pickGameDir: () => Promise<GameSnapshot>;
  openSettingsWindow: () => Promise<void>;
  setPanelPosition: (name: string, x: number, y: number) => Promise<void>;
  setUiLanguage: (lang: Lang) => Promise<void>;
  setGameFiles: (readLog: boolean, readConfig: boolean) => Promise<GameSnapshot>;
  setVisible: (visible: boolean) => Promise<void>;
  setInteractive: (interactive: boolean) => Promise<void>;
  showDemoCard: () => Promise<void>;
  priceCheck: () => Promise<PriceCheckView>;
  dumpDiagnostics: () => Promise<string | null>;
  onDemoCard: (handler: (card: DemoCard) => void) => void;
  onVisibility: (handler: (visible: boolean) => void) => void;
  onGameWindowUpdate: (handler: (state: GameWindowView) => void) => void;
  onSnapshotUpdate: (handler: (snapshot: GameSnapshot) => void) => void;
  onPriceClear: (handler: () => void) => void;
  onPriceResult: (handler: (result: PriceCheckView) => void) => void;
};
