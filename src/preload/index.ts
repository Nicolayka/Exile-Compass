import { contextBridge, ipcRenderer } from 'electron';
import {
  IpcChannel,
  type DemoCard,
  type GameSnapshot,
  type TradeState,
  type GameWindowView,
  type OverlayApi,
  type PriceCheckView,
  type SettingsPatch,
  type SettingsView,
} from '../shared/ipc';

const api: OverlayApi = {
  confirmCampaignReward: (id,received,context) => ipcRenderer.invoke(IpcChannel.campaignRewardConfirm,id,received,context),
  campaignRewards: () => ipcRenderer.invoke(IpcChannel.campaignRewards),
  onFarm: handler => { ipcRenderer.on(IpcChannel.farmChanged, (_event, view) => handler(view as import('../core/features/farm-journal').FarmView | null)); },
  farmAction:action=>ipcRenderer.invoke(IpcChannel.farmAction,action),
  exportFarm:()=>ipcRenderer.invoke(IpcChannel.farmExport),
  setAtlasInputFocus: focused => ipcRenderer.invoke(IpcChannel.atlasInputFocus, focused),
  showChaos: () => ipcRenderer.invoke(IpcChannel.chaosShow),
  scanChaos: () => ipcRenderer.invoke(IpcChannel.chaosScan),
  onChaos: handler => { ipcRenderer.on(IpcChannel.chaosShow, handler); },
  showCrafting: () => ipcRenderer.invoke(IpcChannel.craftingShow),
  onCrafting: handler => { ipcRenderer.on(IpcChannel.craftingShow, handler); },
  saveLootFilter: (text, sounds, suffix) => suffix ? ipcRenderer.invoke(IpcChannel.filterSave, text, sounds ?? [], suffix) : sounds?.length ? ipcRenderer.invoke(IpcChannel.filterSave, text, sounds) : ipcRenderer.invoke(IpcChannel.filterSave, text),
  recentLootFilters:()=>ipcRenderer.invoke(IpcChannel.filterRecentList),
  openRecentLootFilter:id=>ipcRenderer.invoke(IpcChannel.filterRecentOpen,id),
  openFilterSource: provider => ipcRenderer.invoke(IpcChannel.filterSourceOpen, provider),
  filterPreset: id => ipcRenderer.invoke(IpcChannel.filterPreset, id),
  showTrialPlan: rooms => ipcRenderer.invoke(IpcChannel.trialShow, rooms),
  watchTrialMap:enabled=>ipcRenderer.invoke(IpcChannel.trialMapWatch,enabled),
  onTrialMapVisibility:handler=>{const listener=(_event:unknown,value:boolean)=>handler(value);ipcRenderer.on(IpcChannel.trialMapVisibility,listener);return()=>ipcRenderer.off(IpcChannel.trialMapVisibility,listener);},
  onTrialPlan: handler => { ipcRenderer.on(IpcChannel.trialPlan, (_event, rooms) => handler(rooms)); },
  onAtlasCard: handler => { ipcRenderer.on(IpcChannel.atlasCard, (_event, view) => handler(view as import('../core/features/atlas-guide').AtlasCard | null)); },
  onAreaGuide: handler => { ipcRenderer.on(IpcChannel.areaGuideChanged, (_event, view) => handler(view as import('../shared/ipc').AreaGuideView | null)); },
  searchTools: () => ipcRenderer.invoke(IpcChannel.searchTools),
  changeSearchTools: action => ipcRenderer.invoke(IpcChannel.searchToolsChange, action),
  favoriteSearches: () => ipcRenderer.invoke(IpcChannel.favoritesList),
  saveFavorite: (id, version, name, filters) => ipcRenderer.invoke(IpcChannel.favoritesSave, id, version, name, filters),
  updateFavorite: (id, patch) => ipcRenderer.invoke(IpcChannel.favoritesUpdate, id, patch),
  deleteFavorite: id => ipcRenderer.invoke(IpcChannel.favoritesDelete, id),
  runFavorite: id => ipcRenderer.invoke(IpcChannel.favoritesRun, id),
  onFavoritesChanged: handler => {
    const listener = (_event: unknown, entries: Parameters<typeof handler>[0]) => handler(entries);
    ipcRenderer.on(IpcChannel.favoritesChanged, listener);
    return () => { ipcRenderer.off(IpcChannel.favoritesChanged, listener); };
  },
  releaseDownloads: () => ipcRenderer.invoke(IpcChannel.releaseDownloads),
  updates: () => ipcRenderer.invoke(IpcChannel.updatesGet),
  checkUpdates: () => ipcRenderer.invoke(IpcChannel.updatesCheck),
  markChangelogSeen: () => ipcRenderer.invoke(IpcChannel.changelogSeen),
  openUpdate: () => ipcRenderer.invoke(IpcChannel.updatesOpen),
  onUpdateAvailable: handler => { ipcRenderer.on(IpcChannel.updatesChanged, (_event, state) => handler(state)); },
  browsePrice: (id, version, options) => ipcRenderer.invoke(IpcChannel.priceBrowse, id, version, options),
  openCampaignContribution:target=>ipcRenderer.invoke(IpcChannel.campaignContributionOpen,target),
  openSupport: () => ipcRenderer.invoke(IpcChannel.supportOpen),
  leagues: (lang, refresh) => ipcRenderer.invoke(IpcChannel.leagues, lang, refresh),
  whisperPrice: (id, version, listingId) => ipcRenderer.invoke(IpcChannel.priceWhisper, id, version, listingId),
  setPricePanelBounds: (id, rect) => ipcRenderer.invoke(IpcChannel.pricePanelBounds, id, rect),
  setPriceInputFocus: focused => ipcRenderer.invoke(IpcChannel.priceInputFocus, focused),
  refinePrice: (id, filters) => ipcRenderer.invoke(IpcChannel.priceCheckRefine, id, filters),
  closePrice: id => ipcRenderer.invoke(IpcChannel.priceCheckClose, id),
  captureMarketEquipped: panel => ipcRenderer.invoke(IpcChannel.marketEquippedCapture, panel),
  cancelMarketEquipped: () => ipcRenderer.invoke(IpcChannel.marketEquippedCancel),
  previewStashFrame: draft => ipcRenderer.invoke(IpcChannel.stashFramePreview, draft),
  editStashFrame: draft => ipcRenderer.invoke(IpcChannel.stashFrameEdit, draft),
  finishStashFrame: (id, anchor) => ipcRenderer.invoke(IpcChannel.stashFrameFinish, id, anchor),
  onStashFrame: handler => { ipcRenderer.on(IpcChannel.stashFrameChanged, (_event, session) => handler(session)); },
  baseCatalogs: refresh => ipcRenderer.invoke(IpcChannel.baseCatalogs, refresh),
  marketCatalog: (locale, query, kind) => ipcRenderer.invoke(IpcChannel.marketCatalog, locale, query, kind),
  runMarketSearch: draft => ipcRenderer.invoke(IpcChannel.marketSearch, draft),
  showMarketSearch: () => ipcRenderer.invoke(IpcChannel.marketShow),
  onShowMarketSearch: handler => { ipcRenderer.on(IpcChannel.marketWindowShow, handler); },
  setMarketInputFocus: focused => ipcRenderer.invoke(IpcChannel.marketInputFocus, focused),
  stashArm: (open, folder) => ipcRenderer.invoke(IpcChannel.stashArm, open, folder),
  stashNavigate: id => ipcRenderer.invoke(IpcChannel.stashNavigate, id),
  stashCapture: () => ipcRenderer.invoke(IpcChannel.stashCapture),
  showOffers: () => ipcRenderer.invoke(IpcChannel.offersShow),
  onShowOffers: (handler) => { ipcRenderer.on(IpcChannel.offersWindowShow, handler); },
  setContentVisible: (visible) => ipcRenderer.invoke(IpcChannel.overlayContentVisible, visible),
  offers: () => ipcRenderer.invoke(IpcChannel.offersGet) as Promise<TradeState>,
  tradePlayerAction: (id, action) => ipcRenderer.invoke(IpcChannel.offersPlayerAction, id, action),
  removeTradeRequest: id => ipcRenderer.invoke(IpcChannel.offersRemove, id),
  offerAction: (id, action, language) => language === undefined
    ? ipcRenderer.invoke(IpcChannel.offersAction, id, action)
    : ipcRenderer.invoke(IpcChannel.offersAction, id, action, language),
  onOffersUpdate: (handler) => {
    ipcRenderer.on(IpcChannel.offersUpdated, (_event, payload) => handler(payload as TradeState));
  },
  snapshot: () => ipcRenderer.invoke(IpcChannel.gameSnapshot) as Promise<GameSnapshot>,
  onCaptureProgress: handler => {ipcRenderer.on(IpcChannel.captureProgress,(_event,payload)=>handler(payload));},
  openModule: action => ipcRenderer.invoke(IpcChannel.moduleOpen,action),
  takeFilterItem: () => ipcRenderer.invoke(IpcChannel.filterItemTake),
  onCompanionChanged: handler => {const listener=()=>handler();ipcRenderer.on(IpcChannel.companionChanged,listener);return ()=>{ipcRenderer.off(IpcChannel.companionChanged,listener);};},
  companion: () => ipcRenderer.invoke(IpcChannel.companionGet),
  changeCompanion: command => ipcRenderer.invoke(IpcChannel.companionChange, command),
  transferItem: (target,text) => ipcRenderer.invoke(IpcChannel.companionTransfer,target,text),
  onItemTransfer: handler => {ipcRenderer.on(IpcChannel.companionItem,(_event,payload)=>handler(payload));},
  onLayout: handler => {ipcRenderer.on(IpcChannel.companionLayout,(_event,payload)=>handler(payload));},
  applyLayout: id => ipcRenderer.invoke(IpcChannel.companionLayoutApply,id),
  confirmSale: (id,price) => ipcRenderer.invoke(IpcChannel.companionSale,id,price),
  captureRelic: () => ipcRenderer.invoke(IpcChannel.relicCapture),
  captureRitual: () => ipcRenderer.invoke(IpcChannel.ritualCapture),
  priceRitual: text => ipcRenderer.invoke(IpcChannel.ritualPrice, text),
  saveEmotions: owned => ipcRenderer.invoke(IpcChannel.emotionsSave, owned),
  showUtility: name => ipcRenderer.invoke(IpcChannel.utilityShow, name),
  onUtility: handler => { ipcRenderer.on(IpcChannel.utilityShow, (_event, name) => handler(name)); },
  cancelToolCapture: () => ipcRenderer.invoke(IpcChannel.toolCaptureCancel),
  captureCraftItem: () => ipcRenderer.invoke(IpcChannel.craftCapture),
  onModuleShortcut: handler => {
    const listener = (_event: unknown, action: Parameters<typeof handler>[0]) => handler(action);
    ipcRenderer.on(IpcChannel.moduleShortcut, listener);
    return () => { ipcRenderer.off(IpcChannel.moduleShortcut, listener); };
  },
  projectTemple:(plan,candidate)=>ipcRenderer.invoke(IpcChannel.templeProject,plan,candidate),
  onTempleProjection:handler=>{const listener=(_event:unknown,value:Parameters<typeof handler>[0])=>handler(value);ipcRenderer.on(IpcChannel.templeProject,listener);return()=>ipcRenderer.off(IpcChannel.templeProject,listener);},
  exportTemple:document=>ipcRenderer.invoke(IpcChannel.templeExport,document),
  captureTrialScreen: (area,kind) => kind==='temple' ? ipcRenderer.invoke(IpcChannel.trialScreen,area==null?null:{...area},kind) : area == null ? ipcRenderer.invoke(IpcChannel.trialScreen) : ipcRenderer.invoke(IpcChannel.trialScreen,{...area}),
  campaignSampleInfo: () => ipcRenderer.invoke(IpcChannel.campaignSampleInfo),
  saveCampaignMosaic: (sampleId,mosaic) => ipcRenderer.invoke(IpcChannel.campaignMosaicSave,sampleId,mosaic),
  showCampaignMosaic: sampleId => ipcRenderer.invoke(IpcChannel.campaignMosaicShow,sampleId),
  listCampaignMaps: () => ipcRenderer.invoke(IpcChannel.campaignMapList),
  readCampaignMap: id => ipcRenderer.invoke(IpcChannel.campaignMapRead,id),
  getCampaignOffsets: sampleId => ipcRenderer.invoke(IpcChannel.campaignOffsetsGet,sampleId),
  saveCampaignOffsets: (sampleId,offsets) => ipcRenderer.invoke(IpcChannel.campaignOffsetsSave,sampleId,offsets),
  saveCampaignLayout: (document,id) => ipcRenderer.invoke(IpcChannel.campaignLayoutSave,document,id),
  listCampaignLayouts: () => ipcRenderer.invoke(IpcChannel.campaignLayoutList),
  readCampaignLayout: id => ipcRenderer.invoke(IpcChannel.campaignLayoutRead,id),
  showCampaignLayout: id => ipcRenderer.invoke(IpcChannel.campaignLayoutShow,id),
  exportCampaignLayout: document => ipcRenderer.invoke(IpcChannel.campaignLayoutExport,document),
  getCampaignMarkers: sampleId => ipcRenderer.invoke(IpcChannel.campaignMarkersGet,sampleId),
  saveCampaignMarkers: (sampleId,markers) => ipcRenderer.invoke(IpcChannel.campaignMarkersSave,sampleId,markers),
  restoreCampaignMosaic: (sampleId,colors) => ipcRenderer.invoke(IpcChannel.campaignMosaicRestore,sampleId,colors),
  chooseCampaignSampleDirectory: reset => ipcRenderer.invoke(IpcChannel.campaignSampleDirectory,reset),
  readCampaignSample: sampleId => ipcRenderer.invoke(IpcChannel.campaignSampleReplay,sampleId),
  startCampaignCollection: request => ipcRenderer.invoke(IpcChannel.campaignCollectStart,request),
  stopCampaignCollection: () => ipcRenderer.invoke(IpcChannel.campaignCollectStop),
  collectCampaignFrame: () => ipcRenderer.invoke(IpcChannel.campaignCollectFrame),
  onCampaignMosaic: handler => {const listener=(_event:unknown,data:import('../core/features/campaign-mosaic').CampaignMosaic|null)=>handler(data);ipcRenderer.on(IpcChannel.campaignMosaicChanged,listener);return()=>{ipcRenderer.off(IpcChannel.campaignMosaicChanged,listener);};},
  armCampaignSample: request => ipcRenderer.invoke(IpcChannel.campaignSampleArm,request),
  onCampaignSampleResult: handler => {const listener=(_event:unknown,result:Awaited<ReturnType<NonNullable<OverlayApi['captureCampaignSample']>>>)=>handler(result);ipcRenderer.on(IpcChannel.campaignSampleResult,listener);return()=>{ipcRenderer.off(IpcChannel.campaignSampleResult,listener);};},
  captureCampaignSample: request => ipcRenderer.invoke(IpcChannel.campaignSampleCapture,request),
  settings: () => ipcRenderer.invoke(IpcChannel.settingsGet) as Promise<SettingsView>,
  updateSettings: (patch: SettingsPatch) => ipcRenderer.invoke(IpcChannel.settingsUpdate, patch) as Promise<SettingsView>,
  pickGameDir: () => ipcRenderer.invoke(IpcChannel.gameDirPick) as Promise<GameSnapshot>,
  openSettingsWindow: async () => {
    await ipcRenderer.invoke(IpcChannel.settingsWindowOpen);
  },
  setPanelPosition: async (name, x, y, size) => {
    await ipcRenderer.invoke(IpcChannel.panelPositionSet, name, x, y, ...(size ? [size] : []));
  },
  setGameFiles: (readLog, readConfig) =>
    ipcRenderer.invoke(IpcChannel.gameFilesSet, readLog, readConfig) as Promise<GameSnapshot>,
  priceCheck: () => ipcRenderer.invoke(IpcChannel.priceCheckRun) as Promise<PriceCheckView>,
  setUiLanguage: async (lang) => {
    await ipcRenderer.invoke(IpcChannel.uiLanguageSet, lang);
  },
  setVisible: async (visible) => {
    await ipcRenderer.invoke(IpcChannel.overlayVisible, visible);
  },
  setInteractive: async (interactive) => {
    await ipcRenderer.invoke(IpcChannel.overlayInteractive, interactive);
  },
  showDemoCard: async () => {
    await ipcRenderer.invoke(IpcChannel.demoCard);
  },
  dumpDiagnostics: () => ipcRenderer.invoke(IpcChannel.diagnosticsDump) as Promise<string | null>,
  onDemoCard: (handler) => {
    ipcRenderer.on(IpcChannel.demoCard, (_event, payload) => handler(payload as DemoCard));
  },
  onVisibility: (handler) => {
    ipcRenderer.on(IpcChannel.overlayVisible, (_event, payload) => handler(Boolean(payload)));
  },
  onGameWindowUpdate: (handler) => {
    ipcRenderer.on(IpcChannel.gameWindowUpdated, (_event, payload) => handler(payload as GameWindowView));
  },
  onSnapshotUpdate: (handler) => {
    ipcRenderer.on(IpcChannel.snapshotUpdated, (_event, payload) => handler(payload as GameSnapshot));
  },
  onPriceClear: (handler) => { ipcRenderer.on(IpcChannel.priceCheckClear, handler); },
  onPriceResult: (handler) => {
    ipcRenderer.on(IpcChannel.priceCheckResult, (_event, payload) => handler(payload as PriceCheckView));
  },
};

contextBridge.exposeInMainWorld('marketRitual', api);
