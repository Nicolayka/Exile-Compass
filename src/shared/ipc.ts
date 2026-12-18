import type { DownloadState } from '../core/features/updates/github-downloads';
import type { NotificationAudio } from './notification-sound';
import type { UpdateState } from '../core/features/updates/github-releases';
import type { ModuleAction, ModuleHotkeys } from '../core/platform/hotkeys/modules';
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
  showTradeConversation?: boolean;
  sound: NotificationAudio;
  notify: boolean;
  newOfferId?: string;
  newRequestDirection?: 'incoming' | 'outgoing';
};

export type GameWindowView = {
  detected: Rect | null;
  bounds: Rect | null;
  source: 'auto' | 'manual' | 'unavailable';
  minimized: boolean;
  foreground: boolean;
  processId?: number;
  showFrame: boolean;
  error: string | null;
};

/** Снимок состояния игры и справочников, который renderer показывает без доступа к файловой системе. */
import type { PanelPlacement, Size } from './types';

export type GameSnapshot = {
  capturedAt: number;
  windowState: GameWindowView;
  gameFound: boolean;
  /** Откуда взят каталог: ручная папка, реестр, Steam — или не найден. Разные причины — разные подсказки. */
  source: 'manual' | 'registry' | 'steam' | 'not-found';
  installDir: string | null;
  profileDir?: string;
  profileInGame?: boolean;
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
  panels: Record<string, PanelPlacement>;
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
  marketSearch?: boolean;
  marketImported?: boolean;
  league?: string;
  favoriteName?: string;
  page?: number; pages?: number; availableListings?: number;
  sort?: import('../core/features/market-api/query').PriceSort;
  order?: import('../core/features/market-api/query').PriceOrder;
  characterStats?: import('../core/features/price-check/requirements').CharacterStats;
  sourceText?: string;
  sourceItem?: SourceItemView;
  comparisonItem?: ComparisonItem;
  checkId?: string;
  modifiers?: ItemStatRow[];
  selectedStats?: SelectedStat[];
  appliedStats?: number;
  searchVersion?: number;
  totalMatches?: number | null;
  state: 'quest-item' | 'copy-error' | 'disabled' | 'ok' | 'empty' | 'not-item' | 'no-results' | 'rate' | 'error';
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
  releaseDownloads: 'releases:downloads', updatesGet: 'updates:get', updatesCheck: 'updates:check', updatesOpen: 'updates:open', updatesChanged: 'updates:changed',
  changelogSeen: 'changelog:seen',
  priceWhisper: 'price-check:whisper',
  leagues: 'trade:leagues',
  supportOpen: 'app:support-open',
  campaignContributionOpen:'campaign:contribution-open',
  stashFramePreview: 'stash-frame:preview',
  stashFrameEdit: 'stash-frame:edit',
  stashFrameChanged: 'stash-frame:changed',
  stashFrameFinish: 'stash-frame:finish',
  baseCatalogs: 'price-check:base-catalogs',
  marketCatalog: 'market-search:catalog',
  marketSearch: 'market-search:run',
  marketShow: 'market-search:show',
  marketWindowShow: 'market-search:window-show',
  marketInputFocus: 'market-search:input-focus',
  stashArm: 'stash:arm',
  stashNavigate: 'stash:navigate',
  stashCapture: 'stash:capture',
  offersShow: 'offers:show',
  offersWindowShow: 'offers:window-show',
  overlayContentVisible: 'overlay:content-visible',
  offersGet: 'offers:get',
  offersPlayerAction: 'offers:player-action',
  offersRemove: 'offers:remove',
  offersUpdated: 'offers:updated',
  offersAction: 'offers:action',
  gameSnapshot: 'game:snapshot',
  gameWindowUpdated: 'game:window-updated',
  snapshotUpdated: 'game:snapshot-updated',
  atlasInputFocus: 'game:atlas-input-focus',
  chaosShow: 'chaos:show',
  chaosScan: 'chaos:scan',
  craftingShow: 'crafting:show',
  filterSave: 'filter:save',
  filterRecentList:'filter:recent-list',
  filterRecentOpen:'filter:recent-open',
  filterPreset: 'filter:preset',
  filterSourceOpen: 'filter:source-open',
  trialPlan: 'trial:plan',
  trialMapWatch: 'trial:map-watch',
  trialMapVisibility: 'trial:map-visibility',
  trialShow: 'trial:show',
  atlasCard: 'game:atlas-card',
  areaGuideChanged: 'game:area-guide',
  farmChanged: 'game:farm',
  farmAction: 'farm:action',
  farmExport: 'farm:export',
  relicCapture: 'relic:capture',
  ritualCapture: 'ritual:capture',
  ritualPrice: 'ritual:price',
  emotionsSave: 'instilling:save',
  captureProgress: 'capture:progress',
  moduleOpen: 'module:open',
  filterItemTake: 'filter:item-take',
  companionChanged: 'companion:changed',
  companionGet: 'companion:get',
  companionChange: 'companion:change',
  companionTransfer: 'companion:transfer',
  companionItem: 'companion:item',
  companionLayout: 'companion:layout',
  companionSale: 'companion:sale',
  companionLayoutApply: 'companion:layout-apply',
  utilityShow: 'utility:show',
  toolCaptureCancel: 'tool:capture-cancel',
  craftCapture: 'craft:capture',
  moduleShortcut: 'overlay:module-shortcut',
  trialScreen: 'trial:screen',
  templeProject:'temple:project',
  templeExport:'temple:export',
  campaignSampleInfo: 'campaign:samples-info',
  campaignMosaicSave: 'campaign:mosaic-save',
  campaignMosaicShow: 'campaign:mosaic-show',
  campaignMosaicChanged: 'campaign:mosaic-changed',
  campaignSampleArm: 'campaign:sample-arm',
  campaignSampleResult: 'campaign:sample-result',
  campaignMapList: 'campaign:map-list',
  campaignMapRead: 'campaign:map-read',
  campaignOffsetsGet: 'campaign:offsets-get',
  campaignOffsetsSave: 'campaign:offsets-save',
  campaignLayoutSave: 'campaign:layout-save',
  campaignLayoutList: 'campaign:layout-list',
  campaignLayoutRead: 'campaign:layout-read',
  campaignLayoutShow: 'campaign:layout-show',
  campaignLayoutExport: 'campaign:layout-export',
  campaignMarkersGet: 'campaign:markers-get',
  campaignMarkersSave: 'campaign:markers-save',
  campaignMosaicRestore: 'campaign:mosaic-restore',
  campaignSampleDirectory: 'campaign:sample-directory',
  campaignSampleReplay: 'campaign:sample-replay',
  campaignCollectStart: 'campaign:collect-start',
  campaignCollectStop: 'campaign:collect-stop',
  campaignCollectFrame: 'campaign:collect-frame',
  campaignSampleCapture: 'campaign:sample-capture',
  settingsGet: 'settings:get',
  campaignRewards: 'settings:campaign-rewards',
  campaignRewardConfirm: 'settings:campaign-reward-confirm',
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
  marketEquippedCapture: 'market-search:equipped-capture',
  marketEquippedCancel: 'market-search:equipped-cancel',
  priceCheckClose: 'price-check:close',
  priceCheckClear: 'price-check:clear',
  priceCheckRun: 'price-check:run',
  priceCheckResult: 'price-check:result',
  diagnosticsDump: 'app:diagnostics',
} as const;

export type AreaGuideView = {
  id: string;
  settings: import('../core/features/area-guide').AreaGuideSettings;
  completed?: import('../core/features/area-progress').GuideObjective[];
  progressOnly?: boolean;
  route?: ReturnType<typeof import('../core/features/campaign-route').campaignRoute>;
};

export type SettingsView = {
  moduleHotkeys?: ModuleHotkeys;
  overlayTheme?: 'ornate' | 'simple';
  windowOpacity?: number;
  endgame?: import('../core/features/endgame').EndgameSettings;
  replyTexts?: import('../core/features/offers/quick-replies').ReplyTexts;
  farm?: import('../core/features/farm-journal').FarmSettings;
  areaGuide?: AreaGuideView['settings'];
  characterStats?: import('../core/features/price-check/requirements').CharacterStats;
  appVersion?: string;
  showChangelog?: boolean;
  launchWithGame?: boolean;
  gameAutostartAvailable?: boolean;
  stashTabs: StashTabProfile[];
  doNotDisturb: boolean;
  showTradeConversation?: boolean;
  sound: NotificationAudio;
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
  showQuestHints?: boolean;
  openSettingsHotkey?: string;
  openMarketHotkey?: string;
  priceCheckHotkey: string;
  priceMaxListings: number;
  priceStatus: 'any' | 'online' | 'onlineleague';
  pricePlacement: 'center' | 'cursor';
  panels: Record<string, PanelPlacement>;
};

export type SettingsPatch = Partial<{
  moduleHotkeys: ModuleHotkeys;
  overlayTheme: 'ornate' | 'simple';
  windowOpacity: number;
  endgame: import('../core/features/endgame').EndgameSettings;
  replyTexts: import('../core/features/offers/quick-replies').ReplyTexts;
  farm: import('../core/features/farm-journal').FarmSettings;
  areaGuide: AreaGuideView['settings'];
  characterStats: import('../core/features/price-check/requirements').CharacterStats;
  launchWithGame: boolean;
  stashTabs: StashTabProfile[];
  doNotDisturb: boolean;
  showTradeConversation: boolean;
  sound: NotificationAudio;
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
  showQuestHints?: boolean;
  openSettingsHotkey?: string;
  openMarketHotkey?: string;
  priceCheckHotkey: string;
  priceMaxListings: number;
  priceStatus: 'any' | 'online' | 'onlineleague';
  pricePlacement: 'center' | 'cursor';
}>;

export type StashFrameDraft = { label: string; kind: 'normal' | 'quad'; anchor: StashAnchor };
export type StashFrameView = { id: number; editable: boolean; draft: StashFrameDraft };

export type BaseCatalogView = { locale: Lang; count: number; updatedAt: number; statCount?: number; statUpdatedAt?: number };

export type OverlayApi = {
  onModuleShortcut?: (handler: (action: ModuleAction) => void) => (() => void);
  confirmCampaignReward?: (id:string,received:boolean,context:string)=>Promise<import('../core/features/campaign-rewards').CampaignRewardStatus>;
  campaignRewards: () => Promise<import('../core/features/campaign-rewards').CampaignRewardStatus>;
  searchTools: () => Promise<SearchTools>;
  changeSearchTools: (action: SearchToolsAction) => Promise<SearchTools>;
  favoriteSearches: () => Promise<SavedSearchSummary[]>;
  saveFavorite: (checkId: string, version: number, name: string, filters: SelectedStat[]) => Promise<FavoriteResult>;
  updateFavorite: (id: string, patch: FavoritePatch) => Promise<FavoriteResult>;
  deleteFavorite: (id: string) => Promise<FavoriteResult>;
  runFavorite: (id: string) => Promise<FavoriteResult>;
  onFavoritesChanged: (handler: (entries: SavedSearchSummary[]) => void) => () => void;
  releaseDownloads: () => Promise<DownloadState>;
  updates: () => Promise<UpdateState>;
  checkUpdates: () => Promise<UpdateState>;
  markChangelogSeen: () => Promise<void>;
  openUpdate: () => Promise<void>;
  onUpdateAvailable: (handler: (state: UpdateState) => void) => void;
  browsePrice: (id: string, version: number, options: { page?: number; sort?: import('../core/features/market-api/query').PriceSort; order?: import('../core/features/market-api/query').PriceOrder }) => Promise<{ ok: boolean; code: string }>;
  openSupport: () => Promise<void>;
  openCampaignContribution?:(target:import('./community').CampaignContributionTarget)=>Promise<void>;
  leagues: (lang: Lang, refresh?: boolean) => Promise<{ entries: import('../core/features/market-api/leagues').League[]; detected: string | null; stale: boolean }>;
  whisperPrice: (checkId: string, version: number, listingId: string) => Promise<import('../core/features/price-check/whisper').WhisperResult>;
  setPricePanelBounds: (id: string, rect: Rect | null) => Promise<void>;
  setPriceInputFocus: (focused: boolean) => Promise<void>;
  refinePrice: (id: string, filters: SelectedStat[]) => Promise<{ ok: boolean; code: 'ready' | 'stale' | 'invalid' | 'busy' | 'disabled' }>;
  closePrice: (id: string) => Promise<void>;
  captureMarketEquipped: (panel: Rect) => Promise<ComparisonItem | null>;
  cancelMarketEquipped: () => Promise<void>;
  previewStashFrame: (draft: StashFrameDraft | null) => Promise<void>;
  editStashFrame: (draft: StashFrameDraft) => Promise<StashAnchor | null>;
  finishStashFrame: (id: number, anchor: StashAnchor | null) => Promise<void>;
  onStashFrame: (handler: (session: StashFrameView | null) => void) => void;
  baseCatalogs: (refresh?: boolean) => Promise<BaseCatalogView[]>;
  marketCatalog: (locale: Lang, query: string, kind: string) => Promise<string[] | import('../core/features/market-api/manual-search').MarketFilter[]>;
  runMarketSearch: (draft: import('../core/features/market-api/manual-search').MarketSearchDraft | { link: string }) => Promise<{
    ok: boolean;
    code: string;
    importedFields?: import('../core/features/market-api/import-search').ImportedMarketFields;
  }>;
  showMarketSearch: () => Promise<void>;
  onShowMarketSearch: (handler: () => void) => void;
  setMarketInputFocus: (focused: boolean) => Promise<void>;
  stashArm: (open: boolean, currentFolder?: string) => Promise<NavigationResult>;
  stashNavigate: (id: string) => Promise<NavigationResult>;
  stashCapture: () => Promise<TabButton | null>;
  showOffers: () => Promise<void>;
  onShowOffers: (handler: () => void) => void;
  setContentVisible: (visible: boolean) => Promise<void>;
  offers: () => Promise<TradeState>;
  tradePlayerAction: (id: string, action: import('../core/features/price-check/whisper').TradeChatAction) => Promise<import('../core/features/price-check/whisper').WhisperResult>;
  removeTradeRequest: (id: string) => Promise<boolean>;
  offerAction: (id: string, action: OfferAction, language?: ReplyLanguageMode) => Promise<OfferActionResult>;
  onOffersUpdate: (handler: (state: TradeState) => void) => void;
  snapshot: () => Promise<GameSnapshot>;
  settings: () => Promise<SettingsView>;
  updateSettings: (patch: SettingsPatch) => Promise<SettingsView>;
  onCaptureProgress?: (handler:(state:{kind?:'trial'|'campaign'|'chaos'|'temple';phase:'countdown'|'reading'|'done'|'error'|'cancelled';seconds?:number;error?:CaptureError})=>void) => void;
  openModule?: (action:import('../core/platform/hotkeys/modules').ModuleAction|'market'|'settings') => Promise<void>;
  takeFilterItem?: () => Promise<string|null>;
  onCompanionChanged?: (handler:()=>void) => (()=>void);
  companion?: () => Promise<import('../core/features/companion').CompanionState>;
  changeCompanion?: (command:import('../core/features/companion').CompanionCommand) => Promise<import('../core/features/companion').CompanionState>;
  transferItem?: (target:'price'|'inventory'|'crafting'|'filter',text:string) => Promise<void>;
  onItemTransfer?: (handler:(item:{target:string;text:string})=>void) => void;
  onLayout?: (handler:(layout:import('../core/features/companion').WindowLayout)=>void) => void;
  applyLayout?: (id:string) => Promise<void>;
  confirmSale?: (id:string,price?:{amount:number;currency:string}) => Promise<boolean>;
  captureRelic?: () => Promise<string | null>;
  captureRitual?: () => Promise<{ok:true;text:string;tribute:number|null}|{ok:false;code:CaptureError}>;
  priceRitual?: (text:string) => Promise<import('../core/features/ritual').RitualQuote>;
  saveEmotions?: (owned:Record<string,number>) => Promise<void>;
  showUtility?: (name: 'inventory' | 'instilling' | 'ritual' | 'quick' | 'history' | 'gear' | 'layouts' | 'sales' | 'stashSearch' | 'expedition' | 'temple') => Promise<void>;
  onUtility?: (handler: (name: 'inventory' | 'instilling' | 'ritual' | 'quick' | 'history' | 'gear' | 'layouts' | 'sales' | 'stashSearch' | 'expedition' | 'temple') => void) => void;
  cancelToolCapture?: () => Promise<void>;
  captureCraftItem?: () => Promise<{ ok: true; text: string } | { ok: false; code: CaptureError }>;
  projectTemple?: (plan:import('../core/features/temple').TemplePlan,candidate?:import('../core/features/temple').TempleRoomId)=>Promise<void>;
  onTempleProjection?: (handler:(value:{plan:import('../core/features/temple').TemplePlan;candidate?:import('../core/features/temple').TempleRoomId})=>void)=>(()=>void);
  exportTemple?: (document:import('../core/features/temple-document').TempleDocument)=>Promise<string|null>;
  captureTrialScreen?: (area?:import('../core/features/trial-capture-area').TrialCaptureArea, kind?:'temple') => Promise<string | null>;
  campaignSampleInfo?: () => Promise<{folder:string;count:number;latest?:string;area?:import('../core/features/trial-capture-area').TrialCaptureArea}>;
  saveCampaignMosaic?: (sampleId:string,mosaic:import('../core/features/campaign-mosaic').CampaignMosaic) => Promise<string>;
  showCampaignMosaic?: (sampleId:string) => Promise<void>;
  listCampaignMaps?: ()=>Promise<{id:string;areaId:string;kind:'sample'|'layout'}[]>;
  readCampaignMap?: (id:string)=>Promise<import('../core/features/campaign-mosaic').CampaignMosaic>;
  getCampaignOffsets?: (sampleId:string)=>Promise<import('../core/features/campaign-map-document').FragmentOffsets>;
  saveCampaignOffsets?: (sampleId:string,offsets:import('../core/features/campaign-map-document').FragmentOffsets)=>Promise<import('../core/features/campaign-map-document').FragmentOffsets>;
  saveCampaignLayout?: (document:import('../core/features/campaign-map-document').CampaignMapDocument,id?:string)=>Promise<{id:string;document:import('../core/features/campaign-map-document').CampaignMapDocument}>;
  listCampaignLayouts?: ()=>Promise<{id:string;areaId:string}[]>;
  readCampaignLayout?: (id:string)=>Promise<import('../core/features/campaign-map-document').CampaignMapDocument>;
  showCampaignLayout?: (id:string)=>Promise<void>;
  exportCampaignLayout?: (document:import('../core/features/campaign-map-document').CampaignMapDocument)=>Promise<string|null>;
  getCampaignMarkers?: (sampleId:string)=>Promise<import('../core/features/campaign-markers').CampaignMarker[]>;
  saveCampaignMarkers?: (sampleId:string,markers:import('../core/features/campaign-markers').CampaignMarker[])=>Promise<import('../core/features/campaign-markers').CampaignMarker[]>;
  restoreCampaignMosaic?: (sampleId:string,colors:{boundary:number[];frontier:number[]})=>Promise<import('../core/features/campaign-mosaic').MosaicState|null>;
  chooseCampaignSampleDirectory?: (reset:boolean)=>Promise<Awaited<ReturnType<NonNullable<OverlayApi['campaignSampleInfo']>>>|null>;
  readCampaignSample?: (sampleId:string) => ReturnType<NonNullable<OverlayApi['captureCampaignSample']>>;
  startCampaignCollection?: (request:{areaId:string;area:import('../core/features/trial-capture-area').TrialCaptureArea;save:true;note:string;colors:{boundary:number[];frontier:number[]}}) => Promise<boolean>;
  stopCampaignCollection?: () => Promise<void>;
  collectCampaignFrame?: () => ReturnType<NonNullable<OverlayApi['captureCampaignSample']>>;
  onCampaignMosaic?: (handler:(mosaic:import('../core/features/campaign-mosaic').CampaignMosaic|null)=>void) => (()=>void);
  armCampaignSample?: (request:{areaId:string;area:import('../core/features/trial-capture-area').TrialCaptureArea;save:true;note:string}|null) => Promise<boolean>;
  onCampaignSampleResult?: (handler:(result:Awaited<ReturnType<NonNullable<OverlayApi['captureCampaignSample']>>>)=>void) => (()=>void);
  captureCampaignSample?: (request:{areaId:string;area?:import('../core/features/trial-capture-area').TrialCaptureArea;save:boolean;note:string}) => Promise<{image:string;sample?:{file:string;meta:import('../main/campaign-samples').CampaignSampleMeta}}|{error:string}|null>;
  pickGameDir: () => Promise<GameSnapshot>;
  openSettingsWindow: () => Promise<void>;
  setPanelPosition: (name: string, x: number, y: number, size?: Size) => Promise<void>;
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
  onFarm: (handler: (view: import('../core/features/farm-journal').FarmView | null) => void) => void;
  farmAction?: (action:import('../core/features/farm-journal').FarmAction)=>Promise<boolean>;
  exportFarm?: ()=>Promise<boolean>;
  setAtlasInputFocus?: (focused: boolean) => Promise<void>;
  showChaos?: () => Promise<void>;
  scanChaos?: () => Promise<string[]>;
  onChaos?: (handler: () => void) => void;
  showCrafting?: () => Promise<void>;
  onCrafting?: (handler: () => void) => void;
  saveLootFilter?: (text: string, sounds?: import('../core/features/loot-filter').LootFilterAudioAsset[], suffix?:string) => Promise<{ file: string; backup: string | null } | null>;
  recentLootFilters?:()=>Promise<import('./recent-filters').RecentFilterFile[]>;
  openRecentLootFilter?:(id:string)=>Promise<import('./recent-filters').OpenedFilterFile>;
  openFilterSource?: (provider?: 'neversink'|'path-of-filter') => Promise<void>;
  filterPreset?: (id: import('../core/features/filter-presets').FilterPresetId) => Promise<import('../core/features/filter-presets').FilterPreset>;
  showTrialPlan?: (rooms: import('../core/features/endgame').TrialRoom[]) => Promise<void>;
  watchTrialMap?: (enabled:boolean)=>Promise<void>;
  onTrialMapVisibility?: (handler:(visible:boolean)=>void)=>(()=>void);
  onTrialPlan?: (handler: (rooms: import('../core/features/endgame').TrialRoom[]) => void) => void;
  onAtlasCard?: (handler: (view: import('../core/features/atlas-guide').AtlasCard | null) => void) => void;
  onAreaGuide: (handler: (view: AreaGuideView | null) => void) => void;
  onSnapshotUpdate: (handler: (snapshot: GameSnapshot) => void) => void;
  onPriceClear: (handler: () => void) => void;
  onPriceResult: (handler: (result: PriceCheckView) => void) => void;
};
