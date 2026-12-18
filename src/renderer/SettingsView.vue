<script setup lang="ts">
import DownloadCount from './DownloadCount.vue';
import MechanicHelp from './MechanicHelp.vue';
import type {TutorialTopic} from './tutorials';
import NeverSinkNotice from './NeverSinkNotice.vue';
import PathOfFilterNotice from './PathOfFilterNotice.vue';
import { notificationSounds, type NotificationSound,type NotificationSoundAsset } from '../shared/notification-sound';
import { playNotificationSound, notificationSoundBuffer, stopNotificationSound } from './notification-audio';
import { acceleratorLabel } from '../core/platform/hotkeys';
import InstillingCalculator from './InstillingCalculator.vue';
import CraftingHelper from './CraftingHelper.vue';
import LootFilterEditor from './LootFilterEditor.vue';
import StashSearchBuilder from './StashSearchBuilder.vue';
import EndgameTools from './EndgameTools.vue';
import { defaultEndgame } from '../core/features/endgame';
import { defaultFarmSettings } from '../core/features/farm-journal';
import { defaultAreaGuide } from '../core/features/area-guide';
import ItemFrameOrnament from './ItemFrameOrnament.vue';
import UpdateNotice from './UpdateNotice.vue';
import FavoriteSearches from './FavoriteSearches.vue';
import SearchToolsManager from './SearchToolsManager.vue';
import CampaignRewards from './CampaignRewards.vue';
import CampaignSamples from './CampaignSamples.vue';
import { defaultReplyTexts, editableReplies, validReplyTexts } from '../core/features/offers/quick-replies';
import { computed, watch, onMounted, onBeforeUnmount, reactive, ref, nextTick } from 'vue';
import GameInfo from './GameInfo.vue';
import appIcon from '../../assets/exilecompass-icon-256.png';
import { version as packageVersion } from '../../package.json';
import StashFrameFields from './StashFrameFields.vue';
import type { StashAnchor } from '../core/features/stash/highlight';
import type { StashFrameDraft } from '../shared/ipc';
import KeyPairInput from './KeyPairInput.vue';
import { bundledLeagues, leagueLabel, type League } from '../core/features/market-api/leagues';
import HotkeyInput from './HotkeyInput.vue';
import { moduleActions, moduleHotkeyDefaults } from '../core/platform/hotkeys/modules';
import CurrencyIcon from './CurrencyIcon.vue';
import currencies from '../../data/currencies.json';
import { settingsTabs, type SettingsTab } from './settings-tabs';
import { changelog, upcomingChanges } from '../shared/changelog';
import { validTabProfile, type StashTabProfile } from '../core/features/stash/offer-highlight';
import { I18n, type Dictionary } from '../core/platform/i18n';
import en from '../../locales/en.json';
import ru from '../../locales/ru.json';
import type { BaseCatalogView, GameSnapshot, SettingsPatch, SettingsView as SettingsModel } from '../shared/ipc';
import type { Lang } from '../shared/types';

const i18n = new I18n({ ru: ru as Dictionary, en: en as Dictionary }, 'ru');
const api = window.marketRitual;

const t = (key: string, vars: Record<string, string | number> = {}): string => i18n.t(key, vars);
const lang = ref<Lang>('ru');
const saved = ref(false);
const saving = ref(false);
const appVersion = ref(packageVersion);
const gameAutostartAvailable = ref(false);
const supportError = ref('');
async function openSupport(): Promise<void> {
  supportError.value = '';
  try { await api.openSupport(); } catch { supportError.value = t('about.openFailed'); }
}
const saveError = ref('');
const snapshot = ref<GameSnapshot | null>(null);
const campaignLanguage = computed(() => {
  const gameLanguage = snapshot.value?.config?.language;
  return gameLanguage === 'ru' || gameLanguage === 'en' ? gameLanguage : lang.value;
});
const campaignI18n = computed(() => new I18n({ ru: ru as Dictionary, en: en as Dictionary }, campaignLanguage.value));
const campaignLabel = (key: string, vars?: Record<string, string | number>) => campaignI18n.value.t(key, vars);
const activeTab = ref<SettingsTab | 'price' | 'market'>('general');
const settingsRoot = ref<HTMLElement | null>(null);
const generalTab = ref('application');
const shortcutSearch = ref('');
const shortcutMatches = (label: string, value: string) => {
  const normalize = (text: string) => text.toLocaleLowerCase().replace(/commandorcontrol|control/gu, 'ctrl').replace(/[+\s]+/gu, ' ').trim();
  const haystack = normalize(label + ' ' + acceleratorLabel(value));
  return normalize(shortcutSearch.value).split(' ').every(word => haystack.includes(word));
};
const orderedShortcutActions = ['quick','layouts',...moduleActions.filter(a=>a!=='quick'&&a!=='layouts')] as typeof moduleActions;
const filteredShortcutActions = computed(() => orderedShortcutActions.filter(action => shortcutMatches(t('settings.module.' + action), form.moduleHotkeys[action])));
const hasShortcutMatches = computed(() => filteredShortcutActions.value.length > 0 || shortcutMatches(t('settings.settingsHotkey'), form.openSettingsHotkey) || shortcutMatches(t('settings.priceHotkey'), form.priceCheckHotkey) || shortcutMatches(t('marketSearch.hotkey'), form.openMarketHotkey));
const endgameTab = ref('endgame');
const endgameTabs = ['endgame', 'sekhema', 'chaos', 'ritual', 'expedition', 'temple'];
const generalTabs = ['application', 'game', 'hotkeys'];
const subtabSelections = reactive<Record<string, string>>({ price: 'search', campaign: 'campaign', tools: 'crafting', trading: 'requests' });
const subtabGroups: Record<string, string[]> = { general: generalTabs, price: ['search', 'character', 'currencies', 'saved', 'data'], campaign: ['campaign', 'farm', 'endgame'], tools: ['crafting', 'instilling', 'filter', 'gear', 'stashSearch'], trading: ['requests', 'price', 'market', 'inventory', 'history', 'sales', 'stash'] };
const activeSidebar = computed(() => activeTab.value === 'price' || activeTab.value === 'market' ? 'trading' : activeTab.value);
const currentSubtabs = computed(() => subtabGroups[activeSidebar.value] ?? []);
const activeSubtab = computed({
  get: () => activeTab.value === 'price' || activeTab.value === 'market' ? activeTab.value : activeTab.value === 'general' ? generalTab.value : subtabSelections[activeTab.value],
  set: (value: string) => {
    if(activeSidebar.value === 'trading') { if(value === 'price' || value === 'market') activeTab.value=value; else { activeTab.value='trading';subtabSelections.trading=value; } }
    else if(activeTab.value === 'general') generalTab.value=value;
    else subtabSelections[activeTab.value]=value;
  }
});
watch([activeTab, activeSubtab, endgameTab], async () => {
  await nextTick();
  const content = settingsRoot.value?.querySelector('.settings-content');
  if (content) content.scrollTop = 0;
});
const sectionTutorial = computed<TutorialTopic|undefined>(()=>{
 if(activeTab.value === 'market')return 'search';
 if(activeTab.value === 'price')return 'capture';
 if(activeTab.value === 'trading' && subtabSelections.trading === 'inventory')return 'compare';
 if(activeTab.value === 'campaign' && subtabSelections.campaign === 'endgame' && ['sekhema','chaos','ritual','expedition'].includes(endgameTab.value))return endgameTab.value as TutorialTopic;
 return undefined;
});
let stopModuleShortcut: (() => void) | undefined;
onBeforeUnmount(() => stopModuleShortcut?.());
const filterItem=ref('');
const loaded = ref(false);
const loadError = ref('');
const refreshing = ref(false);
const leagueEntries = ref<League[]>(bundledLeagues('ru'));
const detectedLeague = ref<string | null>(null);
const leagueLoading = ref(false), leagueStale = ref(false);
async function loadLeagues(refresh = false) {
  if (!api.leagues) return;
  leagueLoading.value = true;
  const requested = lang.value;
  try { const result = await api.leagues(requested, refresh); if (lang.value !== requested) return; leagueEntries.value = result.entries; detectedLeague.value = result.detected; leagueStale.value = result.stale; }
  catch { leagueStale.value = true; leagueEntries.value = bundledLeagues(lang.value); }
  finally { leagueLoading.value = false; }
}
watch(lang, () => { leagueEntries.value = bundledLeagues(lang.value); void loadLeagues(); });
const catalogViews = ref<BaseCatalogView[]>([]);
const updatingCatalogs = ref(false);
const catalogError = ref('');
async function updateCatalogs(refresh = false): Promise<void> {
  if (updatingCatalogs.value) return;
  updatingCatalogs.value = true; catalogError.value = '';
  try { catalogViews.value = await api.baseCatalogs(refresh); }
  catch { catalogError.value = t('settings.catalogError'); }
  finally { updatingCatalogs.value = false; }
}
const pendingOffers = ref(0);
function onTabKey(event: KeyboardEvent, tab: SettingsTab): void {
  const index = settingsTabs.indexOf(tab);
  let next = index;
  if (event.key === 'ArrowDown') next = (index + 1) % settingsTabs.length;
  else if (event.key === 'ArrowUp') next = (index - 1 + settingsTabs.length) % settingsTabs.length;
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = settingsTabs.length - 1;
  else return;
  event.preventDefault();
  activeTab.value = settingsTabs[next]!;
  document.getElementById('settings-tab-' + activeTab.value)?.focus();
}
function previewLanguage(): void {
  i18n.setLang(form.uiLanguage === 'auto' ? (navigator.language.startsWith('ru') ? 'ru' : 'en') : form.uiLanguage);
  lang.value = i18n.language;
}

let notificationUploadGeneration=0,notificationAlive=true;
onBeforeUnmount(()=>{notificationAlive=false;notificationUploadGeneration++;});
function removeNotification(){notificationUploadGeneration++;stopNotificationSound();form.soundCustom=undefined;form.soundPreset='classic';}
const notificationInput=ref<HTMLInputElement>(),notificationError=ref('');
function previewNotification(){if(form.soundPreset==='custom')void playNotificationSound(form.soundVolume,form.soundPreset,form.soundCustom);else void playNotificationSound(form.soundVolume,form.soundPreset);}
async function importNotification(event:Event){const input=event.target as HTMLInputElement,file=input.files?.[0];input.value='';if(!file)return;const generation=++notificationUploadGeneration;notificationError.value='';const extension=/\.(mp3|wav|ogg)$/iu.exec(file.name)?.[1]?.toLowerCase();if(!extension||!file.size||file.size>1000000||file.name.length>120){notificationError.value='settings.soundInvalid';return;}try{const bytes=new Uint8Array(await file.arrayBuffer());let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);const asset={name:file.name,data:'data:audio/'+(extension==='mp3'?'mpeg':extension)+';base64,'+btoa(binary)};await notificationSoundBuffer(asset);if(!notificationAlive||generation!==notificationUploadGeneration)return;form.soundCustom=asset;form.soundPreset='custom';previewNotification();}catch{if(notificationAlive&&generation===notificationUploadGeneration)notificationError.value='settings.soundInvalid';}}
const form = reactive({
  areaGuide: { ...defaultAreaGuide },
  overlayTheme: 'ornate' as 'ornate' | 'simple',
  windowOpacity: 90,
  farm: { ...defaultFarmSettings },
  endgame: defaultEndgame(),
  uiLanguage: 'auto' as 'auto' | Lang,
  league: '',
  manualInstallDir: '',
  readLog: false,
  readConfig: false,
  priceCheckEnabled: true,
  showQuestHints: true,
  characterLevel: '' as number | string, characterStrength: '' as number | string, characterDexterity: '' as number | string, characterIntelligence: '' as number | string,
  launchWithGame: false,
  leagueMode: 'auto' as 'auto' | 'manual',
  openSettingsHotkey: 'Shift+Space',
  openMarketHotkey: 'Shift+R',
  moduleHotkeys: { ...moduleHotkeyDefaults },
  priceCheckHotkey: 'Shift+E',
  priceMaxListings: 10,
  priceStatus: 'online' as 'any' | 'online' | 'onlineleague',
  pricePlacement: 'center' as 'center' | 'cursor',
  windowX: 0,
  windowY: 0,
  windowW: 1920,
  windowH: 1080,
  hasWindow: false,
  correctionX: 0,
  correctionY: 0,
  correctionW: 0,
  correctionH: 0,
  showWindowFrame: false,
  stashTabs: [] as StashTabProfile[],
  doNotDisturb: false,
  showTradeConversation: true,
  replyTexts: structuredClone(defaultReplyTexts),
  soundEnabled: true,
  soundVolume: 0.6,
  soundPreset: 'classic' as NotificationSound,
  soundCustom: undefined as NotificationSoundAsset|undefined,
  anchorOriginX: 0.6,
  anchorOriginY: 0.25,
  anchorCellW: 0.025,
  anchorCellH: 0.045,
  hasAnchor: false,
});

const frameSize = computed(() => snapshot.value?.gameWindow ? { width: snapshot.value.gameWindow.width, height: snapshot.value.gameWindow.height } : null);
function resetTradeReplies(): void { form.replyTexts = structuredClone(defaultReplyTexts); }
const defaultAnchor = computed<StashAnchor>({
  get: () => ({ originX: form.anchorOriginX, originY: form.anchorOriginY, cellWidth: form.anchorCellW, cellHeight: form.anchorCellH }),
  set: anchor => { form.hasAnchor = true; form.anchorOriginX = anchor.originX; form.anchorOriginY = anchor.originY; form.anchorCellW = anchor.cellWidth; form.anchorCellH = anchor.cellHeight; },
});
const frameTarget = ref<StashTabProfile | 'default' | null>(null);
const frameEditing = ref(false);
const frameError = ref('');
const frameDraft = computed<StashFrameDraft | null>(() => {
  const target = frameTarget.value;
  if (target === null || !(activeTab.value === 'trading' && subtabSelections.trading === 'stash')) return null;
  const draft = target === 'default' ? { label: t('stashFrame.default'), kind: 'normal' as const, anchor: defaultAnchor.value } : { label: target.name || t('stashFrame.unnamed'), kind: target.kind, anchor: target.anchor };
  if (!validTabProfile({ ...draft, name: 'frame' })) return null;
  return draft;
});
watch(frameDraft, async draft => {
  try { await api.previewStashFrame(draft ? JSON.parse(JSON.stringify(draft)) : null); }
  catch { frameError.value = t('stashFrame.error'); }
}, { deep: true });
async function editFrame(target: StashTabProfile | 'default', anchor: StashAnchor): Promise<void> {
  if (frameEditing.value) return;
  frameTarget.value = null; frameEditing.value = true; frameError.value = '';
  try {
    await api.previewStashFrame(null);
    const result = await api.editStashFrame({ label: target === 'default' ? t('stashFrame.default') : target.name || t('stashFrame.unnamed'), kind: target === 'default' ? 'normal' : target.kind, anchor: { ...anchor } });
    if (result) {
      if (target === 'default') { defaultAnchor.value = result; form.hasAnchor = true; }
      else if (form.stashTabs.includes(target)) target.anchor = result;
      frameTarget.value = target;
    }
  } catch { frameError.value = t('stashFrame.error'); }
  finally { frameEditing.value = false; }
}
onBeforeUnmount(() => { void api.previewStashFrame(null).catch(() => {}); });

function apply(model: SettingsModel): void {
  form.uiLanguage = model.uiLanguage;
  form.league = model.league;
  form.manualInstallDir = model.manualInstallDir ?? '';
  form.readLog = model.gameFiles.readLog;
  form.areaGuide = { ...defaultAreaGuide, ...model.areaGuide };
  form.overlayTheme = model.overlayTheme ?? 'ornate';
  form.windowOpacity = model.windowOpacity ?? 90;
  form.farm = { ...defaultFarmSettings, ...model.farm };
  form.endgame = model.endgame ?? defaultEndgame();
  form.readConfig = model.gameFiles.readConfig;
  form.priceCheckEnabled = model.priceCheckEnabled;
  form.showQuestHints=model.showQuestHints??true;
  form.openSettingsHotkey = model.openSettingsHotkey ?? model.hotkeys.openSettings ?? 'Shift+Space';
  form.openMarketHotkey = model.openMarketHotkey ?? model.hotkeys.openMarket ?? 'Shift+R';
  form.moduleHotkeys = { ...moduleHotkeyDefaults, ...model.moduleHotkeys };
  appVersion.value = model.appVersion ?? packageVersion;
  form.characterLevel = model.characterStats?.level ?? ''; form.characterStrength = model.characterStats?.strength ?? ''; form.characterDexterity = model.characterStats?.dexterity ?? ''; form.characterIntelligence = model.characterStats?.intelligence ?? '';
  form.launchWithGame = model.launchWithGame ?? false;
  gameAutostartAvailable.value = model.gameAutostartAvailable ?? false;
  form.leagueMode = model.leagueMode ?? 'auto';
  detectedLeague.value = model.detectedLeague ?? null;
  form.priceCheckHotkey = model.priceCheckHotkey;
  form.priceMaxListings = model.priceMaxListings;
  form.priceStatus = model.priceStatus;
  form.pricePlacement = model.pricePlacement;
  form.hasWindow = Boolean(model.gameWindow);
  form.hasAnchor = Boolean(model.anchor);
  form.correctionX = model.windowCorrection.x;
  form.correctionY = model.windowCorrection.y;
  form.correctionW = model.windowCorrection.width;
  form.correctionH = model.windowCorrection.height;
  form.showWindowFrame = model.showWindowFrame;
  form.stashTabs = structuredClone(model.stashTabs);
  form.doNotDisturb = model.doNotDisturb;
  form.showTradeConversation = model.showTradeConversation ?? true;
  form.replyTexts = structuredClone(model.replyTexts ?? defaultReplyTexts);
  form.soundEnabled = model.sound.enabled;
  form.soundVolume = model.sound.volume;
  form.soundPreset = model.sound.preset ?? 'classic';
  form.soundCustom = model.sound.custom?{...model.sound.custom}:undefined;
  if (model.gameWindow) {
    form.hasWindow = true;
    form.windowX = model.gameWindow.x;
    form.windowY = model.gameWindow.y;
    form.windowW = model.gameWindow.width;
    form.windowH = model.gameWindow.height;
  }
  if (model.anchor) {
    form.hasAnchor = true;
    form.anchorOriginX = model.anchor.originX;
    form.anchorOriginY = model.anchor.originY;
    form.anchorCellW = model.anchor.cellWidth;
    form.anchorCellH = model.anchor.cellHeight;
  }
  i18n.setLang(model.uiLanguage === 'auto' ? (navigator.language.startsWith('ru') ? 'ru' : 'en') : model.uiLanguage);
  lang.value = i18n.language;
}

function useDetected(): void {
  const rect = snapshot.value?.windowState.detected;
  if (!rect) return;
  form.windowX = rect.x; form.windowY = rect.y;
  form.windowW = rect.width; form.windowH = rect.height;
  form.hasWindow = true;
}

async function resetFrame(): Promise<void> {
  form.hasWindow = false;
  form.correctionX = form.correctionY = form.correctionW = form.correctionH = 0;
  await save();
}

function addStashTab(): void {
  form.stashTabs.push({ name: '', kind: 'normal', anchor: {
    originX: form.hasAnchor ? form.anchorOriginX : 0,
    originY: form.hasAnchor ? form.anchorOriginY : 0,
    cellWidth: form.hasAnchor ? form.anchorCellW : 0,
    cellHeight: form.hasAnchor ? form.anchorCellH : 0,
  } });
}
const calibrating = ref(false);
const calibrationMessage = ref('');
async function captureTab(tab: StashTabProfile, folder = false): Promise<void> {
  if (calibrating.value) return;
  calibrating.value = true; calibrationMessage.value = t(folder ? 'settings.folderCaptureWait' : 'settings.tabCaptureWait');
  try {
    const button = await api.stashCapture();
    if (button && form.stashTabs.includes(tab)) { if (folder && tab.folder) tab.folder.button = button; else if (!folder) tab.button = button; calibrationMessage.value = t('settings.tabCaptureDone'); }
    else calibrationMessage.value = t('settings.tabCaptureError');
  } catch { calibrationMessage.value = t('settings.tabCaptureError'); }
  finally { calibrating.value = false; }
}
function changeTabKind(tab: StashTabProfile): void {
  const factor = tab.kind === 'quad' ? 0.5 : 2;
  tab.anchor.cellWidth *= factor;
  tab.anchor.cellHeight *= factor;
}

async function save(): Promise<void> {
  if (saving.value) return;
  saveError.value = '';
  if (form.hasAnchor && !validTabProfile({ name: 'default', kind: 'normal', anchor: defaultAnchor.value })) { activeTab.value = 'trading'; subtabSelections.trading = 'stash'; saveError.value = t('stashFrame.invalid'); return; }
  if (form.stashTabs.length > 100 || !form.stashTabs.every(validTabProfile) || new Set(form.stashTabs.map(tab => tab.name.trim())).size !== form.stashTabs.length) { activeTab.value = 'trading'; subtabSelections.trading = 'stash'; saveError.value = t('settings.invalidTabs'); return; }
  if (!validReplyTexts(form.replyTexts)) { activeTab.value = 'trading'; subtabSelections.trading = 'requests'; saveError.value = t('settings.tradeRepliesInvalid'); return; }
  saving.value = true;
  try {
    const patch: SettingsPatch = {
      priceCheckEnabled: form.priceCheckEnabled,
      showQuestHints: form.showQuestHints,
      characterStats: { level: form.characterLevel === '' ? null : Number(form.characterLevel), strength: form.characterStrength === '' ? null : Number(form.characterStrength), dexterity: form.characterDexterity === '' ? null : Number(form.characterDexterity), intelligence: form.characterIntelligence === '' ? null : Number(form.characterIntelligence) },
      launchWithGame: form.launchWithGame,
      leagueMode: form.leagueMode,
      openSettingsHotkey: form.openSettingsHotkey.trim(),
      openMarketHotkey: form.openMarketHotkey.trim(),
      moduleHotkeys: { ...form.moduleHotkeys },
      priceCheckHotkey: form.priceCheckHotkey.trim(),
      priceMaxListings: form.priceMaxListings,
      priceStatus: form.priceStatus,
      stashTabs: form.stashTabs.map(tab => ({ ...tab, name: tab.name.trim(), anchor: { ...tab.anchor }, ...(tab.folder ? { folder: { ...tab.folder, name: tab.folder.name.trim() } } : {}) })),
      doNotDisturb: form.doNotDisturb,
      showTradeConversation: form.showTradeConversation,
      replyTexts: form.replyTexts,
      sound: { enabled: form.soundEnabled, volume: form.soundVolume, preset: form.soundPreset,custom:form.soundCustom },
      windowCorrection: { x: form.correctionX, y: form.correctionY, width: form.correctionW, height: form.correctionH },
      showWindowFrame: form.showWindowFrame,
      uiLanguage: form.uiLanguage,
      league: form.league,
      areaGuide: { ...form.areaGuide },
      overlayTheme: form.overlayTheme,
      windowOpacity: form.windowOpacity,
      farm: { ...form.farm },
      endgame: form.endgame,
      gameFiles: { readLog: form.readLog, readConfig: form.readConfig },
      pricePlacement: form.pricePlacement,
      manualInstallDir: form.manualInstallDir.trim() === '' ? null : form.manualInstallDir.trim(),
      gameWindow: form.hasWindow
        ? { x: form.windowX, y: form.windowY, width: form.windowW, height: form.windowH }
        : null,
      anchor: form.hasAnchor
        ? { originX: form.anchorOriginX, originY: form.anchorOriginY, cellWidth: form.anchorCellW, cellHeight: form.anchorCellH }
        : null,
    };
    await api.updateSettings(JSON.parse(JSON.stringify(patch)) as SettingsPatch);
    snapshot.value = await api.snapshot();
    saved.value = true;
    setTimeout(() => (saved.value = false), 2000);
  } catch (error) {
    const message = (error instanceof Error ? error.message : String(error)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '').slice(0, 300);
    saveError.value = /hotkeys must be different/i.test(message) ? t('settings.shortcutConflict') : /hotkey is unavailable/i.test(message) ? t('settings.shortcutUnavailable') : /clone/i.test(message) ? t('settings.saveTransferError') : t('settings.saveErrorDetail', { message });
  } finally { saving.value = false; }
}

async function pickDir(): Promise<void> {
  snapshot.value = await api.pickGameDir();
  form.manualInstallDir = snapshot.value?.installDir ?? form.manualInstallDir;
}


async function reload(): Promise<void> {
  try {
    const [settings, state, offers] = await Promise.all([api.settings(), api.snapshot(), api.offers()]);
    apply(settings); snapshot.value = state; pendingOffers.value = offers.active.length;
    loaded.value = true; loadError.value = '';
    if (settings.showChangelog) {
      activeTab.value = 'changelog';
      await nextTick();
      void api.markChangelogSeen().catch(() => {});
    }
  } catch { loadError.value = t('settings.loadError'); }
}
async function refreshData(): Promise<void> {
  refreshing.value = true;
  try { snapshot.value = await api.snapshot(); loadError.value = ''; }
  catch { loadError.value = t('settings.loadError'); }
  finally { refreshing.value = false; }
}

onMounted(() => {
  void api.takeFilterItem?.().then(text=>{if(text){filterItem.value=text;activeTab.value='tools';subtabSelections.tools='filter';}});
  api.onItemTransfer?.(item=>{if(item.target==='filter'){void api.takeFilterItem?.();filterItem.value=item.text;activeTab.value='tools';subtabSelections.tools='filter';}});
  stopModuleShortcut = api.onModuleShortcut?.(async action => {
    if (!['filter', 'relics', 'rewards', 'waystone', 'templates', 'stash'].includes(action)) return;
    activeTab.value = action === 'stash' ? 'trading' : action === 'filter' ? 'tools' : action === 'templates' ? 'price' : 'campaign';
    if (action === 'stash') subtabSelections.trading = 'stash';
    if (action === 'filter') subtabSelections.tools = 'filter';
    if (action === 'templates') subtabSelections.price = 'saved';
    if (action === 'rewards') subtabSelections.campaign = 'campaign';
    if (action === 'relics') { subtabSelections.campaign = 'endgame'; endgameTab.value = 'sekhema'; }
    if (action === 'waystone') { subtabSelections.campaign = 'endgame'; endgameTab.value = 'endgame'; }
    await nextTick();
    const target = settingsRoot.value?.querySelector<HTMLElement>('[data-module-section="' + action + '"]');
    if (!target) return;
    let node: HTMLElement | null = target;
    while (node) { if (node instanceof HTMLDetailsElement) node.open = true; node = node.parentElement; }
    target.scrollIntoView?.({ block: 'nearest' });
  });
  void loadLeagues();
  void updateCatalogs();
  document.body.classList.add('settings-window');
  void reload();
  api.onOffersUpdate(state => { pendingOffers.value = state.active.length; });
  api.onSnapshotUpdate(state => { snapshot.value = state; });
  api.onGameWindowUpdate((state) => {
    if (snapshot.value) {
      snapshot.value.windowState = state;
      snapshot.value.gameWindow = state.bounds;
    }
  });
});

onBeforeUnmount(() => { document.body.classList.remove('settings-window'); stopNotificationSound(); });
</script>

<template>
  <div ref="settingsRoot" class="settings settings-shell" :data-language="lang" :data-overlay-theme="form.overlayTheme">
    <aside class="settings-sidebar">
      <div class="settings-brand"><img :src="appIcon" class="settings-brand-icon" alt="" /><span>{{ t('app.title') }} <span class="settings-brand-version">| v. {{ appVersion }}</span></span><small>{{ acceleratorLabel(form.openSettingsHotkey) }}</small></div>
      <nav class="settings-nav" role="tablist" aria-orientation="vertical" :aria-label="t('settings.title')">
        <button v-for="tab in settingsTabs" :id="'settings-tab-' + tab" :key="tab" role="tab" :aria-controls="'settings-panel-' + tab" :aria-selected="activeSidebar === tab" :tabindex="activeSidebar === tab ? 0 : -1" :class="{ active: activeSidebar === tab }" @click="activeTab = tab" @keydown="onTabKey($event, tab)">{{ t('settings.tab.' + tab) }}</button>
      </nav>
    </aside>
    <main class="settings-main">
      <header class="settings-header"><ItemFrameOrnament variant="rare" class="settings-header-ornament" /><h1>{{ t('settings.tab.' + activeSidebar) }}</h1><span class="muted">{{ t('settings.title') }}</span></header>
      <nav v-if="currentSubtabs.length" class="settings-subtabs" role="tablist" :aria-label="t('settings.tab.' + activeSidebar)"><button v-for="tab in currentSubtabs" :key="tab" :data-subtab="tab" :id="'settings-subtab-' + activeSidebar + '-' + tab" type="button" role="tab" :aria-selected="activeSubtab === tab" :class="{ active: activeSubtab === tab }" @click="activeSubtab = tab">{{ t(activeTab === 'general' ? 'settings.general.' + tab : 'settings.' + activeSidebar + 'Tab.' + tab) }}</button></nav>
      <nav v-if="activeTab === 'campaign' && subtabSelections.campaign === 'endgame'" class="settings-price-subtabs settings-endgame-subtabs" role="tablist" :aria-label="t('settings.campaignTab.endgame')"><button v-for="tab in endgameTabs" :key="tab" :data-endgame-subtab="tab" type="button" role="tab" :aria-selected="endgameTab === tab" :class="{active: endgameTab === tab}" @click="endgameTab = tab">{{t(tab === 'endgame' ? 'settings.endgameTab.maps' : 'settings.campaignTab.'+tab)}}</button></nav>
      <nav v-if="activeTab === 'price'" class="settings-price-subtabs" role="tablist" :aria-label="t('settings.tab.price')"><button v-for="tab in subtabGroups.price" :key="tab" type="button" role="tab" :aria-selected="subtabSelections.price === tab" :class="{active: subtabSelections.price === tab}" @click="subtabSelections.price = tab">{{t('settings.priceTab.'+tab)}}</button></nav>
      <div class="settings-content">
        <UpdateNotice v-if="activeTab !== 'about'" compact :t="t" />
        <p v-if="loadError" class="status warn">{{ loadError }}</p>
        <div :id="'settings-panel-' + activeTab" role="tabpanel" :aria-labelledby="activeSidebar === activeTab ? 'settings-tab-' + activeTab : 'settings-subtab-trading-' + activeTab" tabindex="0">
          <p v-if="activeTab !== 'tools'" class="settings-section-description">{{ t('settings.help.' + activeTab + (activeTab === 'price' ? '.' + subtabSelections.price : activeTab === 'campaign' && subtabSelections.campaign === 'endgame' ? '.' + endgameTab : activeTab === 'market' ? '' : activeSubtab ? '.' + activeSubtab : '')) }} <MechanicHelp v-if="sectionTutorial" :key="sectionTutorial" :topic="sectionTutorial" :t="t"/></p>
          <template v-if="activeTab === 'general'">

            <section v-show="generalTab === 'application'" class="settings-module-section"><div class="settings-module-launch" data-module-launch="quick"><div class="settings-module-intro"><h2>{{t('quick.title')}}</h2><p class="muted">{{t('settings.quickLaunchHint')}}</p></div><div class="settings-module-controls"><button type="button" class="tool-launch-button" @click="api.openModule?.('quick')">{{t('settings.moduleOpen')}}</button><span class="module-shortcut muted">{{form.moduleHotkeys.quick?acceleratorLabel(form.moduleHotkeys.quick):t('settings.shortcutUnassigned')}}</span><button type="button" class="tool-launch-button" @click="activeTab='general';generalTab='hotkeys'">{{t('settings.general.hotkeys')}}</button></div></div></section>
            <section v-show="generalTab === 'application'">
              <h2>{{ t('settings.startup') }}</h2>
              <label class="check"><input v-model="form.launchWithGame" data-setting="launch-with-game" type="checkbox" :disabled="!gameAutostartAvailable" />{{ t('settings.launchWithGame') }}</label>
              <p class="status">{{ t('settings.launchWithGameHint') }}</p>
              <p v-if="!gameAutostartAvailable" class="status">{{ t('settings.autostartPackagedOnly') }}</p>
            </section>
            <section v-show="generalTab === 'application'">
              <h2>{{ t('ui.language') }}</h2>

              <label>{{ t('ui.language') }}<select v-model="form.uiLanguage" @change="previewLanguage"><option value="auto">{{ t('settings.languageAuto') }}</option><option value="ru">Русский</option><option value="en">English</option></select></label>
            </section>
            <section v-show="generalTab === 'application'">
              <h2>{{ t('settings.appearance') }}</h2>
              <label>{{ t('settings.overlayTheme') }}<select v-model="form.overlayTheme"><option value="ornate">{{ t('settings.themeOrnate') }}</option><option value="simple">{{ t('settings.themeSimple') }}</option></select></label>
              <p class="status">{{ t('settings.themeHint') }}</p>
            <label>{{ t('settings.windowOpacity', { value: form.windowOpacity }) }}<input v-model.number="form.windowOpacity" :disabled="form.overlayTheme === 'simple'" type="range" min="30" max="100" step="1" /></label>
            <p class="status">{{ t('settings.windowOpacityHint') }}</p>
            </section>
            <section v-show="generalTab === 'game'">
              <h2>{{ t('settings.section.game') }}</h2>
              <label>{{ t('settings.gameDir') }}<div class="row"><input v-model="form.manualInstallDir" :placeholder="t('settings.gameDirPlaceholder')" /><button @click="pickDir">{{ t('settings.pickDir') }}</button></div></label>
            </section>
            <section v-show="generalTab === 'game'">
              <h2>{{ t('gameFiles.title') }}</h2>
              <label class="check"><input v-model="form.readConfig" type="checkbox" />{{ t('gameFiles.enableConfig') }}</label>
              <p class="status game-file-hint">{{ t('gameFiles.configHint') }}</p>
              <label class="check"><input v-model="form.readLog" type="checkbox" />{{ t('gameFiles.enableLog') }}</label>
              <p class="status game-file-hint">{{ t('gameFiles.logHint') }}</p>
              <p class="status warn">{{ t('gameFiles.warn') }}</p>
            </section>
            <section v-show="generalTab === 'hotkeys'" class="settings-shortcuts">
              <p class="status">{{ t('settings.shortcutsHint') }}</p><label>{{t('settings.shortcutsSearch')}}<input v-model="shortcutSearch" name="shortcutSearch" type="search" :placeholder="t('settings.shortcutsSearchHint')" /></label><p v-if="!hasShortcutMatches" class="status">{{t('settings.shortcutsEmpty')}}</p>
              <details v-show="shortcutMatches(t('settings.settingsHotkey'), form.openSettingsHotkey)" class="settings-group"><summary>{{ t('settings.settingsHotkey') }}<span>{{ acceleratorLabel(form.openSettingsHotkey) }}</span></summary><HotkeyInput v-model="form.openSettingsHotkey" :t="t" /></details>
              <details v-show="shortcutMatches(t('settings.priceHotkey'), form.priceCheckHotkey)" class="settings-group"><summary>{{ t('settings.priceHotkey') }}<span>{{ acceleratorLabel(form.priceCheckHotkey) }}</span></summary><KeyPairInput v-model="form.priceCheckHotkey" :t="t" /></details>
              <details v-show="shortcutMatches(t('marketSearch.hotkey'), form.openMarketHotkey)" class="settings-group"><summary>{{ t('marketSearch.hotkey') }}<span>{{ acceleratorLabel(form.openMarketHotkey) }}</span></summary><HotkeyInput v-model="form.openMarketHotkey" :t="t" /></details>
              <details v-for="action in filteredShortcutActions" :key="action" class="settings-group" :data-shortcut="action"><summary>{{ t('settings.module.' + action) }}<span>{{ form.moduleHotkeys[action] ? acceleratorLabel(form.moduleHotkeys[action]) : t('settings.shortcutUnassigned') }}</span></summary><HotkeyInput v-model="form.moduleHotkeys[action]" :t="t" /><button v-if="form.moduleHotkeys[action]" type="button" @click="form.moduleHotkeys[action] = ''">{{ t('settings.shortcutDisable') }}</button></details>
            </section>
          </template>
          <section v-else-if="activeTab === 'price'">
            <div v-show="subtabSelections.price === 'data'" class="settings-single-group"><h2>{{ t('settings.priceGroup.data') }}</h2><div class="settings-group-body">
            <p class="status">{{ t('settings.catalogHint') }}</p>
            <p v-for="entry in catalogViews" :key="entry.locale" class="status">{{ entry.locale.toUpperCase() }}: {{ entry.count }} · {{ new Date(entry.updatedAt).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-GB') }}<span v-if="entry.statCount"> · {{ t('settings.statCatalogCount') }}: {{ entry.statCount }}<span v-if="entry.statUpdatedAt"> · {{ new Date(entry.statUpdatedAt).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-GB') }}</span></span></p>
            <button :disabled="updatingCatalogs" @click="updateCatalogs(true)">{{ t(updatingCatalogs ? 'settings.catalogUpdating' : 'settings.catalogRefresh') }}</button>
            <p v-if="catalogError" class="status warn" role="alert">{{ catalogError }}</p>
            </div></div><div v-show="subtabSelections.price === 'search'" class="settings-single-group"><h2>{{ t('settings.priceGroup.search') }}</h2><div class="settings-group-body">
            <label class="check"><input v-model="form.priceCheckEnabled" type="checkbox" />{{ t('settings.priceEnabled') }}</label>
            <label class="check"><input v-model="form.showQuestHints" name="showQuestHints" type="checkbox"/>{{t('settings.showQuestHints')}}</label><p class="status">{{t('settings.showQuestHintsHint')}}</p>
            <label>{{ t('settings.leagueMode') }}<select v-model="form.leagueMode"><option value="auto">{{ t('settings.leagueAuto') }}</option><option value="manual">{{ t('settings.leagueManual') }}</option></select></label>
            <p v-if="form.leagueMode === 'auto'" class="status">{{ detectedLeague ? t('settings.leagueDetected') + ': ' + leagueLabel(leagueEntries.find(entry => entry.id === detectedLeague) ?? { id: detectedLeague, text: detectedLeague, realm: 'poe2' }, lang, leagueEntries) : t('settings.leagueUnknown') }}</p>
            <label>{{ t(form.leagueMode === 'auto' ? 'settings.leagueFallback' : 'settings.league') }}<select v-model="form.league" :disabled="!form.priceCheckEnabled"><option v-if="!leagueEntries.some(entry => entry.id === form.league)" :value="form.league">{{ form.league }}</option><option v-for="entry in leagueEntries" :key="entry.id" :value="entry.id">{{ leagueLabel(entry, lang, leagueEntries) }}</option></select></label>
            <button :disabled="leagueLoading" @click="loadLeagues(true)">{{ t('settings.leagueRefresh') }}</button>
            <p v-if="leagueStale" class="status warn">{{ t('settings.leagueStale') }}</p>
            <label>{{ t('settings.priceStatus') }}<select v-model="form.priceStatus" :disabled="!form.priceCheckEnabled"><option value="online">{{ t('settings.priceStatus.online') }}</option><option value="onlineleague">{{ t('settings.priceStatus.onlineleague') }}</option><option value="any">{{ t('settings.priceStatus.any') }}</option></select></label>
            <label>{{ t('settings.priceListings') }}<input v-model.number="form.priceMaxListings" type="number" min="1" max="10" :disabled="!form.priceCheckEnabled" /></label>
            <p class="status">{{ t('settings.hoverCaptureHint') }}</p>
            <label>{{ t('settings.pricePlacement') }}<select v-model="form.pricePlacement"><option value="center">{{ t('settings.priceCenter') }}</option><option value="cursor">{{ t('settings.priceCursor') }}</option></select></label>
            <p class="status">{{ t('settings.priceCloseHint') }}</p>
            <p class="status warn">{{ t('price.baseOnly') }}</p>
            </div></div><div v-show="subtabSelections.price === 'character'" class="settings-single-group"><h2>{{ t('settings.characterStats') }}</h2><div class="settings-group-body">
            <p class="status">{{ t('settings.characterStatsHint') }}</p>
            <div class="grid4 character-stats">
              <label>{{ t('settings.characterLevel') }}<input v-model="form.characterLevel" data-character="level" type="number" min="1" max="100" step="1" /></label>
              <label>{{ t('settings.characterStrength') }}<input v-model="form.characterStrength" data-character="strength" type="number" min="0" max="20000" step="1" /></label>
              <label>{{ t('settings.characterDexterity') }}<input v-model="form.characterDexterity" data-character="dexterity" type="number" min="0" max="20000" step="1" /></label>
              <label>{{ t('settings.characterIntelligence') }}<input v-model="form.characterIntelligence" data-character="intelligence" type="number" min="0" max="20000" step="1" /></label>
            </div>
            </div></div><div v-show="subtabSelections.price === 'currencies'" class="currency-legend settings-single-group"><h2>{{ t('price.currencies') }}</h2>
              <div v-for="currency in currencies.entries" :key="currency.id" class="currency-legend-row"><CurrencyIcon :currency="currency.id" :language="lang" /><span>{{ lang === 'ru' ? currency.ru : currency.en }}</span><code>{{ currency.id }}</code></div>
            </div>
            <details v-show="subtabSelections.price === 'saved'" class="settings-group"><summary>{{ t('settings.excludedSellers') }}</summary><div class="settings-group-body"><SearchToolsManager :language="lang" mode="excluded" /></div></details>
            <details v-show="subtabSelections.price === 'saved'" class="settings-group"><summary>{{ t('settings.module.favorites') }}</summary><div class="settings-group-body"><FavoriteSearches :language="lang" :t="t" /></div></details>
            <details v-show="subtabSelections.price === 'saved'" class="settings-group" data-module-section="templates"><summary>{{ t('settings.module.templates') }}</summary><div class="settings-group-body"><SearchToolsManager :language="lang" mode="templates" /></div></details>
          </section>
          <section v-else-if="activeTab === 'market'">
            <button type="button" class="market-open" @click="api.showMarketSearch()">{{ t('marketSearch.open') }}</button>
          </section>
          <section v-else-if="activeTab === 'campaign'" class="campaign-settings">
            <div v-show="subtabSelections.campaign === 'campaign'" class="campaign-settings-group" role="group" aria-labelledby="campaign-group-campaign">
              <h2 id="campaign-group-campaign">{{ t('settings.campaignGroup.campaign') }}</h2>
              <details class="settings-group"><summary>{{t('campaignSamples.title')}}<span class="development-badge">{{t('campaignSamples.development')}}</span></summary><div class="settings-group-body"><CampaignSamples :language="campaignLanguage" :t="t" /></div></details>
              <details class="settings-group">
                <summary>{{ t('areaGuide.title') }}</summary>
                <div class="campaign-settings-body">
                  <p class="tool-description">{{t('campaignMap.settingsHelp')}}</p>
                  <button type="button" class="tool-launch-button" @click="api.openModule?.('campaignMap')">{{t('campaignMap.open')}}</button>
                  <label class="check"><input v-model="form.areaGuide.enabled" type="checkbox" />{{ t('areaGuide.enable') }}</label>
                  <template v-if="form.areaGuide.enabled">
                    <p class="status">{{ t(form.readLog ? 'areaGuide.hint' : 'areaGuide.logRequired') }}</p>
                    <label class="check"><input v-model="form.areaGuide.showBosses" type="checkbox" />{{ t('areaGuide.showBosses') }}</label>
                    <label>{{ t('areaGuide.opacity', { value: form.areaGuide.opacity }) }}<input v-model.number="form.areaGuide.opacity" type="range" min="30" max="100" step="1" /></label>
                  </template>
                </div>
              </details>
              <details class="settings-group">
                <summary data-module-section="rewards">{{ campaignLabel('campaignRewards.title') }}</summary>
                <div class="campaign-settings-body">
                  <CampaignRewards :language="campaignLanguage" :t="campaignLabel" />
                </div>
              </details>
            </div>
            <div v-show="subtabSelections.campaign === 'farm'" class="campaign-settings-group" role="group" aria-labelledby="campaign-group-farm">
              <h2 id="campaign-group-farm">{{ t('settings.campaignGroup.farm') }}</h2>
                <div class="campaign-settings-body">
                  <label class="check"><input v-model="form.farm.enabled" type="checkbox" />{{ t('farm.enable') }}</label>
                  <template v-if="form.farm.enabled">
                    <p class="status">{{ t(form.readLog ? 'farm.hint' : 'areaGuide.logRequired') }}</p>
                    <label>{{ t('areaGuide.opacity', { value: form.farm.opacity }) }}<input v-model.number="form.farm.opacity" type="range" min="30" max="100" step="1" /></label>
                  </template>
                </div>
            </div>
            <div v-show="subtabSelections.campaign === 'endgame'" class="campaign-settings-group" role="group" aria-labelledby="campaign-group-endgame">
              <h2 v-show="endgameTab === 'endgame'" id="campaign-group-endgame">{{ t('settings.campaignGroup.endgame') }}</h2>
              <EndgameTools v-model="form.endgame" :section="endgameTab" :language="campaignLanguage" :t="t" />
            </div>
          </section>
          <section v-else-if="activeTab === 'tools'" class="campaign-settings">
            <div v-show="subtabSelections.tools === 'stashSearch'" class="settings-tool-body"><button class="tool-launch-button" @click="api.showUtility?.('stashSearch')">{{t('tools.openCraft')}}</button><StashSearchBuilder :restore-settings="true" :t="t" :language="lang"/></div>
            <div v-show="subtabSelections.tools === 'gear'" class="settings-tool-body"><p class="tool-description">{{t('gear.help')}} <MechanicHelp topic="gear" :t="t"/></p><button class="tool-launch-button" @click="api.showUtility?.('gear')">{{t('gear.title')}}</button></div>
            <div v-show="subtabSelections.tools === 'instilling'" class="settings-tool-body"><InstillingCalculator v-model="form.endgame.instillingOwned" :t="t" :language="lang"><template #actions><button class="tool-launch-button" @click="api.showUtility?.('instilling')">{{t('tools.openCraft')}}</button></template></InstillingCalculator></div>
            <div v-show="subtabSelections.tools === 'crafting'" class="settings-tool-body">
              <CraftingHelper :t="t"><template #actions><button class="tool-launch-button" @click="api.showCrafting?.()">{{ t('tools.openCraft') }}</button></template></CraftingHelper>
            </div>
            <div v-show="subtabSelections.tools === 'filter'" data-module-section="filter" class="settings-tool-body"><LootFilterEditor :t="t" :language="lang" :initial-text="filterItem" /></div>
          </section>
          <section v-else-if="activeTab === 'game'">
            <h2>{{ t('section.client') }}</h2>
            <div class="buttons"><button :disabled="refreshing" @click="refreshData">{{ refreshing ? t('settings.loading') : t('settings.refreshGame') }}</button></div>
            <p class="status">{{ t('settings.refreshHint') }}</p>
            <GameInfo :snapshot="snapshot" :t="t" />
          </section>
          <section v-else-if="activeTab === 'overlay'">
              <div class="settings-module-launch" data-module-launch="layouts"><div class="settings-module-intro"><h2>{{t('layouts.title')}}</h2><p class="muted">{{t('settings.layoutsLaunchHint')}}</p></div><div class="settings-module-controls"><button type="button" class="tool-launch-button" @click="api.openModule?.('layouts')">{{t('settings.moduleOpen')}}</button><span class="module-shortcut muted">{{form.moduleHotkeys.layouts?acceleratorLabel(form.moduleHotkeys.layouts):t('settings.shortcutUnassigned')}}</span><button type="button" class="tool-launch-button" @click="activeTab='general';generalTab='hotkeys'">{{t('settings.general.hotkeys')}}</button></div></div>
            <h2>{{ t('settings.section.window') }}</h2>
            <p class="status">{{ t('window.' + (snapshot?.windowState.source ?? 'unavailable')) }}</p>
            <p v-if="snapshot?.gameWindow" class="status">X: {{ snapshot.gameWindow.x }} · Y: {{ snapshot.gameWindow.y }} · {{ snapshot.gameWindow.width }} × {{ snapshot.gameWindow.height }}</p>
            <p v-if="snapshot?.windowState.error" class="status warn">{{ t('window.readError') }}</p>
            <label class="check"><input v-model="form.showWindowFrame" type="checkbox" />{{ t('settings.showFrame') }}</label>
            <h2>{{ t('settings.correction') }}</h2>
            <div class="grid4">
              <label>Δ X<input v-model.number="form.correctionX" type="number" min="-10000" max="10000" /></label>
              <label>Δ Y<input v-model.number="form.correctionY" type="number" min="-10000" max="10000" /></label>
              <label>{{ t('settings.width') }} Δ<input v-model.number="form.correctionW" type="number" min="-10000" max="10000" /></label>
              <label>{{ t('settings.height') }} Δ<input v-model.number="form.correctionH" type="number" min="-10000" max="10000" /></label>
            </div>
            <p class="status">{{ t('settings.correctionHint') }}</p>
            <div class="buttons"><button @click="resetFrame">{{ t('settings.resetFrame') }}</button><button :disabled="!snapshot?.windowState.detected" @click="useDetected">{{ t('settings.copyDetected') }}</button></div>
            <label class="check"><input v-model="form.hasWindow" type="checkbox" />{{ t('settings.useWindowRect') }}</label>
            <div class="grid4">
              <label>X<input v-model.number="form.windowX" type="number" :disabled="!form.hasWindow" /></label>
              <label>Y<input v-model.number="form.windowY" type="number" :disabled="!form.hasWindow" /></label>
              <label>{{ t('settings.width') }}<input v-model.number="form.windowW" type="number" :disabled="!form.hasWindow" /></label>
              <label>{{ t('settings.height') }}<input v-model.number="form.windowH" type="number" :disabled="!form.hasWindow" /></label>
            </div>
            <p class="status">{{ t('settings.windowHint') }}</p>
          </section>
          <section v-else-if="activeTab === 'trading' && ['history','sales'].includes(subtabSelections.trading!)" class="settings-tool-body"><button class="tool-launch-button" @click="api.showUtility?.(subtabSelections.trading as 'history'|'sales')">{{t(subtabSelections.trading+'.title')}}</button></section>
          <section v-else-if="activeTab === 'trading' && subtabSelections.trading === 'inventory'" class="settings-tool-body"><button class="tool-launch-button" @click="api.showUtility?.('inventory')">{{t('inventory.title')}}</button></section>
          <template v-else-if="activeTab === 'trading' && subtabSelections.trading === 'stash'">
            <section>
              <h2>{{ t('settings.section.anchor') }}</h2>
              <label class="check"><input v-model="form.hasAnchor" type="checkbox" />{{ t('settings.useAnchor') }}</label>
              <StashFrameFields v-model="defaultAnchor" kind="normal" :size="frameSize" :label="t('stashFrame.default')" :t="t" @preview="frameTarget = $event ? 'default' : null" @edit="editFrame('default', $event)" />
              <p class="status">{{ t('settings.anchorHint') }}</p>
            </section>
            <section>
              <p v-if="frameError" class="status warn" role="alert">{{ frameError }}</p>
              <h2>{{ t('settings.stashTabs') }}</h2><p class="status">{{ t('settings.stashTabsHint') }}</p>
              <details v-for="(tab, index) in form.stashTabs" :key="index" class="stash-profile settings-group"><summary>{{ tab.name || t('settings.newStashTab') }}</summary>
                <label>{{ t('settings.tabName') }}<input v-model="tab.name" maxlength="200" /></label>
                <label>{{ t('settings.tabKind') }}<select v-model="tab.kind" @change="changeTabKind(tab)"><option value="normal">12 × 12</option><option value="quad">24 × 24</option></select></label>
                <StashFrameFields v-model="tab.anchor" :kind="tab.kind" :size="frameSize" :label="tab.name" :t="t" @preview="frameTarget = $event ? tab : null" @edit="editFrame(tab, $event)" />
                <label class="check"><input type="checkbox" :checked="!!tab.folder" @change="($event.target as HTMLInputElement).checked ? tab.folder = { name: 'Trade', delayMs: 350 } : delete tab.folder" />{{ t('settings.inFolder') }}</label>
                <div v-if="tab.folder" class="stash-folder">
                  <label>{{ t('settings.folderName') }}<input v-model="tab.folder.name" data-profile-field="folder-name" maxlength="200" :placeholder="t('settings.folderPlaceholder')" /></label>
                  <p class="status">{{ t('settings.folderHint') }}</p>
                  <button :disabled="calibrating" @click="captureTab(tab, true)">{{ t('settings.folderCapture') }}</button>
                  <p v-if="tab.folder.button" class="status">{{ t('settings.folderButtonSaved') }} {{ Math.round(tab.folder.button.x * 1000) / 10 }}%, {{ Math.round(tab.folder.button.y * 1000) / 10 }}%</p>
                  <label>{{ t('settings.folderDelay') }}<input v-model.number="tab.folder.delayMs" type="number" min="100" max="2000" step="50" /></label>
                </div>
                <p class="status">{{ t('settings.tabCaptureHint') }}</p>
                <button :disabled="calibrating" @click="captureTab(tab)">{{ t('settings.tabCapture') }}</button>
                <p v-if="tab.button" class="status">{{ t('settings.tabButtonSaved') }} {{ Math.round(tab.button.x * 1000) / 10 }}%, {{ Math.round(tab.button.y * 1000) / 10 }}% · {{ tab.button.windowWidth }} × {{ tab.button.windowHeight }}</p>
                <button v-if="tab.button" @click="delete tab.button">{{ t('settings.tabButtonRemove') }}</button>
                <button @click="frameTarget = null; form.stashTabs.splice(index, 1)">{{ t('settings.removeTab') }}</button>
              </details>
              <p v-if="calibrationMessage" class="status" role="status">{{ calibrationMessage }}</p>
              <button @click="addStashTab">{{ t('settings.addTab') }}</button>
            </section>
          </template>
          <section v-else-if="activeTab === 'about'" class="about-app">
            <header class="about-app-header">
              <img :src="appIcon" class="about-app-icon" alt="" />
              <div class="about-app-intro"><h2>{{ t('app.title') }}</h2><p>{{ t('about.description') }}</p></div>
            </header>
            <dl class="about-details">
              <dt>{{ t('about.developer') }}</dt><dd>Nicolayka</dd>
              <dt>{{ t('about.version') }}</dt><dd>{{ appVersion }}</dd>
              <dt>{{ t('about.license') }}</dt><dd>MIT</dd>
              <dt>{{t('about.downloads')}}</dt><dd><DownloadCount :t="t" :language="lang" /></dd>
            </dl>
            <h3>{{ t('about.community') }}</h3>
            <a href="https://discord.gg/9kdv7sntmn" @click.prevent="openSupport">Discord · discord.gg/9kdv7sntmn</a>
            <p v-if="supportError" class="status warn" role="alert">{{ supportError }}</p>
            <UpdateNotice :t="t" />
            <details class="settings-group component-licenses"><summary>{{t('thirdParty.title')}}</summary><div class="settings-group-body"><NeverSinkNotice :t="t" /><PathOfFilterNotice :t="t" /></div></details>
          </section>
          <section v-else-if="activeTab === 'changelog'" class="settings-changelog">
            <article class="upcoming-changes"><h3>{{t('changelog.upcoming')}}</h3><ul><li v-for="entry in [...upcomingChanges[lang].added,...upcomingChanges[lang].changed]" :key="entry">{{entry}}</li></ul></article>
            <details v-for="release in changelog" :key="release.version" :open="release.version === changelog[0]?.version">
              <summary>{{ release.version }}</summary>
              <template v-for="group in (['added', 'changed'] as const)" :key="group">
                <template v-if="release[lang][group].length">
                  <h3>{{ t('changelog.' + group) }}</h3>
                  <ul><li v-for="entry in release[lang][group]" :key="entry">{{ entry }}</li></ul>
                </template>
              </template>
            </details>
          </section>
          <section v-else-if="activeTab === 'trading'">
            <h2>{{ t('settings.section.trading') }}</h2><p class="status">{{ t('settings.tradingHint') }}</p>
            <p class="tool-description trade-log-warning">{{t('settings.tradingLogWarning')}}</p>
            <label class="check"><input v-model="form.doNotDisturb" type="checkbox" />{{ t('settings.dnd') }}</label>
            <label class="check"><input v-model="form.showTradeConversation" name="showTradeConversation" type="checkbox" />{{ t('settings.showTradeConversation') }}</label>
            <p class="status">{{ t('settings.showTradeConversationHint') }}</p>
            <label class="check"><input v-model="form.soundEnabled" type="checkbox" />{{ t('settings.tradeSound') }}</label>
            <label>{{ t('settings.soundPreset') }}<select v-model="form.soundPreset" @change="previewNotification()"><option v-for="preset in notificationSounds" :key="preset" :value="preset">{{ t('settings.soundPreset.' + preset) }}</option><option v-if="form.soundCustom" value="custom">{{form.soundCustom.name}}</option></select></label>
            <label>{{ t('settings.soundVolume') }} · {{ Math.round(form.soundVolume * 100) }}%<input v-model.number="form.soundVolume" type="range" min="0" max="1" step="0.05" @change="previewNotification()" /></label>
            <button type="button" @click="previewNotification()">{{ t('settings.soundPreview') }}</button><div class="row"><button type="button" @click="notificationInput?.click()">{{t('settings.soundUpload')}}</button><button v-if="form.soundCustom" type="button" @click="removeNotification">{{t('settings.soundRemove')}}</button></div><input ref="notificationInput" type="file" accept=".mp3,.wav,.ogg,audio/*" hidden @change="importNotification"/><p class="muted">{{t('settings.soundUploadHint')}}</p><p v-if="notificationError" class="warn" role="alert">{{t(notificationError)}}</p>
            <p class="status">{{ t('offers.pending') }}: {{ pendingOffers }}</p>
            <button @click="api.showOffers()">{{ t('settings.openOffers') }}</button>
            <h2>{{ t('settings.tradeReplies') }}</h2>
            <p class="status">{{ t('settings.tradeRepliesHint') }}</p>
            <fieldset v-for="action in editableReplies" :key="action" class="trade-reply-template">
              <legend>{{ t('offers.action.' + action) }}</legend>
              <label v-for="locale in ['ru', 'en'] as const" :key="locale">
                {{ locale.toUpperCase() }}
                <input v-model="form.replyTexts[action][locale]" :data-trade-reply="action + '-' + locale" maxlength="500" />
              </label>
            </fieldset>
            <button type="button" class="trade-replies-reset" @click="resetTradeReplies">{{ t('settings.tradeRepliesReset') }}</button>
          </section>
        </div>
      </div>
      <footer class="settings-footer"><p v-if="saveError" class="status warn" role="alert">{{ saveError }}</p><span v-else-if="saved" class="status ok">{{ t('settings.saved') }}</span><span v-else class="muted">{{ t('settings.saveHint') }}</span><button class="primary" :disabled="!loaded || saving" @click="save">{{ t('settings.save') }}</button></footer>
    </main>
  </div>
</template>

<style scoped>
.settings-module-launch{display:flex;flex-direction:column;gap:12px}
.settings-module-intro h2{margin:0 0 6px}
.settings-module-intro p{margin:0;font-size:12px;line-height:1.5;max-width:680px}
.settings-module-controls{display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding-top:10px;border-top:1px solid #6b604144}
.settings-module-controls .module-shortcut{font-family:inherit;font-size:12px;font-weight:400;line-height:1.25;color:var(--muted);white-space:nowrap}
.settings-module-controls button:last-child{margin-left:auto}
section:not(.settings-module-section)>.settings-module-launch{padding-bottom:16px;margin-bottom:16px;border-bottom:1px solid #6b604155}
</style>
