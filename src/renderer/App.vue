<script setup lang="ts">
import UpdateNotice from './UpdateNotice.vue';
import { computed, nextTick, onMounted, onBeforeUnmount, reactive, ref, watch } from 'vue';
import ItemTooltip from './ItemTooltip.vue';
import ItemComparison from './ItemComparison.vue';
import InfoTip from './InfoTip.vue';
import FavoriteSearches from './FavoriteSearches.vue';
import PriceFilters from './PriceFilters.vue';
import CurrencyIcon from './CurrencyIcon.vue';
import StashFrameOverlay from './StashFrameOverlay.vue';
import OffersPanel from './OffersPanel.vue';
import { highlightOffer } from '../core/features/stash/offer-highlight';
import { I18n, type Dictionary } from '../core/platform/i18n';
import { cellScreenRect, toOverlayLocal } from '../core/features/stash/highlight';
import { clampPanelPosition } from '../core/platform/window/panels';
import en from '../../locales/en.json';
import ru from '../../locales/ru.json';
import type { StashFrameView, DemoCard, GameSnapshot, PriceCheckView, TradeState } from '../shared/ipc';
import type { Lang, Point, Rect } from '../shared/types';

const i18n = new I18n({ ru: ru as Dictionary, en: en as Dictionary }, 'ru');
const api = window.marketRitual;
const updateVisible = ref(false);

const lang = ref<Lang>('ru');
const snapshot = ref<GameSnapshot | null>(null);
const card = ref<DemoCard | null>(null);
const price = ref<PriceCheckView | null>(null);
const sendingWhisper = ref(false);
const sentWhispers = reactive(new Set<string>());
const whisperStatus = ref('');
const openedWhisper = ref<string | null>(null);
const comparing = ref<string | null>(null);
const favoritesOpen = ref(false);
const favoritesPanel = ref<InstanceType<typeof FavoriteSearches> | null>(null);
function closeFavorites(): void { favoritesOpen.value = false; void api.setPriceInputFocus(false); }
const comparedListing = computed(() => price.value?.listings?.find(listing => listing.id === comparing.value));
function showComparison(id: string): void {
  hover.value = null; openedWhisper.value = null;
  comparing.value = comparing.value === id ? null : id;
}
function moveComparison(position: Point): void {
  panels.comparison = position;
  void api.setPanelPosition('comparison', position.x, position.y);
}
const whisperListing = computed(() => price.value?.listings?.find(listing => listing.id === openedWhisper.value));
function showWhisper(id?: string): void {
  hover.value = null; comparing.value = null; whisperStatus.value = '';
  openedWhisper.value = openedWhisper.value === id ? null : id ?? null;
}
watch(() => [price.value?.checkId, price.value?.searchVersion], () => { openedWhisper.value = null; comparing.value = null; });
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
  excludingSeller.value = true; hover.value = null; comparing.value = null; openedWhisper.value = null;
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
const offerHighlightTarget = ref<{ id: string; tab: string } | null>(null);
let highlightTimer: number | null = null;
let audioContext: AudioContext | null = null;
function setOfferHighlight(target: { id: string; tab: string } | null): void {
  if (highlightTimer !== null) clearTimeout(highlightTimer);
  offerHighlightTarget.value = target;
  // The log cannot detect manual tab changes; keep the frame temporary.
  highlightTimer = target ? window.setTimeout(() => { offerHighlightTarget.value = null; }, 8000) : null;
}
async function playTradeSound(volume: number): Promise<void> {
  if (volume <= 0) return;
  try {
    audioContext ??= new AudioContext();
    await audioContext.resume();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.frequency.value = 740;
    gain.gain.setValueAtTime(Math.min(1, volume) * 0.12, audioContext.currentTime);
    gain.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.16);
    oscillator.connect(gain); gain.connect(audioContext.destination);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    oscillator.start(); oscillator.stop(audioContext.currentTime + 0.16);
  } catch { /* Notification sound must not break the trade queue. */ }
}
function applyTrade(next: TradeState): void {
  if (trade.value && next.revision < trade.value.revision) return;
  trade.value = next;
  if (offerHighlightTarget.value && next.selectedId !== offerHighlightTarget.value.id) setOfferHighlight(null);
  if (next.notify && !next.doNotDisturb) {
    offersPanelOpen.value = true;
    if (next.sound.enabled) void playTradeSound(next.sound.volume);
  }
}
onBeforeUnmount(() => { if (highlightTimer !== null) clearTimeout(highlightTimer); if (audioContext) void audioContext.close(); });

const t = (key: string, vars: Record<string, string | number> = {}, count?: number): string => i18n.t(key, vars, count);

/** Позиции панелей — отдельное состояние: их двигает пользователь, рамки тайника к ним не привязаны. */
const panels = reactive<Record<string, Point>>({});
type Size = { width: number; height: number };
const sizes = reactive<Record<string, Size>>({
  price: { width: 420, height: 320 },
  cards: { width: 420, height: 180 },
  favorites: { width: 480, height: 480 },
});

const priceEl = ref<HTMLElement | null>(null);
const cardsEl = ref<HTMLElement | null>(null);

/** Реальный размер важнее оценки: панель растёт по содержимому, и зажимать её нужно по факту. */
const measureObservers = new Map<string, ResizeObserver>();
onBeforeUnmount(() => { for (const observer of measureObservers.values()) observer.disconnect(); });
function measure(name: string, element: HTMLElement | null): void {
  if (!element) return;
  const read = (): void => {
    sizes[name] = { width: element.offsetWidth, height: element.offsetHeight };
  };
  read();
  measureObservers.get(name)?.disconnect();
  const observer = new ResizeObserver(read);
  observer.observe(element);
  measureObservers.set(name, observer);
}

const viewport = reactive({ width: window.innerWidth, height: window.innerHeight });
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
  return clampPanelPosition(stored, sizes[name] ?? { width: 400, height: 300 }, stage());
}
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
    const position = panels[dragging.name];
    if (position) void api.setPanelPosition(dragging.name, position.x, position.y);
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

watch(() => Boolean(updateVisible.value && snapshot.value?.windowState.foreground || stashFrame.value || price.value || card.value || (trade.value && offersPanelOpen.value) || snapshot.value?.windowState.showFrame || highlight.value),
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
  i18n.setLang(settings.uiLanguage === 'auto' ? (navigator.language.startsWith('ru') ? 'ru' : 'en') : settings.uiLanguage);
  lang.value = i18n.language;
  if (!settings.priceCheckEnabled) closePrice();
}

onMounted(async () => {
  api.onStashFrame(session => { stashFrame.value = session; });
  api.onPriceClear(closePrice);
  api.onShowOffers(() => { offersPanelOpen.value = true; setOfferHighlight(null); });
  api.onOffersUpdate(applyTrade);
  applyTrade(await api.offers());
  if (trade.value?.active.length && !trade.value.doNotDisturb) offersPanelOpen.value = true;
  await refreshSettings();
  await reload();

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
    refiningPrice.value = false;
    price.value = next;
    hover.value = null;
    delete panels.price;
    requestAnimationFrame(() => measure('price', priceEl.value));
  });
});
</script>

<template>
  <div class="stage">
    <UpdateNotice v-show="snapshot?.windowState.foreground" compact overlay class="update-toast" :t="t" @visibility="updateVisible = $event" />
    <StashFrameOverlay v-if="stashFrame" :key="stashFrame.id" :session="stashFrame" :viewport="viewport" :t="t" @finish="api.finishStashFrame(stashFrame!.id, $event)" />
    <div v-if="snapshot?.windowState.showFrame" class="window-frame"><span>{{ t('window.framePreview') }}</span></div>
    <div v-if="highlight && !stashFrame" class="cell-frame" :style="{ left: highlight.x + 'px', top: highlight.y + 'px', width: highlight.width + 'px', height: highlight.height + 'px' }"></div>

    <section
      ref="priceEl"
      v-if="price && !stashFrame?.editable"
      class="card floating price-panel"
      :style="{ left: pricePos.x + 'px', top: pricePos.y + 'px' }"
      @mouseenter="api.setInteractive(true)"
      @mouseleave="api.setInteractive(false)"
    >
      <div class="drag" @pointerenter="api.setInteractive(true)" @pointerdown="startDrag($event, 'price', pricePos)">
        ⠿ {{ t('price.title') }}
        <span v-if="price.tookMs" class="muted">{{ t('price.took', { ms: price.tookMs }) }}</span>
        <span v-if="price.favoriteName" class="muted price-favorite-name" :title="price.favoriteName">★ {{ price.favoriteName }}</span>
        <button class="close" @pointerdown.stop @click="closePrice">×</button>
      </div>
      <PriceFilters v-if="price.checkId" :key="price.checkId + ':' + (price.searchVersion ?? price.ranAt)" :view="price" :language="lang" :t="t" @searching="refiningPrice = $event" @favorites="favoritesOpen = true" @tools-changed="browsePrice({})" />
      <p v-if="price.searchVersion && !refiningPrice && (price.state === 'ok' || price.state === 'no-results')" class="status price-search-receipt" aria-live="polite">{{ t('price.filters.receipt', { version: price.searchVersion, count: price.appliedStats ?? 0 }) }}<template v-if="price.totalMatches !== undefined && price.totalMatches !== null"> · {{ t('price.filters.total', { count: price.totalMatches }) }}</template></p>
      <p v-if="refiningPrice" class="status" role="status">{{ t('price.filters.searching') }}</p>
      <p v-else-if="price.state !== 'ok'" class="status warn">{{ priceStateText(price) }}</p>
      <template v-else>
        <p v-if="!price.sourceItem" class="value">{{ price.item?.baseType }} · {{ price.item?.rarity }}</p>
        <p v-if="price.appliedStats" class="status">{{ t('price.filters.applied', { count: price.appliedStats }) }}</p>
        <p v-for="summary in price.summaries" :key="summary.currency" class="value">
          {{ t('price.stats', { count: summary.stats.count, median: summary.stats.median ?? '—', min: summary.stats.min ?? '—' }) }}
          <CurrencyIcon :currency="summary.currency" :language="lang" />
        </p>
        <div class="price-browse-controls">
          <div class="price-sort-buttons"><span>{{ t('price.sort.label') }}</span><button v-for="field in sortFields" :key="field" :class="{ active: (price.sort ?? 'price') === field }" :disabled="browsingPrice || refiningPrice" @click="browsePrice({ sort: field, order: field === 'price' || field === 'rarity' ? 'asc' : 'desc' })">{{ t('price.sort.' + field) }}</button><button :disabled="browsingPrice || refiningPrice" @click="browsePrice({ order: price.order === 'desc' ? 'asc' : 'desc' })" :title="t(price.order === 'desc' ? 'price.sort.desc' : 'price.sort.asc')">{{ price.order === 'desc' ? '↓' : '↑' }}</button></div>
          <div class="price-pagination"><button :disabled="browsingPrice || refiningPrice || !(price.page ?? 0)" @click="browsePrice({ page: (price.page ?? 0) - 1 })" :aria-label="t('price.page.previous')">←</button><span>{{ t('price.page.number', { page: (price.page ?? 0) + 1, pages: price.pages ?? 1 }) }}</span><button :disabled="browsingPrice || refiningPrice || (price.page ?? 0) + 1 >= (price.pages ?? 1)" @click="browsePrice({ page: (price.page ?? 0) + 1 })" :aria-label="t('price.page.next')">→</button><span class="muted">{{ t('price.page.available', { count: price.availableListings ?? price.listings?.length ?? 0 }) }}</span><InfoTip v-if="!price.appliedStats" :text="t('price.baseOnly')" :label="t('price.info.search')" warning /></div>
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
            <button class="listing-compare" :disabled="!listing.id || !listing.comparison || !price.comparisonItem" :title="t(listing.comparison && price.comparisonItem ? 'price.compare.open' : 'price.compare.empty')" :aria-label="t('price.compare.open')" :aria-expanded="comparing === listing.id" @pointerenter="hover = null" @pointermove.stop @click.stop="listing.id && showComparison(listing.id)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="4" width="7" height="16" rx="1"/><rect x="14" y="4" width="7" height="16" rx="1"/><path d="M5 8h3m8 0h3M5 12h3m8 0h3M5 16h3m8 0h3"/></svg>
            </button>
            <button class="listing-whisper" :disabled="!listing.canWhisper || sendingWhisper || sentWhispers.has(price.checkId + ':' + listing.id)" :title="t(listing.canWhisper ? 'price.whisper' : 'price.whisperUnavailable')" :aria-label="t('price.whisper')" :aria-expanded="openedWhisper === listing.id" aria-controls="seller-whisper-popup" @pointerenter="hover = null" @pointermove.stop @click.stop="showWhisper(listing.id)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>
            </button>
          </li>
        </ul>
        <section v-if="whisperListing" id="seller-whisper-popup" class="seller-whisper-popup" role="dialog" aria-labelledby="seller-whisper-title" @pointermove.stop="hover = null" @keydown.esc.stop="openedWhisper = null">
          <header><strong id="seller-whisper-title">{{ t('price.whisper') }} · {{ whisperListing.account }}</strong><button class="close" :aria-label="t('price.closeMessage')" @click.stop="openedWhisper = null">×</button></header>
          <p class="seller-whisper-text">{{ whisperListing.whisperText ?? t('price.whisperUnavailable') }}</p>
          <p class="status">{{ t('price.whisperHint') }}</p>
          <div class="buttons"><button class="seller-whisper-send" :disabled="!whisperListing.whisperText || sendingWhisper || sentWhispers.has(price.checkId + ':' + whisperListing.id)" @click.stop="writeSeller(whisperListing.id)">{{ t(sentWhispers.has(price.checkId + ':' + whisperListing.id) ? 'price.whisperSentButton' : 'price.sendMessage') }}</button></div>
        </section>
        <p v-if="whisperStatus" class="status" role="status">{{ whisperStatus }}</p>
        <p class="status">{{ t('price.hoverHint') }}</p>
      </template>
    </section>

    <ItemComparison v-if="price?.comparisonItem && comparedListing?.comparison" :own="price.comparisonItem" :found="comparedListing.comparison" :selected="price.selectedStats ?? []" :seller="comparedListing.account" :language="lang" :position="panels.comparison ?? snapshot?.panels.comparison" :t="t" @move="moveComparison" @close="comparing = null" @mouseenter="api.setInteractive(true)" @mouseleave="api.setInteractive(false)" />
    <FavoriteSearches v-if="favoritesOpen" ref="favoritesPanel" :language="lang" :t="t" overlay :style="{ left: favoritesPos.x + 'px', top: favoritesPos.y + 'px' }" @close="closeFavorites" @run="closeFavorites" @drag-start="startDrag($event, 'favorites', favoritesPos)" @mouseenter="api.setInteractive(true)" @mouseleave="api.setInteractive(false)" />
    <OffersPanel
      v-if="trade && offersPanelOpen && !stashFrame?.editable" :trade="trade" :snapshot="snapshot" :viewport="stage()" :language="lang" :t="t"
      @close="offersPanelOpen = false" @highlight="setOfferHighlight"
    />

    <ItemTooltip
      v-if="hover && hoveredTooltip"
      @pointerenter="keepItemPreview" @pointerleave="leaveItemPreview(); api.setInteractive(false)"
      :tooltip="hoveredTooltip" :language="lang" :character-stats="price?.characterStats"
      :x="hover.x"
      :y="hover.y"
      :viewport="{ width: stage().width, height: stage().height }"
    />

    <section
      ref="cardsEl"
      v-if="card && !stashFrame?.editable"
      class="card floating"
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
