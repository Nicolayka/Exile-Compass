<script setup lang="ts">
import { playNotificationSound, stopNotificationSound } from './notification-audio';
import {captureProgressKey} from './capture-progress';
import ItemToolActions from './ItemToolActions.vue';
import QuickMenu from './QuickMenu.vue';
import ItemHistory from './ItemHistory.vue';
import GearPlanner from './GearPlanner.vue';
import LayoutEditor from './LayoutEditor.vue';
import SalesLedger from './SalesLedger.vue';
import {activeLayout,livePins} from './layout-state';
import StashSearchBuilder from './StashSearchBuilder.vue';
import ExpeditionHelper from './ExpeditionHelper.vue';
import PriceContext from './PriceContext.vue';
import TempleProjection from './TempleProjection.vue';
import TemplePlanner from './TemplePlanner.vue';
import UtilityWindow from './UtilityWindow.vue';
import InstillingSession from './InstillingSession.vue';
import RitualHelper from './RitualHelper.vue';
import InventoryComparison from './InventoryComparison.vue';
import CraftingHelper from './CraftingHelper.vue';
import ChaosHelper from './ChaosHelper.vue';
import TrialLive from './TrialLive.vue';
import TrialProjection from './TrialProjection.vue';
import { initialTrialLiveState, trialProjectionReady } from '../core/features/trial-projection';
import AtlasCard from './AtlasCard.vue';
import type { AtlasCard as AtlasModel } from '../core/features/atlas-guide';
import { campaignGuide } from '../core/features/area-guide';
import type { AreaGuideView } from '../shared/ipc';
import FarmJournal from './FarmJournal.vue';
import CampaignMap from './CampaignMap.vue';
import PanelPin from './PanelPin.vue';
import type { FarmView } from '../core/features/farm-journal';
import UpdateNotice from './UpdateNotice.vue';
import { computed, nextTick, onMounted, onBeforeUnmount, reactive, ref, watch } from 'vue';
import ItemTooltip from './ItemTooltip.vue';
import ItemComparison from './ItemComparison.vue';
import InfoTip from './InfoTip.vue';
import FavoriteSearches from './FavoriteSearches.vue';
import PriceFilters from './PriceFilters.vue';
import MarketSearch from './MarketSearch.vue';
import CurrencyIcon from './CurrencyIcon.vue';
import StashFrameOverlay from './StashFrameOverlay.vue';
import OffersPanel from './OffersPanel.vue';
import { capturedOfferTooltip } from '../core/features/offers/item-preview';
import type { ItemTooltip as TooltipModel } from '../core/features/price-check/tooltip';
import { highlightOffer } from '../core/features/stash/offer-highlight';
import { I18n, type Dictionary } from '../core/platform/i18n';
import { cellScreenRect, toOverlayLocal } from '../core/features/stash/highlight';
import { clampPanelPosition } from '../core/platform/window/panels';
import en from '../../locales/en.json';
import ru from '../../locales/ru.json';
import type { StashFrameView, DemoCard, GameSnapshot, PriceCheckView, TradeState } from '../shared/ipc';
import { validPanelSize, type Lang, type Point, type Rect, type Size } from '../shared/types';

const i18n = new I18n({ ru: ru as Dictionary, en: en as Dictionary }, 'ru');
const api = window.marketRitual;
const captureProgress=ref<{kind?:'trial'|'campaign'|'chaos'|'temple';phase:string;seconds?:number;error?:string}|null>(null);
let captureNoticeTimer:ReturnType<typeof setTimeout>|undefined;
onBeforeUnmount(()=>clearTimeout(captureNoticeTimer));
const overlayTheme = ref<'ornate' | 'simple'>('ornate');
const windowOpacity = ref(90);
const updateVisible = ref(false);
const startupVisible = ref(false);
let startupTimer: ReturnType<typeof setTimeout> | undefined;
let announcedGamePid: number | undefined;
const atlas = ref<AtlasModel | null>(null);
const trialRooms = ref<import('../core/features/endgame').TrialRoom[]>([]);
const trialOpen = ref(false);
const trialProjectionOpen = ref(false);
const trialMapVisible = ref(false);
let stopTrialMapVisibility: (()=>void) | undefined;
watch([trialOpen,trialProjectionOpen],()=>{trialMapVisible.value=false;void api.watchTrialMap?.(trialOpen.value&&trialProjectionOpen.value);});
onBeforeUnmount(()=>{stopTrialMapVisibility?.();void api.watchTrialMap?.(false);});
const trialProjectionState = ref(initialTrialLiveState());
const trialProjectionReadyNow = computed(() => trialProjectionReady(trialRooms.value, stage()));
const utilityOpen = ref<'instilling'|'ritual'|'quick'|'history'|'gear'|'layouts'|'sales'|'stashSearch'|'expedition'|'temple'|null>(null);
const inventorySeed=ref(''),craftSeed=ref(''),inventorySeedId=ref(0);
const inventoryOpen = ref(false);
const craftingOpen = ref(false);
let mosaicCleanup:(()=>void)|undefined;
onBeforeUnmount(()=>mosaicCleanup?.());
let moduleShortcutCleanup: (() => void) | undefined;
onBeforeUnmount(() => moduleShortcutCleanup?.());
const craftingEditing = ref(false);
function craftingFocus(focused: boolean) { craftingEditing.value = focused; void api.setMarketInputFocus(focused); }
const chaosOpen = ref(false);
const chaosPinned = ref(false);
const chaosRules = ref('');
const riskCombinations=ref<import('../core/features/risk-combinations').RiskCombination[]>([]);
const chaosPosition = computed(() => place('chaos', { x: 30, y: 80 }));
const trialPinned = ref(false);
const trialPosition = computed(() => place('trial', { x: 20, y: 80 }));
const atlasEditing = ref(false);
const atlasPinned = ref(false);
const atlasPosition = computed(() => place('atlas', { x: Math.max(0, viewport.width - 308), y: 16 }));
function atlasInputFocus(focused: boolean): void {
  if (atlasEditing.value === focused) return;
  atlasEditing.value = focused;
  void api.setAtlasInputFocus?.(focused);
}
const guide = ref<AreaGuideView | null>(null);
const guideVisible = ref(false);
let stopTempleProjection:(()=>void)|undefined;
onBeforeUnmount(()=>stopTempleProjection?.());
const templeProjection=ref<{plan:import('../core/features/temple').TemplePlan;candidate?:import('../core/features/temple').TempleRoomId}|null>(null);
const campaignMapOpen = ref(false);
const campaignMosaic=ref<import('../core/features/campaign-mosaic').CampaignMosaic|null>(null);
const campaignMapPanel=ref<InstanceType<typeof CampaignMap>|null>(null);
const campaignChoices=ref<{id:string;areaId:string;kind:'sample'|'layout'}[]>([]),campaignChoice=ref(''),campaignMapError=ref('');let campaignLoadEpoch=0;
async function loadCampaignChoice(id:string){if(!api.readCampaignMap)return;const epoch=++campaignLoadEpoch;try{const mosaic=await api.readCampaignMap(id);if(epoch!==campaignLoadEpoch||!campaignMapOpen.value)return;campaignChoice.value=id;campaignMosaic.value=mosaic;campaignMapError.value='';await nextTick();campaignMapPanel.value?.showControls();}catch{if(epoch===campaignLoadEpoch)campaignMapError.value='campaignMap.loadError';}}
async function openCampaignMap(){campaignMapOpen.value=true;activePanel.value='campaignMap';await nextTick();campaignMapPanel.value?.showControls();if(!api.listCampaignMaps)return;try{campaignChoices.value=await api.listCampaignMaps();if(campaignMosaic.value){const id=campaignMosaic.value.instanceKey.startsWith('import:')?'layout:'+campaignMosaic.value.instanceKey.slice(7):'sample:'+campaignMosaic.value.sourceSampleId;campaignChoice.value=campaignChoices.value.find(c=>c.id===id)?.id??campaignChoices.value.find(c=>c.areaId===campaignMosaic.value?.areaId)?.id??'';}if(!campaignMosaic.value){const choice=campaignChoices.value.find(c=>c.areaId===guide.value?.id)??campaignChoices.value[0];if(choice)await loadCampaignChoice(choice.id);}}catch{campaignMapError.value='campaignMap.loadError';}}
function closeCampaignMap(){campaignLoadEpoch++;campaignMapOpen.value=false;void api.setInteractive(false);}
const guidePin = ref<Point | null>(null);
const guideEl = ref<HTMLElement | null>(null);
const farmView = ref<FarmView | null>(null);
const farmEl = ref<HTMLElement | null>(null);
const farmHidden = ref(false);
const farmPin = ref<Point | null>(null);
function toggleFarmPin(): void {
  farmPin.value = farmPin.value ? null : { ...farmPosition.value };
}
function showFarm(view: FarmView | null) {
  if (!view || view.current?.startedAt !== farmView.value?.current?.startedAt) farmHidden.value = false;
  farmView.value = view;
}
let guideTimer: ReturnType<typeof setTimeout> | undefined;
function pauseGuideTimer() { clearTimeout(guideTimer); }
const guideNext = computed(() => guide.value?.route?.next ? campaignGuide[guide.value.route.next] : undefined);
const guideEntry = computed(() => guide.value ? campaignGuide[guide.value.id] : undefined);
function restartGuideTimer() {
  clearTimeout(guideTimer);
  if (!guidePin.value) guideTimer = setTimeout(() => { guideVisible.value = false; }, 12000);
}
function showGuide(view: AreaGuideView | null) {
  if (view) guide.value = view;
  if (view?.progressOnly) return;
  guideVisible.value = !!view;
  restartGuideTimer();
}
function toggleGuidePin() {
  guidePin.value = guidePin.value ? null : { ...guidePosition.value };
  restartGuideTimer();
}
onBeforeUnmount(() => clearTimeout(guideTimer));

const lang = ref<Lang>('ru');
const guideLanguage = computed(() => {
  const gameLanguage = snapshot.value?.config?.language;
  return gameLanguage === 'ru' || gameLanguage === 'en' ? gameLanguage : lang.value;
});
const guideTextIndex = computed(() => guideLanguage.value === 'ru' ? 0 : 1);
const guideI18n = computed(() => new I18n({ ru: ru as Dictionary, en: en as Dictionary }, guideLanguage.value));
const guideLabel = (key: string, vars?: Record<string, string | number>) => guideI18n.value.t(key, vars);

const snapshot = ref<GameSnapshot | null>(null);
watch(() => snapshot.value?.windowState, state => {
  if (!state?.processId || !state.foreground || !state.detected || state.processId === announcedGamePid) return;
  announcedGamePid = state.processId;
  startupVisible.value = true;
  clearTimeout(startupTimer);
  startupTimer = setTimeout(() => { startupVisible.value = false; }, 5500);
});
onBeforeUnmount(() => clearTimeout(startupTimer));
const card = ref<DemoCard | null>(null);
const price = ref<PriceCheckView | null>(null);
const activePanel = ref('');
function activateOverlayPanel(event: Event): void {
  const target = event.target;
  const panel = target instanceof Element ? target.closest<HTMLElement>('[data-overlay-panel]') : null;
  if (panel?.dataset.overlayPanel) activePanel.value = panel.dataset.overlayPanel;
}
const sendingWhisper = ref(false);
const sentWhispers = reactive(new Set<string>());
const whisperStatus = ref('');
const openedWhisper = ref<string | null>(null);
const whisperFromComparison = ref(false);
const comparisonMessageEl = ref<HTMLElement | null>(null);
const equipped = ref<import('../core/features/price-check/comparison').ComparisonItem | null>(null);
const comparisonEntries = ref<import('../core/features/price-check/comparison').ComparisonEntry[]>([]);
const comparisonOpen = ref(false);
const favoritesOpen = ref(false);
watch(favoritesOpen, open => { if (open) activePanel.value = 'favorites'; });
const favoritesPanel = ref<InstanceType<typeof FavoriteSearches> | null>(null);
function closeFavorites(): void { favoritesOpen.value = false; void api.setPriceInputFocus(false); }
const hasEquippedBase = computed(() => !!price.value?.marketSearch && !!equipped.value);
const ownComparisonBase = computed(() => hasEquippedBase.value ? equipped.value : price.value?.comparisonItem);
const comparisonBase = computed(() => ownComparisonBase.value ?? comparisonEntries.value[0]?.item);
const comparisonCandidates = computed(() => ownComparisonBase.value ? comparisonEntries.value : comparisonEntries.value.slice(1));
const comparisonCount = computed(() => comparisonEntries.value.length + Number(!!ownComparisonBase.value));
function openComparison(): void {
  hover.value = null;
  openedWhisper.value = null;
  comparisonOpen.value = true;
  activePanel.value = 'comparison';
}
function closeComparison(): void {
  comparisonOpen.value = false;
  if (whisperFromComparison.value) openedWhisper.value = null;
  if (activePanel.value === 'comparison') activePanel.value = price.value?.marketSearch ? 'market' : 'price';
}
function isCompared(id?: string): boolean {
  return comparisonEntries.value.some(entry => entry.id === id);
}
function removeComparison(id: string): void {
  comparisonEntries.value = comparisonEntries.value.filter(entry => entry.id !== id);
  if (openedWhisper.value === id) openedWhisper.value = null;
  if (!comparisonEntries.value.length) closeComparison();
}
function showComparison(id: string): void {
  const listing = price.value?.listings?.find(entry => entry.id === id);
  if (!listing?.comparison) return;
  if (isCompared(id)) {
    if (comparisonOpen.value) removeComparison(id);
    else openComparison();
    return;
  }
  if (comparisonCount.value >= 5) return;
  comparisonEntries.value.push({ id, item: listing.comparison, seller: listing.account,
    whisperText: listing.canWhisper ? listing.whisperText : undefined });
  openComparison();
}
function moveComparison(position: Point): void {
  panels.comparison = {...(panels.comparison??snapshot.value?.panels.comparison),...position};
  void api.setPanelPosition('comparison', position.x, position.y);
}
const whisperListing = computed(() => {
  if (whisperFromComparison.value) {
    const entry = comparisonEntries.value.find(item => item.id === openedWhisper.value);
    return entry && { id: entry.id, account: entry.seller, whisperText: entry.whisperText };
  }
  return price.value?.listings?.find(listing => listing.id === openedWhisper.value);
});
function showWhisper(id?: string, fromComparison = false): void {
  hover.value = null;
  if (!fromComparison) closeComparison();
  whisperStatus.value = '';
  openedWhisper.value = openedWhisper.value === id && whisperFromComparison.value === fromComparison ? null : id ?? null;
  whisperFromComparison.value = fromComparison;
}
watch(() => price.value?.searchVersion, () => { openedWhisper.value = null; });
watch(comparisonCount, count => {
  if (count > 5) comparisonEntries.value = comparisonEntries.value.slice(0, comparisonEntries.value.length - (count - 5));
});
watch(() => price.value?.checkId, () => {
  comparisonEntries.value = [];
  comparisonOpen.value = false;
  openedWhisper.value = null;
});
async function writeSeller(listingId?: string): Promise<void> {
  const current = price.value;
  if (!listingId || !current?.checkId || current.searchVersion === undefined || sendingWhisper.value) return;
  sendingWhisper.value = true; whisperStatus.value = '';
  try {
    const result = await api.whisperPrice(current.checkId, current.searchVersion, listingId);
    if (result.ok) sentWhispers.add(current.checkId + ':' + listingId);
    whisperStatus.value = t(result.ok ? 'price.whisperSent' : 'price.whisperFailed');
  } catch { whisperStatus.value = t('price.whisperFailed'); }
  finally { sendingWhisper.value = false; }
}
watch(() => price.value?.checkId, () => { sentWhispers.clear(); whisperStatus.value = ''; });
const browsingPrice = ref(false);
const browseError = ref('');
const excludingSeller = ref(false);
async function excludeSeller(account: string) {
  if (excludingSeller.value || browsingPrice.value || refiningPrice.value) return;
  excludingSeller.value = true; hover.value = null; openedWhisper.value = null;
  try { await api.changeSearchTools({ kind: 'exclude', account }); await browsePrice({}); }
  catch { browseError.value = lang.value === 'en' ? 'Could not exclude seller' : 'Не удалось исключить продавца'; }
  finally { excludingSeller.value = false; }
}
async function browsePrice(options: { page?: number; sort?: import('../core/features/market-api/query').PriceSort; order?: 'asc' | 'desc' }): Promise<void> {
  const current = price.value;
  if (!current?.checkId || current.searchVersion === undefined || browsingPrice.value || refiningPrice.value) return;
  browsingPrice.value = true; browseError.value = '';
  try { const result = await api.browsePrice(current.checkId, current.searchVersion, options); if (!result.ok) browseError.value = t('price.filters.' + result.code); }
  catch { browseError.value = t('price.filters.error'); }
  finally { browsingPrice.value = false; }
}
function listedAge(indexed: string): string {
  const time = Date.parse(indexed); if (!Number.isFinite(time)) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - time) / 60000));
  return t(minutes < 60 ? 'price.listed.minutes' : minutes < 1440 ? 'price.listed.hours' : 'price.listed.days', { count: minutes < 60 ? minutes : minutes < 1440 ? Math.floor(minutes / 60) : Math.floor(minutes / 1440) });
}
const sortFields = computed(() => ['price', ...(['normal','magic','rare','unique'].includes(price.value?.sourceItem?.rarity ?? '') ? ['rarity'] : []), 'ilvl', ...(price.value?.modifiers?.some(row => row.computed && row.candidates.length) ? ['dps','pdps','edps'] : []), 'indexed'] as import('../core/features/market-api/query').PriceSort[]);
const refiningPrice = ref(false);
const stashFrame = ref<StashFrameView | null>(null);
const trade = ref<TradeState | null>(null);
const offersPanelOpen = ref(false);
const offersPinned = ref(false);
const offersPosition = ref<Point>();
function moveOffers(position: Point): void {
  offersPosition.value = position;
  void api.setPanelPosition('offers', position.x, position.y);
}
const offerHighlightTarget = ref<{ id: string; tab: string } | null>(null);
const offerItemPreviews = reactive<Record<string, TooltipModel>>({});
let highlightTimer: number | null = null;

function setOfferHighlight(target: { id: string; tab: string } | null): void {
  if (highlightTimer !== null) clearTimeout(highlightTimer);
  offerHighlightTarget.value = target;
  // The log cannot detect manual tab changes; keep the frame temporary.
  highlightTimer = target ? window.setTimeout(() => { offerHighlightTarget.value = null; }, 8000) : null;
}
function applyTrade(next: TradeState): void {
  if (trade.value && next.revision <= trade.value.revision) return;
  trade.value = next;
  for (const id of Object.keys(offerItemPreviews)) {
    if (![...next.active, ...next.history].some(offer => offer.id === id)) delete offerItemPreviews[id];
  }
  if (offerHighlightTarget.value && next.selectedId !== offerHighlightTarget.value.id) setOfferHighlight(null);
  if (next.notify && !next.doNotDisturb) {
    offersPanelOpen.value = true;
    activePanel.value = 'offers';
    if (next.sound.enabled) void playNotificationSound(next.sound.volume, next.sound.preset,next.sound.custom);
  }
}
function hideOffers(): void {
  offersPanelOpen.value = false;
  setOfferHighlight(null);
}
onBeforeUnmount(() => { if (highlightTimer !== null) clearTimeout(highlightTimer); stopNotificationSound(); });

const t = (key: string, vars: Record<string, string | number> = {}, count?: number): string => i18n.t(key, vars, count);

/** Позиции панелей — отдельное состояние: их двигает пользователь, рамки тайника к ним не привязаны. */
const panels = reactive<Record<string, Point>>({});
const sizes = reactive<Record<string, Size>>({
  price: { width: 420, height: 320 },
  cards: { width: 420, height: 180 },
  favorites: { width: 480, height: 480 },
});

const priceEl = ref<HTMLElement | null>(null);
const cardsEl = ref<HTMLElement | null>(null);

/** Реальный размер важнее оценки: панель растёт по содержимому, и зажимать её нужно по факту. */
const measureObservers = new Map<string, ResizeObserver>();
type ResizablePanel = 'areaGuide' | 'farmJournal' | 'market';
const resizableDefaults: Record<ResizablePanel, Size> = {
  areaGuide: { width: 360, height: 245 },
  farmJournal: { width: 300, height: 180 },
  market: { width: 520, height: 460 },
};
function isResizablePanel(name: string): name is ResizablePanel {
  return Object.hasOwn(resizableDefaults, name);
}
const resizedPanels = reactive<Partial<Record<ResizablePanel, Size>>>({});
const resizeWrites = new Map<ResizablePanel, ReturnType<typeof setTimeout>>();
function requestedSize(name: ResizablePanel): Size {
  return resizedPanels[name] ?? snapshot.value?.panels[name]?.size ?? resizableDefaults[name];
}
function saveResize(name: ResizablePanel): void {
  clearTimeout(resizeWrites.get(name));
  resizeWrites.delete(name);
  const position = resizablePosition(name);
  void api.setPanelPosition(name, position.x, position.y, requestedSize(name));
}
function rememberResize(name: ResizablePanel, element: HTMLElement): void {
  if (!element.offsetWidth || !element.offsetHeight) return;
  const size = { width: Math.round(parseFloat(element.style.width)), height: Math.round(parseFloat(element.style.height)) };
  if (!validPanelSize(size)) return;
  const previous = requestedSize(name);
  // The native resize handle changes the inline dimensions. Viewport clamps only affect layout.
  if (size.width === previous.width && size.height === previous.height) return;
  panels[name] = { x: element.offsetLeft, y: element.offsetTop };
  resizedPanels[name] = size;
  clearTimeout(resizeWrites.get(name));
  resizeWrites.set(name, setTimeout(() => saveResize(name), 180));
}
onBeforeUnmount(() => {
  for (const observer of measureObservers.values()) observer.disconnect();
  for (const name of resizeWrites.keys()) saveResize(name);
});
function measure(name: string, element: HTMLElement | null): void {
  if (!element) return;
  const read = (): void => {
    if (!element.offsetWidth) return;
    sizes[name] = { width: element.offsetWidth, height: element.offsetHeight };
    if (isResizablePanel(name)) rememberResize(name, element);
  };
  read();
  measureObservers.get(name)?.disconnect();
  const observer = new ResizeObserver(read);
  observer.observe(element);
  measureObservers.set(name, observer);
}

const viewport = reactive({ width: window.innerWidth, height: window.innerHeight });
const marketMounted = ref(false);
const marketOpen = ref(false);
const marketEl = ref<HTMLElement | null>(null);
const marketResultsEl = ref<HTMLElement | null>(null);
const equippedSeconds = ref<number | null>(null);
const equippedFailed = ref(false);
let equippedTimer: ReturnType<typeof setInterval> | undefined;
let equippedRequest = 0;
function cancelEquippedCapture(): void {
  equippedRequest++;
  clearInterval(equippedTimer);
  if (equippedSeconds.value !== null) void api.cancelMarketEquipped();
  equippedSeconds.value = null;
}
async function captureEquipped(): Promise<void> {
  if (!marketEl.value || equippedSeconds.value !== null) return;
  const { x, y, width, height } = marketEl.value.getBoundingClientRect();
  const request = ++equippedRequest;
  equippedFailed.value = false;
  equippedSeconds.value = 3;
  equippedTimer = setInterval(() => {
    equippedSeconds.value = Math.max(0, (equippedSeconds.value ?? 0) - 1);
  }, 1000);
  try {
    const item = await api.captureMarketEquipped({ x, y, width, height });
    if (request === equippedRequest && marketOpen.value) {
      if (item) equipped.value = item;
      else equippedFailed.value = true;
    }
  } catch {
    if (request === equippedRequest) equippedFailed.value = true;
  } finally {
    if (request === equippedRequest) {
      clearInterval(equippedTimer);
      equippedSeconds.value = null;
    }
  }
}
const marketPosition = computed(() => place('market', { x: (viewport.width - requestedSize('market').width) / 2, y: 28 }));
function showMarket(): void {
  marketMounted.value = true;
  marketOpen.value = true;
  activePanel.value = 'market';
  void nextTick(() => { if (marketOpen.value) void api.setMarketInputFocus(true); });
}
function hideMarket(): void {
  marketOpen.value = false;
  cancelEquippedCapture();
  equipped.value = null;
  equippedFailed.value = false;
  if (price.value?.marketSearch) closePrice();
  void api.setMarketInputFocus(false);
}
onBeforeUnmount(cancelEquippedCapture);
watch(marketEl, element => { if (element) measure('market', element); });
function updateViewport(): void { viewport.width = window.innerWidth; viewport.height = window.innerHeight; }
window.addEventListener('resize', updateViewport);
onBeforeUnmount(() => window.removeEventListener('resize', updateViewport));
function stage(): Rect {
  return { x: 0, y: 0, ...viewport };
}

function place(name: string, fallback: Point): Point {
  // Живое состояние важнее сохранённого: иначе во время перетаскивания любое обновление снимка
  // возвращало панель на старое место, и казалось, что она не двигается.
  const stored = panels[name] ?? snapshot.value?.panels[name] ?? fallback;
  const size = isResizablePanel(name) ? requestedSize(name) : sizes[name] ?? { width: 400, height: 300 };
  return clampPanelPosition(stored, size, stage());
}
const guidePosition = computed(() => guidePin.value ? clampPanelPosition(guidePin.value, { width: 180, height: 100 }, stage()) : place('areaGuide', { x: 16, y: 16 }));
const farmPosition = computed(() => farmPin.value ? clampPanelPosition(farmPin.value, { width: 180, height: 100 }, stage()) : place('farmJournal', { x: Math.max(0, viewport.width - requestedSize('farmJournal').width - 20), y: 16 }));
function resizablePosition(name: ResizablePanel): Point {
  if (name === 'areaGuide') return guidePosition.value;
  return name === 'farmJournal' ? farmPosition.value : marketPosition.value;
}
function resizableStyle(name: ResizablePanel, position: Point, opacity?: number) {
  const { width, height } = requestedSize(name);
  return {
    left: `${position.x}px`, top: `${position.y}px`, width: `${width}px`, height: `${height}px`,
    '--campaign-panel-opacity': opacity,
    resize: livePins[name] ? 'none' as const : 'both' as const,
    maxWidth: `${Math.max(0, viewport.width - position.x)}px`, maxHeight: `${Math.max(0, viewport.height - position.y)}px`,
  };
}
watch(farmEl, element => {
  if (element) measure('farmJournal', element);
  else { measureObservers.get('farmJournal')?.disconnect(); measureObservers.delete('farmJournal'); }
});
watch(guideEl, element => {
  if (element) measure('areaGuide', element);
  else { measureObservers.get('areaGuide')?.disconnect(); measureObservers.delete('areaGuide'); }
});
const favoritesPos = computed(() => place('favorites', { x: (viewport.width - sizes.favorites!.width) / 2, y: (viewport.height - sizes.favorites!.height) / 2 }));
watch(favoritesOpen, async open => {
  if (!open) { measureObservers.get('favorites')?.disconnect(); measureObservers.delete('favorites'); return; }
  await nextTick(); if (favoritesPanel.value) measure('favorites', favoritesPanel.value.$el);
});

const pricePos = computed(() => {
  // Панель прайс-чека держим в пределах того монитора, где был вызван предмет.
  const area = stage();
  const size = sizes.price ?? { width: 420, height: 320 };
  const centered = { x: (area.width - size.width) / 2, y: (area.height - size.height) / 2 };
  const desired = panels.price ?? (snapshot.value?.pricePlacement === 'cursor' && price.value?.at
    ? { x: price.value.at.x + 14, y: price.value.at.y + 14 } : centered);
  return clampPanelPosition(desired, sizes.price ?? { width: 420, height: 320 }, area);
});
watch(() => [price.value?.checkId, pricePos.value.x, pricePos.value.y, sizes.price?.width, sizes.price?.height], async () => {
  await nextTick();
  if (price.value?.marketSearch) return;
  const id = price.value?.checkId; const element = priceEl.value;
  if (!id || !element) return;
  const rect = element.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) void api.setPricePanelBounds(id, { x: rect.x, y: rect.y, width: rect.width, height: rect.height });
}, { flush: 'post' });
const cardsPos = computed(() => place('cards', { x: stage().width - 440, y: 16 }));

let dragging: { name: string; grab: Point } | null = null;

/**
 * Перетаскивание считается в координатах окна (clientX/clientY), а не экрана: панель позиционируется
 * внутри окна оверлея, и смесь экранных и оконных координат на первом же движении уводила её за экран.
 */
function startDrag(event: PointerEvent, name: string, origin: Point): void {
  if(livePins[name])return;
  dragging = { name, grab: { x: event.clientX - origin.x, y: event.clientY - origin.y } };
  void api.setInteractive(true);
  (event.target as Element | null)?.setPointerCapture?.(event.pointerId);
  window.addEventListener('pointermove', onDrag);
  window.addEventListener('pointerup', endDrag, { once: true });
  event.preventDefault();
}

function onDrag(event: PointerEvent): void {
  if (!dragging) return;
  panels[dragging.name] = { x: event.clientX - dragging.grab.x, y: event.clientY - dragging.grab.y };
}

function endDrag(): void {
  if (dragging) {
    const name = dragging.name;
    if (isResizablePanel(name) && panels[name]) {
      const position = resizablePosition(name);
      panels[name] = { ...position };
      saveResize(name);
    } else {
      const position = panels[name];
      if (position) void api.setPanelPosition(name, position.x, position.y);
    }
  }
  dragging = null;
  window.removeEventListener('pointermove', onDrag);
}

/**
 * Рамка ячейки: считается от прямоугольника окна игры и якоря сетки, а не от расположения панелей.
 * Пока якоря или окна нет — рамки нет, и панель говорит почему.
 */
const highlight = computed<Rect | null>(() => {
  const state = snapshot.value;
  const target = offerHighlightTarget.value;
  const offer = trade.value?.active.find(entry => entry.id === target?.id);
  if (offer && target) {
    const result = highlightOffer(state?.gameWindow ?? null, offer, state?.stashTabs ?? [], target.tab);
    return result.rect && state?.gameWindow ? toOverlayLocal(result.rect, state.gameWindow) : null;
  }
  // Calibration preview only: trade search coordinates belong to another seller.
  if (!state?.gameWindow || !state.anchor || !state.windowState.showFrame) return null;

  const rect = cellScreenRect(state.gameWindow, state.anchor, 1, 1);
  if (!rect) return null;
  return toOverlayLocal(rect, state.gameWindow);
});

function rememberCapturedOffer(next: PriceCheckView): void {
  const id = offerHighlightTarget.value?.id;
  const offer = trade.value?.active.find(entry => entry.id === id);
  const cell = highlight.value;
  const at = next.at;
  if (!offer || !cell || !at || next.searchVersion !== 1 || !next.sourceItem) return;
  if (at.x < cell.x || at.x >= cell.x + cell.width || at.y < cell.y || at.y >= cell.y + cell.height) return;
  const itemTooltip = capturedOfferTooltip(offer.item, next.sourceItem, next.modifiers ?? []);
  if (itemTooltip) offerItemPreviews[offer.id] = itemTooltip;
}

watch(() => Boolean((updateVisible.value || startupVisible.value) && snapshot.value?.windowState.foreground || (guideVisible.value && guideEntry.value && snapshot.value?.windowState.foreground) || (farmView.value && !farmHidden.value && snapshot.value?.windowState.foreground) || (atlas.value && (snapshot.value?.windowState.foreground || atlasEditing.value)) || (craftingOpen.value && (snapshot.value?.windowState.foreground || craftingEditing.value)) || ((trialOpen.value || chaosOpen.value) && (snapshot.value?.windowState.foreground || atlasEditing.value)) || (templeProjection.value && snapshot.value?.windowState.foreground) || (campaignMapOpen.value && snapshot.value?.windowState.foreground && !stashFrame.value?.editable) || captureProgress.value || utilityOpen.value || inventoryOpen.value || favoritesOpen.value || stashFrame.value || marketOpen.value || price.value || card.value || (trade.value && offersPanelOpen.value) || snapshot.value?.windowState.showFrame || highlight.value),
  visible => { void api.setContentVisible(visible); }, { immediate: true, flush: 'post' });
onBeforeUnmount(() => { void api.setContentVisible(false); });

function priceStateText(view: PriceCheckView): string {
  switch (view.state) {
    case 'copy-error':
      return t('price.capture.' + (view.captureError ?? 'input-error'));
    case 'disabled':
      return t('price.state.disabled');
    case 'empty':
      return t('price.state.empty');
    case 'not-item':
      return t('price.state.notItem');
    case 'quest-item':
      return t('quest.item');
    case 'no-results':
      return t('price.state.noResults');
    case 'rate':
      return t('price.state.rate', { seconds: Math.ceil((view.retryAfterMs ?? 0) / 1000) });
    case 'error':
      return t('price.state.error', { message: view.message ?? '' });
    default:
      return '';
  }
}

async function reload(): Promise<void> {
  snapshot.value = await api.snapshot();
}

/** Результаты остаются до крестика или щелчка по игре. */
const hover = ref<{ index: number; x: number; y: number } | null>(null);
let hoverCloseTimer: ReturnType<typeof setTimeout> | null = null;
function cancelPreviewClose(): void { if (hoverCloseTimer) clearTimeout(hoverCloseTimer); hoverCloseTimer = null; }
function keepItemPreview(): void { cancelPreviewClose(); void api.setInteractive(true); }
function leaveItemPreview(): void {
  if (hoverCloseTimer) clearTimeout(hoverCloseTimer);
  hoverCloseTimer = setTimeout(() => { hover.value = null; hoverCloseTimer = null; }, 180);
}
onBeforeUnmount(() => { if (hoverCloseTimer) clearTimeout(hoverCloseTimer); });

const hoveredTooltip = computed(() => hover.value ? price.value?.listings?.[hover.value.index]?.tooltip ?? null : null);
function closePrice(): void {
  favoritesOpen.value = false;
  if (price.value?.checkId) void api.closePrice(price.value.checkId);
  void api.setPriceInputFocus(false);
  endDrag();
  void api.setInteractive(false);
  refiningPrice.value = false;
  price.value = null;
  hover.value = null;
}

async function refreshSettings(): Promise<void> {
  const settings = await api.settings();
  chaosRules.value = settings.endgame?.chaosRules ?? '';
  riskCombinations.value=settings.endgame?.riskCombinations??[];
  overlayTheme.value = settings.overlayTheme ?? 'ornate';
  windowOpacity.value = settings.windowOpacity ?? 90;
  i18n.setLang(settings.uiLanguage === 'auto' ? (navigator.language.startsWith('ru') ? 'ru' : 'en') : settings.uiLanguage);
  lang.value = i18n.language;
  if (!settings.priceCheckEnabled && !price.value?.marketSearch) closePrice();
}

function applyWindowLayout(layout:import('../core/features/companion').WindowLayout){
    activeLayout.value=layout;
    for(const key of Object.keys(livePins))delete livePins[key];Object.assign(livePins,layout.pins);
    offersPosition.value=layout.panels.offers;
    for(const key of Object.keys(panels))delete panels[key];Object.assign(panels,layout.panels);
    if(snapshot.value)snapshot.value.panels=structuredClone(layout.panels);
    for(const key of ['market','areaGuide','farmJournal'] as const){if(layout.panels[key]?.size)resizedPanels[key]={...layout.panels[key]!.size!};}
    chaosPinned.value=!!layout.pins.chaos;trialPinned.value=!!layout.pins.trial;atlasPinned.value=!!layout.pins.atlas;offersPinned.value=!!layout.pins.offers;
    guidePin.value=layout.pins.areaGuide?layout.panels.areaGuide??null:null;farmPin.value=layout.pins.farmJournal?layout.panels.farmJournal??null:null;

}
function layoutSize(name:string){const s=activeLayout.value?.panels[name]?.size;return s?{width:s.width+'px',height:s.height+'px'}:{};}
watch([chaosPinned,trialPinned,atlasPinned,offersPinned,guidePin,farmPin],()=>{Object.assign(livePins,{chaos:chaosPinned.value,trial:trialPinned.value,atlas:atlasPinned.value,offers:offersPinned.value,areaGuide:!!guidePin.value,farmJournal:!!farmPin.value});},{immediate:true});
onMounted(async () => {
  const stopModuleShortcuts = api.onModuleShortcut?.(action => {
    if (action === 'campaignMap') openCampaignMap();
    if (action === 'trade') { offersPanelOpen.value = true; activePanel.value = 'offers'; }
    if (action === 'farm') farmHidden.value = false;
    if (action === 'crafting') {craftingOpen.value = true;activePanel.value='crafting';}
    if (action === 'inventory') {inventoryOpen.value=true;activePanel.value='inventory';}
    if(action==='temple')templeProjection.value=null;
    if (action === 'instilling' || action === 'ritual' || action === 'quick' || action === 'history' || action === 'gear' || action === 'layouts' || action === 'sales' || action === 'stashSearch' || action === 'expedition' || action === 'temple') {utilityOpen.value=action==='quick'&&utilityOpen.value==='quick'?null:action;activePanel.value=action;}
    if (action === 'chaos') chaosOpen.value = true;
    if (action === 'trial') trialOpen.value = true;
    if (action === 'favorites') favoritesOpen.value = true;
    if (action === 'comparison') { if (comparisonEntries.value.length) openComparison(); else inventoryOpen.value = true; }
  });
  if (stopModuleShortcuts) moduleShortcutCleanup = stopModuleShortcuts;
  api.onCaptureProgress?.(state=>{clearTimeout(captureNoticeTimer);captureProgress.value=state;if(['done','error','cancelled'].includes(state.phase))captureNoticeTimer=setTimeout(()=>{captureProgress.value=null;},state.phase==='error'?5000:1200);});
  api.onFarm?.(showFarm);
  api.onStashFrame(session => { stashFrame.value = session; });
  api.onPriceClear(closePrice);
  api.onShowOffers(() => { offersPanelOpen.value = true; activePanel.value = 'offers'; setOfferHighlight(null); });
  api.onShowMarketSearch?.(showMarket);
  api.onVisibility?.(visible => { if (!visible && marketOpen.value) hideMarket(); });
  api.onOffersUpdate(applyTrade);
  applyTrade(await api.offers());
  if (trade.value?.active.length && !trade.value.doNotDisturb) offersPanelOpen.value = true;
  await refreshSettings();
  await reload();

  api.onItemTransfer?.(item=>{
    utilityOpen.value=null;
    if(item.target==='inventory'){inventorySeed.value=item.text;inventorySeedId.value++;inventoryOpen.value=true;activePanel.value='inventory';}
    if(item.target==='crafting'){craftSeed.value=item.text;craftingOpen.value=true;activePanel.value='crafting';}
  });
  api.onLayout?.(applyWindowLayout);
  void api.companion?.().then(data=>{const layout=data.layouts.find(l=>l.id===data.activeLayout);if(layout)applyWindowLayout(layout);}).catch(()=>{});

  stopTempleProjection=api.onTempleProjection?.(value=>{templeProjection.value=value;activePanel.value='templeProjection';});
  api.onUtility?.(name => { if(name === 'inventory') { inventoryOpen.value = true; activePanel.value = 'inventory'; } else { utilityOpen.value=name; activePanel.value=name; } });
  api.onCrafting?.(() => { craftingOpen.value = true;activePanel.value='crafting'; });
  api.onChaos?.(() => { chaosOpen.value = true; });
  api.onTrialPlan?.(rooms => { trialProjectionOpen.value = false; trialProjectionState.value = initialTrialLiveState(); trialRooms.value = rooms; trialOpen.value = true; activePanel.value='trial'; });
  stopTrialMapVisibility=api.onTrialMapVisibility?.(visible=>{trialMapVisible.value=visible;});
  api.onAtlasCard?.(card => { atlas.value = card; });
  api.onAreaGuide?.(view=>{if(view&&campaignMosaic.value&&campaignMosaic.value.areaId!==view.id){campaignMosaic.value=null;campaignMapOpen.value=false;}showGuide(view);});
  const stopMosaic=api.onCampaignMosaic?.(value=>{campaignMosaic.value=value;if(value){campaignMapOpen.value=true;activePanel.value='campaignMap';}else campaignMapOpen.value=false;});if(stopMosaic)mosaicCleanup=stopMosaic;
  api.onGameWindowUpdate((state) => {
    if (snapshot.value) {
      snapshot.value.windowState = state;
      snapshot.value.gameWindow = state.bounds;
    }
  });
  api.onSnapshotUpdate((next) => {
    snapshot.value = next;
    void refreshSettings();
  });
  api.onDemoCard((next) => {
    card.value = next;
    requestAnimationFrame(() => measure('cards', cardsEl.value));
  });
  api.onPriceResult((next) => {
    if (next.marketSearch && !marketOpen.value) {
      if (next.checkId) void api.closePrice(next.checkId);
      return;
    }
    const newSearch = price.value?.checkId !== next.checkId;
    rememberCapturedOffer(next);
    refiningPrice.value = false;
    price.value = next;
    hover.value = null;
    if (!next.marketSearch) {
      if (newSearch) activePanel.value = 'price';
      delete panels.price;
      requestAnimationFrame(() => measure('price', priceEl.value));
    } else if (newSearch) {
      void nextTick(() => {
        const panel = marketEl.value;
        const results = marketResultsEl.value;
        const header = panel?.querySelector('header');
        if (!panel || !results || !header) return;
        const panelBounds = panel.getBoundingClientRect();
        const resultsTop = results.getBoundingClientRect().top;
        if (resultsTop > panelBounds.bottom - 110) {
          panel.scrollTop += resultsTop - panelBounds.top - header.getBoundingClientRect().height - 6;
        }
      });
    }
  });
});
</script>

<template>
  <div class="stage" :data-overlay-theme="overlayTheme" :style="{ '--window-opacity': windowOpacity / 100 }" @pointerdown.capture="activateOverlayPanel" @focusin="activateOverlayPanel">
    <TempleProjection :data-overlay-active="activePanel==='templeProjection'||undefined" v-if="templeProjection" v-show="snapshot?.windowState.foreground && !stashFrame?.editable" :plan="templeProjection.plan" :candidate="templeProjection.candidate" :language="lang" :t="t" :viewport="stage()" :position="snapshot?.panels.templeProjection" @close="templeProjection=null;api.setInteractive(false)"/>
    <CampaignMap v-if="campaignMapOpen" :mosaic="campaignMosaic??undefined" :choices="campaignChoices" :selected-choice="campaignChoice" :error="campaignMapError" @choose="loadCampaignChoice" ref="campaignMapPanel" v-show="snapshot?.windowState.foreground && !stashFrame?.editable" :area="guide?.id" :language="guideLanguage" :viewport="stage()" :position="snapshot?.panels.campaignMap" :t="guideLabel" data-overlay-panel="campaignMap" :data-overlay-active="activePanel === 'campaignMap' || undefined" @close="closeCampaignMap" />
    <section v-if="captureProgress" class="card floating ornate-panel capture-notice" role="status"><span>{{t(captureProgressKey(captureProgress),{seconds:captureProgress.seconds??0})}}</span><button v-if="['countdown','reading'].includes(captureProgress.phase)" @click="api.cancelToolCapture?.()">{{t('capture.cancel')}}</button><button v-else @click="captureProgress=null">×</button></section>
    <UtilityWindow v-if="utilityOpen" v-show="utilityOpen!=='temple'||!templeProjection" :key="utilityOpen" :name="utilityOpen" :title="t(utilityOpen+'.title')" :t="t" :position="snapshot?.panels[utilityOpen]" :data-overlay-panel="utilityOpen" :data-overlay-active="activePanel === utilityOpen || undefined" @close="utilityOpen = null; api.setInteractive(false)"><InstillingSession v-if="utilityOpen === 'instilling'" :t="t" :language="lang"/><RitualHelper v-else-if="utilityOpen === 'ritual'" :t="t" :language="lang"/><QuickMenu v-else-if="utilityOpen === 'quick'" :t="t" @close="utilityOpen=null"/><ItemHistory v-else-if="utilityOpen === 'history'" :t="t" :language="lang"/><GearPlanner v-else-if="utilityOpen === 'gear'" :t="t" :language="lang" @search="showMarket();utilityOpen=null"/><LayoutEditor v-else-if="utilityOpen === 'layouts'" :t="t"/><StashSearchBuilder v-else-if="utilityOpen === 'stashSearch'" :t="t" :language="lang"/><ExpeditionHelper v-else-if="utilityOpen === 'expedition'" :t="t" :language="lang"/><TemplePlanner v-else-if="utilityOpen === 'temple'" :t="t" :language="lang"/><SalesLedger v-else :t="t" :language="lang"/></UtilityWindow>
    <InventoryComparison v-if="inventoryOpen" :initial-text="inventorySeed" :seed-id="inventorySeedId" :t="t" :language="lang" :position="panels.inventory ?? snapshot?.panels.inventory" data-overlay-panel="inventory" :data-overlay-active="activePanel === 'inventory' || undefined" @resize="panels.inventory=$event;api.setPanelPosition('inventory',$event.x,$event.y,$event.size)" @move="panels.inventory={...(panels.inventory??snapshot?.panels.inventory),...$event};api.setPanelPosition('inventory',$event.x,$event.y)" @close="inventoryOpen = false; api.setInteractive(false)" @mouseenter="api.setInteractive(true)" @mouseleave="api.setInteractive(false)" />
    <UtilityWindow v-if="craftingOpen" v-show="snapshot?.windowState.foreground || craftingEditing" name="crafting" class="crafting-window" :title="t('tools.craft')" :t="t" :position="snapshot?.panels.crafting" data-overlay-panel="crafting" :data-overlay-active="activePanel==='crafting'||undefined" @focusin="craftingFocus(true)" @focusout="craftingFocus(!!$event.relatedTarget&&($event.currentTarget as HTMLElement).contains($event.relatedTarget as Node))" @close="craftingFocus(false);craftingOpen=false;api.setInteractive(false)"><CraftingHelper :t="t" :initial-text="craftSeed" @capture="craftingFocus(false)"/></UtilityWindow>
    <section v-if="chaosOpen" v-show="snapshot?.windowState.foreground || atlasEditing" class="card floating ornate-panel trial-overlay chaos-overlay" :style="{ left: chaosPosition.x + 'px', top: chaosPosition.y + 'px', ...layoutSize('chaos') }" @mouseenter="api.setInteractive(true)" @mouseleave="api.setInteractive(false)">
      <header :class="{ drag: !chaosPinned }" @pointerdown="!chaosPinned && $event.button === 0 && startDrag($event, 'chaos', chaosPosition)">
        <strong>{{ guideLabel('chaos.title') }}</strong>
        <PanelPin :pinned="chaosPinned" :label="guideLabel(chaosPinned ? 'areaGuide.unpin' : 'areaGuide.pin')" @toggle="chaosPinned = !chaosPinned" />
        <button @pointerdown.stop @click="chaosOpen = false; atlasInputFocus(false); api.setInteractive(false)">×</button>
      </header>
      <ChaosHelper :combinations="riskCombinations" :rules="chaosRules" :language-index="guideTextIndex" :t="guideLabel" @input-focus="atlasInputFocus" />
    </section>
    <TrialProjection v-if="trialOpen && trialProjectionOpen && trialProjectionReadyNow && trialMapVisible" v-show="snapshot?.windowState.foreground && !stashFrame?.editable" :rooms="trialRooms" :state="trialProjectionState" :viewport="stage()"/>
    <section v-if="trialOpen" v-show="snapshot?.windowState.foreground" class="card floating ornate-panel trial-overlay" data-overlay-panel="trial" :data-overlay-active="activePanel==='trial'||undefined" :style="{ left: trialPosition.x + 'px', top: trialPosition.y + 'px', ...layoutSize('trial') }" @mouseenter="api.setInteractive(true)" @mouseleave="api.setInteractive(false)">
      <header :class="{ drag: !trialPinned }" @pointerdown="!trialPinned && $event.button === 0 && startDrag($event, 'trial', trialPosition)">
        <strong>{{ guideLabel('endgame.trial.title') }}</strong>
        <PanelPin :pinned="trialPinned" :label="guideLabel(trialPinned ? 'areaGuide.unpin' : 'areaGuide.pin')" @toggle="trialPinned = !trialPinned" />
        <button @pointerdown.stop @click="trialOpen = false; api.setInteractive(false)">×</button>
      </header>
      <TrialLive :rooms="trialRooms" :language="guideLanguage" :t="guideLabel" :projection-ready="trialProjectionReadyNow" :projection-enabled="trialProjectionOpen" @projection="trialProjectionOpen=!trialProjectionOpen" @state="trialProjectionState=$event"/>
    </section>
    <section v-if="atlas" v-show="(snapshot?.windowState.foreground || atlasEditing) && !stashFrame?.editable" class="card floating ornate-panel atlas-panel" :style="{ left: atlasPosition.x + 'px', top: atlasPosition.y + 'px', right: 'auto' }"
      @mouseenter="api.setInteractive(true)" @mouseleave="api.setInteractive(false)">
      <header :class="{ drag: !atlasPinned }" @pointerdown="!atlasPinned && $event.button === 0 && startDrag($event, 'atlas', atlasPosition)"><strong>{{ guideLabel('atlas.title') }}</strong><PanelPin :pinned="atlasPinned" :label="guideLabel(atlasPinned ? 'areaGuide.unpin' : 'areaGuide.pin')" @toggle="atlasPinned = !atlasPinned" /><button type="button" :aria-label="guideLabel('areaGuide.close')" @mousedown.prevent @click="atlasInputFocus(false); atlas = null; api.setInteractive(false)">×</button></header>
      <AtlasCard :card="atlas" :language-index="guideTextIndex" :t="guideLabel" @input-focus="atlasInputFocus" />
    </section>
    <section v-if="guideEntry" v-show="guideVisible && snapshot?.windowState.foreground && !stashFrame?.editable" ref="guideEl" class="card floating ornate-panel campaign-panel area-guide" data-overlay-panel="guide" :data-overlay-active="activePanel === 'guide' || undefined" :style="resizableStyle('areaGuide', guidePosition, (guide?.settings.opacity ?? 90) / 100)" @mouseenter="api.setInteractive(true); pauseGuideTimer()" @mouseleave="api.setInteractive(false); restartGuideTimer()">
      <header :class="{ drag: !guidePin }" @pointerdown="!guidePin && $event.button === 0 && startDrag($event, 'areaGuide', guidePosition)">
        <strong>{{ guideEntry.title[guideTextIndex] }}</strong>
        <button type="button" @pointerdown.stop @click="openCampaignMap">{{guideLabel('campaignMap.open')}}</button>
        <PanelPin :pinned="!!guidePin" :label="guideLabel(guidePin ? 'areaGuide.unpin' : 'areaGuide.pin')" @toggle="toggleGuidePin" />
        <button type="button" :aria-label="guideLabel('areaGuide.close')" @pointerdown.stop @click="guideVisible = false; api.setInteractive(false)">×</button>
      </header>
      <p class="muted">{{ guideLabel(guideEntry.story || guideEntry.optional || guideEntry.reward || (guide?.settings.showBosses && guideEntry.bosses) ? 'areaGuide.available' : 'areaGuide.empty') }}</p>
      <dl>
        <template v-if="guideNext"><dt>{{ guideLabel('areaGuide.next') }}</dt><dd>{{ guideNext.title[guideTextIndex] }}</dd></template>
        <template v-if="guideEntry.story"><dt :class="{ 'guide-done': guide?.completed?.includes('story') }">{{ guideLabel('areaGuide.story') }}<span v-if="guide?.completed?.includes('story')"> · ✓ {{ guideLabel('areaGuide.completed') }}</span></dt><dd :class="{ 'guide-done': guide?.completed?.includes('story') }">{{ guideEntry.story[guideTextIndex] }}</dd></template>
        <template v-if="guideEntry.optional"><dt :class="{ 'guide-done': guide?.completed?.includes('side') }">{{ guideLabel('areaGuide.side') }}<span v-if="guide?.completed?.includes('side')"> · ✓ {{ guideLabel('areaGuide.completed') }}</span></dt><dd :class="{ 'guide-done': guide?.completed?.includes('side') }">{{ guideEntry.optional[guideTextIndex] }}</dd></template>
        <template v-if="guide?.settings.showBosses && guideEntry.bosses"><dt :class="{ 'guide-done': guide?.completed?.includes('bosses') }">{{ guideLabel('areaGuide.bosses') }}<span v-if="guide?.completed?.includes('bosses')"> · ✓ {{ guideLabel('areaGuide.defeated') }}</span></dt><dd :class="{ 'guide-done': guide?.completed?.includes('bosses') }">{{ guideEntry.bosses[guideTextIndex] }}</dd></template>
        <template v-if="guideEntry.reward"><dt :class="{ 'guide-done': guide?.completed?.includes('reward') }">{{ guideLabel('areaGuide.reward') }}<span v-if="guide?.completed?.includes('reward')"> · ✓ {{ guideLabel('areaGuide.completed') }}</span></dt><dd :class="{ 'guide-done': guide?.completed?.includes('reward') }">{{ guideEntry.reward[guideTextIndex] }}</dd></template>
      </dl>
      <details v-if="guide?.route?.pending.length" class="guide-missed-rewards">
        <summary>{{ guideLabel('areaGuide.pendingRewards') }}</summary>
        <dl>
          <template v-for="reward in guide.route.pending" :key="reward.id">
            <dt>{{ campaignGuide[reward.area]?.title[guideTextIndex] }} / {{ reward.reward[guideTextIndex] }}</dt>
            <dd>{{ (reward.objective ?? campaignGuide[reward.area]?.optional)?.[guideTextIndex] }}</dd>
          </template>
        </dl>
      </details>
    </section>
    <section v-if="farmView && !farmHidden && snapshot?.windowState.foreground && !stashFrame?.editable" ref="farmEl" class="card floating ornate-panel campaign-panel farm-journal" data-overlay-panel="farm" :data-overlay-active="activePanel === 'farm' || undefined" :style="resizableStyle('farmJournal', farmPosition, farmView.opacity / 100)" @mouseenter="api.setInteractive(true)" @mouseleave="api.setInteractive(false)">
      <header :class="{ drag: !farmPin }" @pointerdown="!farmPin && $event.button === 0 && startDrag($event, 'farmJournal', farmPosition)">
        <strong>{{ guideLabel('farm.title') }}</strong>
        <PanelPin :pinned="!!farmPin" :label="guideLabel(farmPin ? 'areaGuide.unpin' : 'areaGuide.pin')" @toggle="toggleFarmPin" />
        <button type="button" class="close" :aria-label="guideLabel('areaGuide.close')" @pointerdown.stop @click="farmHidden = true; api.setInteractive(false)">×</button>
      </header>
      <FarmJournal :view="farmView" :language="guideLanguage" :t="guideLabel" />
    </section>
    <UpdateNotice v-show="snapshot?.windowState.foreground" compact overlay class="update-toast" :t="t" @visibility="updateVisible = $event" />
    <p v-if="startupVisible && snapshot?.windowState.foreground" class="startup-toast" role="status">{{ t('updates.overlayStarted') }}</p>
    <StashFrameOverlay v-if="stashFrame" :key="stashFrame.id" :session="stashFrame" :viewport="viewport" :t="t" @finish="api.finishStashFrame(stashFrame!.id, $event)" />
    <div v-if="snapshot?.windowState.showFrame" class="window-frame"><span>{{ t('window.framePreview') }}</span></div>
    <div v-if="highlight && !stashFrame" class="cell-frame" :style="{ left: highlight.x + 'px', top: highlight.y + 'px', width: highlight.width + 'px', height: highlight.height + 'px' }"></div>

    <section v-if="marketMounted" v-show="marketOpen && !stashFrame?.editable" ref="marketEl" class="card ornate-panel floating market-panel"
      data-overlay-panel="market" :data-overlay-active="activePanel === 'market' || undefined"
      :style="resizableStyle('market', marketPosition)" @mouseenter="api.setInteractive(true)" @mouseleave="api.setInteractive(false)" @keydown.esc.stop="hideMarket">
      <header class="market-panel-header">
        <strong class="drag" @pointerdown="$event.button === 0 && startDrag($event, 'market', marketPosition)">⠿ {{ t('settings.tab.market') }}</strong>
        <button type="button" class="close" :aria-label="t('price.compare.close')" @click="hideMarket">×</button>
      </header>
      <div class="market-equipped">
        <button type="button" @click="equippedSeconds === null ? captureEquipped() : cancelEquippedCapture()">{{ t(equippedSeconds === null ? 'marketSearch.equipped' : 'marketSearch.equippedCancel') }}</button>
        <span v-if="equippedSeconds !== null" role="status">{{ equippedSeconds > 0 ? t('marketSearch.equippedCountdown', { seconds: equippedSeconds }) : t('marketSearch.equippedReading') }}</span>
        <span v-else-if="equippedFailed" class="warn" role="status">{{ t('marketSearch.equippedFailed') }}</span>
        <span v-else-if="equipped" class="muted" role="status">{{ equipped.title.join(' · ') }}</span>
      </div>
      <MarketSearch :language="lang" :t="t" />
      <div ref="marketResultsEl" />
    </section>
    <Teleport v-if="price && !stashFrame?.editable && (!price.marketSearch || marketOpen && marketResultsEl)"
      :to="marketResultsEl ?? 'body'" :disabled="!price.marketSearch">
    <section
      ref="priceEl"
      :class="price.marketSearch ? 'market-results' : 'card floating ornate-panel price-panel'"
      :data-overlay-panel="price.marketSearch ? undefined : 'price'" :data-overlay-active="!price.marketSearch && activePanel === 'price' || undefined"
      :style="price.marketSearch ? undefined : { left: pricePos.x + 'px', top: pricePos.y + 'px', ...layoutSize('price') }"
      @mouseenter="!price.marketSearch && api.setInteractive(true)"
      @mouseleave="!price.marketSearch && api.setInteractive(false)"
    >
      <div v-if="!price.marketSearch" class="drag" @pointerenter="api.setInteractive(true)" @pointerdown="startDrag($event, 'price', pricePos)">
        ⠿ {{ t('price.title') }}
        <span v-if="price.tookMs" class="muted">{{ t('price.took', { ms: price.tookMs }) }}</span>
        <span v-if="price.favoriteName" class="muted price-favorite-name" :title="price.favoriteName">★ {{ price.favoriteName }}</span>
        <button class="close" @pointerdown.stop @click="closePrice">×</button>
      </div>
      <PriceFilters v-if="price.checkId && !price.marketSearch" :key="price.checkId + ':' + (price.searchVersion ?? price.ranAt)" :view="price" :language="lang" :t="t" @searching="refiningPrice = $event" @favorites="favoritesOpen = true" @tools-changed="browsePrice({})" />
      <ItemToolActions v-if="price.sourceText && !price.marketSearch && price.state !== 'quest-item'" :text="price.sourceText" :t="t" />
      <div v-if="price.marketSearch" class="market-results-header">
        <h2>{{ t('marketSearch.results') }}</h2>
        <span v-if="price.marketImported" class="muted">{{ t('marketSearch.imported') }}</span>
        <span v-if="price.league" class="muted">{{ price.league }}</span>
        <span v-if="price.tookMs" class="muted">{{ t('price.took', { ms: price.tookMs }) }}</span>
      </div>
      <div v-if="comparisonEntries.length" class="buttons comparison-actions">
        <button @click="openComparison">{{ t('price.compare.count', { count: comparisonCount }) }}</button>
      </div>
      <p v-if="price.searchVersion && !refiningPrice && (price.state === 'ok' || price.state === 'no-results')" class="status price-search-receipt" aria-live="polite">{{ t('price.filters.receipt', { version: price.searchVersion, count: price.appliedStats ?? 0 }) }}<template v-if="price.totalMatches !== undefined && price.totalMatches !== null"> · {{ t('price.filters.total', { count: price.totalMatches }) }}</template></p>
      <p v-if="refiningPrice" class="status" role="status">{{ t('price.filters.searching') }}</p>
      <p v-else-if="price.state !== 'ok' && price.state !== 'quest-item'" class="status warn">{{ priceStateText(price) }}</p>
      <template v-else-if="price.state === 'ok'">
        <p v-if="!price.sourceItem && price.item?.baseType" class="value">{{ price.item.baseType }}<template v-if="price.item.rarity && !price.marketSearch"> · {{ price.item.rarity }}</template></p>
        <p v-if="price.appliedStats" class="status">{{ t('price.filters.applied', { count: price.appliedStats }) }}</p>
        <p v-for="summary in price.summaries" :key="summary.currency" class="price-summary-line">
          {{ t('price.stats', { count: summary.stats.count, median: summary.stats.median ?? '—', min: summary.stats.min ?? '—' }) }}
          <CurrencyIcon :currency="summary.currency" :language="lang" />
        </p>
        <PriceContext :listings="price.listings ?? []" :ran-at="price.ranAt" :total="price.totalMatches" :language="lang" :t="t"/>
        <div class="price-browse-controls">
          <div class="price-sort-buttons"><span>{{ t('price.sort.label') }}</span><button v-for="field in sortFields" :key="field" :class="{ active: (price.sort ?? 'price') === field }" :disabled="browsingPrice || refiningPrice" @click="browsePrice({ sort: field, order: field === 'price' || field === 'rarity' ? 'asc' : 'desc' })">{{ t('price.sort.' + field) }}</button><button :disabled="browsingPrice || refiningPrice" @click="browsePrice({ order: price.order === 'desc' ? 'asc' : 'desc' })" :title="t(price.order === 'desc' ? 'price.sort.desc' : 'price.sort.asc')">{{ price.order === 'desc' ? '↓' : '↑' }}</button></div>
          <div class="price-pagination"><button :disabled="browsingPrice || refiningPrice || !(price.page ?? 0)" @click="browsePrice({ page: (price.page ?? 0) - 1 })" :aria-label="t('price.page.previous')">←</button><span>{{ t('price.page.number', { page: (price.page ?? 0) + 1, pages: price.pages ?? 1 }) }}</span><button :disabled="browsingPrice || refiningPrice || (price.page ?? 0) + 1 >= (price.pages ?? 1)" @click="browsePrice({ page: (price.page ?? 0) + 1 })" :aria-label="t('price.page.next')">→</button><span class="muted">{{ t('price.page.available', { count: price.availableListings ?? price.listings?.length ?? 0 }) }}</span><InfoTip v-if="!price.marketSearch && !price.appliedStats" :text="t('price.baseOnly')" :label="t('price.info.search')" warning /></div>
          <p v-if="browsingPrice" class="status">{{ t('price.sort.loading') }}</p>
          <p v-if="browseError" class="status warn">{{ browseError }}</p>
        </div>
        <p v-if="!price.listings?.length" class="status">{{ lang === 'en' ? 'No listings on this page after seller exclusions. Try the next page.' : 'На этой странице нет объявлений после исключения продавцов. Перейдите на следующую.' }}</p>
        <ul class="listings">
          <li
            v-for="(listing, index) in price.listings"
            :key="index"
            @pointermove="cancelPreviewClose(); hover = { index, x: $event.clientX, y: $event.clientY }"
            @pointerleave="leaveItemPreview"
          >
            <span class="value listing-price"><template v-if="listing.amount != null && listing.currency">{{ listing.amount }} <CurrencyIcon :currency="listing.currency" :language="lang" /></template><template v-else>{{ listing.price }}</template></span>
            <div class="listing-details">
              <span class="muted">{{ listing.account }} · {{ listing.online ? t('price.online') : t('price.offline') }}</span>
              <span v-if="listing.ilvl != null || listing.indexed" class="muted"><template v-if="listing.ilvl != null">{{ t('price.listing.level', { level: listing.ilvl }) }}</template><template v-if="listing.indexed"> · {{ listedAge(listing.indexed) }}</template></span>
            </div>
            <button class="listing-exclude" :disabled="!listing.account || excludingSeller || browsingPrice || refiningPrice" :title="lang === 'en' ? 'Exclude seller' : 'Исключить продавца'" :aria-label="lang === 'en' ? 'Exclude seller' : 'Исключить продавца'" @pointerenter="hover = null" @pointermove.stop @click.stop="listing.account && excludeSeller(listing.account)">⊘</button>
            <button class="listing-compare" :disabled="!listing.id || !listing.comparison || (comparisonCount >= 5 && !isCompared(listing.id))" :title="t(!listing.comparison ? 'price.compare.empty' : isCompared(listing.id) ? 'price.compare.open' : comparisonCount >= 5 ? 'price.compare.limit' : 'price.compare.add')" :aria-label="t('price.compare.add')" :aria-pressed="isCompared(listing.id)" @pointerenter="hover = null" @pointermove.stop @click.stop="listing.id && showComparison(listing.id)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="4" width="7" height="16" rx="1"/><rect x="14" y="4" width="7" height="16" rx="1"/><path d="M5 8h3m8 0h3M5 12h3m8 0h3M5 16h3m8 0h3"/></svg>
            </button>
            <button class="listing-whisper" :disabled="!listing.canWhisper || sendingWhisper || sentWhispers.has(price.checkId + ':' + listing.id)" :title="t(listing.canWhisper ? 'price.whisper' : 'price.whisperUnavailable')" :aria-label="t('price.whisper')" :aria-expanded="openedWhisper === listing.id" aria-controls="seller-whisper-popup" @pointerenter="hover = null" @pointermove.stop @click.stop="showWhisper(listing.id)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>
            </button>
          </li>
        </ul>
        <p class="status">{{ t('price.hoverHint') }}</p>
      </template>
      <Teleport v-if="!whisperFromComparison || (comparisonOpen && comparisonMessageEl)"
        :to="comparisonMessageEl ?? 'body'" :disabled="!whisperFromComparison">
        <section v-if="whisperListing" id="seller-whisper-popup" class="seller-whisper-popup ornate-panel" role="dialog" aria-labelledby="seller-whisper-title" @pointermove.stop="hover = null" @keydown.esc.stop="openedWhisper = null">
          <header><strong id="seller-whisper-title">{{ t('price.whisper') }} · {{ whisperListing.account }}</strong><button class="close" :aria-label="t('price.closeMessage')" @click.stop="openedWhisper = null">×</button></header>
          <p class="seller-whisper-text">{{ whisperListing.whisperText ?? t('price.whisperUnavailable') }}</p>
          <p class="status">{{ t('price.whisperHint') }}</p>
          <div class="buttons"><button class="seller-whisper-send" :disabled="!whisperListing.whisperText || sendingWhisper || sentWhispers.has(price.checkId + ':' + whisperListing.id)" @click.stop="writeSeller(whisperListing.id)">{{ t(sentWhispers.has(price.checkId + ':' + whisperListing.id) ? 'price.whisperSentButton' : 'price.sendMessage') }}</button></div>
        </section>
        <p v-if="whisperStatus" class="status" role="status">{{ whisperStatus }}</p>
      </Teleport>
    </section>
    </Teleport>

    <ItemComparison v-if="price && comparisonOpen && comparisonBase && comparisonEntries.length && !stashFrame?.editable"
      :own="comparisonBase" :found="comparisonCandidates[0]?.item" :seller="comparisonCandidates[0]?.seller"
      :primary-id="comparisonCandidates[0]?.id" :additional="comparisonCandidates.slice(1)"
      :base-id="!ownComparisonBase ? comparisonEntries[0]?.id : undefined"
      :base-label="hasEquippedBase ? t('price.compare.equipped') : price.comparisonItem ? undefined : comparisonEntries[0]?.seller || t('price.compare.found')"
      :write-disabled="sendingWhisper || browsingPrice" :sent-ids="comparisonEntries.filter(entry => sentWhispers.has(price!.checkId + ':' + entry.id)).map(entry => entry.id)"
      :writable-ids="comparisonEntries.filter(entry => entry.whisperText).map(entry => entry.id)"
      :selected="price.selectedStats ?? []" :language="lang" :position="panels.comparison ?? snapshot?.panels.comparison" :t="t"
      data-overlay-panel="comparison" :data-overlay-active="activePanel === 'comparison' || undefined"
      @resize="panels.comparison=$event;api.setPanelPosition('comparison',$event.x,$event.y,$event.size)" @move="moveComparison" @close="closeComparison" @remove="removeComparison" @write="showWhisper($event, true)" @mouseenter="api.setInteractive(true)" @mouseleave="api.setInteractive(false)">
      <template #message><div ref="comparisonMessageEl" /></template>
    </ItemComparison>
    <FavoriteSearches v-if="favoritesOpen" ref="favoritesPanel" data-overlay-panel="favorites" :data-overlay-active="activePanel === 'favorites' || undefined" :language="lang" :t="t" overlay :style="{ left: favoritesPos.x + 'px', top: favoritesPos.y + 'px', ...layoutSize('favorites') }" @close="closeFavorites" @run="closeFavorites" @drag-start="startDrag($event, 'favorites', favoritesPos)" @mouseenter="api.setInteractive(true)" @mouseleave="api.setInteractive(false)" />
    <OffersPanel
      data-overlay-panel="offers" :data-overlay-active="activePanel === 'offers' || undefined"
      v-if="trade && offersPanelOpen && !stashFrame?.editable" :trade="trade" :snapshot="snapshot" :viewport="stage()" :language="lang" :t="t"
      :pinned="offersPinned" :position="offersPosition" :item-previews="offerItemPreviews" @toggle-pin="offersPinned = !offersPinned"
      @move="moveOffers" @close="hideOffers" @highlight="setOfferHighlight"
    />

    <ItemTooltip
      v-if="hover && hoveredTooltip"
      :class="{ 'market-item-preview': price?.marketSearch }"
      @pointerenter="keepItemPreview" @pointerleave="leaveItemPreview(); api.setInteractive(false)"
      :tooltip="hoveredTooltip" :language="lang" :character-stats="price?.characterStats"
      :x="hover.x"
      :y="hover.y"
      :viewport="{ width: stage().width, height: stage().height }"
    />

    <section
      ref="cardsEl"
      v-if="card && !stashFrame?.editable"
      class="card floating ornate-panel"
      data-overlay-panel="demo" :data-overlay-active="activePanel === 'demo' || undefined"
      :style="{ left: cardsPos.x + 'px', top: cardsPos.y + 'px' }"
      @mouseenter="api.setInteractive(true)"
      @mouseleave="api.setInteractive(false)"
    >
      <div class="drag" @pointerenter="api.setInteractive(true)" @pointerdown="startDrag($event, 'cards', cardsPos)">⠿ {{ t('card.demoTitle') }}<button class="close" @pointerdown.stop @click="card = null; api.setInteractive(false)">×</button></div>
      <p>{{ t('card.demoBuyer', { name: card.buyer }) }}</p>
      <p>{{ t('card.demoItem', { item: card.item }) }}</p>
      <p>{{ t('card.demoPrice', { price: card.price }) }}</p>
      <p class="value">{{ t('card.demoLocation', { tab: card.tab, cell: card.cell }) }}</p>
    </section>
  </div>
</template>
