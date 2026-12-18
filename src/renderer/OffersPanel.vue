<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { GameSnapshot, TradeState } from '../shared/ipc';
import type { Lang, Point, Rect,PanelPlacement } from '../shared/types';
import type { Offer } from '../core/features/offers/book';
import type { OfferAction } from '../core/features/offers/actions';
import type { TradeChatAction } from '../core/features/price-check/whisper';
import type { ReplyLanguageMode } from '../core/features/offers/reply-language';
import { highlightOffer } from '../core/features/stash/offer-highlight';
import { clampPanelPosition } from '../core/platform/window/panels';
import ReplyLanguagePicker from './ReplyLanguagePicker.vue';
import PanelPin from './PanelPin.vue';
import OfferItemName from './OfferItemName.vue';
import currencies from '../../data/currencies.json';
import CurrencyIcon from './CurrencyIcon.vue';
import TradeConversation from './TradeConversation.vue';
import type { ItemTooltip as TooltipModel } from '../core/features/price-check/tooltip';

const props = defineProps<{
  trade: TradeState; snapshot: GameSnapshot | null; viewport: Rect; language: Lang;
  pinned?: boolean; position?: PanelPlacement;
  itemPreviews?: Record<string, TooltipModel>;
  t: (key: string, vars?: Record<string, string | number>) => string;
}>();
const emit = defineEmits<{ close: []; highlight: [target: { id: string; tab: string } | null]; move: [position: Point]; togglePin: [] }>();
const api = window.marketRitual;
const saleDraft=ref<{id:string;amount:number|null;currency:string}|null>(null);
function recordSale(id:string){const offer=props.trade.active.find(o=>o.id===id)??props.trade.history.find(o=>o.id===id);if(offer)saleDraft.value={id,amount:offer.priceUnspecified?null:offer.amount,currency:offer.currency||'exalted'};}
async function confirmSale(){if(!saleDraft.value||saleDraft.value.amount===null||!Number.isFinite(saleDraft.value.amount)||saleDraft.value.amount<0)return;try{const draft=saleDraft.value;const ok=await api.confirmSale?.(draft.id,{amount:draft.amount!,currency:draft.currency});feedback.value=props.t(ok?'sales.recorded':'offers.actionError');if(ok)saleDraft.value=null;}catch{feedback.value=props.t('offers.actionError');}}


const root = ref<HTMLElement | null>(null);
const size = ref({ width: 390, height: 400 });
const desired = ref<Point | null>(null);
watch(()=>props.position,()=>{desired.value=null;});
const position = computed(() => clampPanelPosition(desired.value ?? props.position ?? props.snapshot?.panels.offers ?? { x: 16, y: 16 }, size.value, props.viewport));
const actionIcons = { invite: '👥', trade: '🤝', wait: '⏳', thanks: '💬', sold: '✅', no: '❌', fixed: '🔒', kick: '🚪', dismiss: '🗑️' };
const sentActions = [
  { action: 'visit', icon: '🏠', label: 'offers.visitPlayer' },
  { action: 'trade', icon: '🤝', label: 'offers.action.trade' },
  { action: 'invite', icon: '👥', label: 'offers.action.invite' },
  { action: 'thanks', icon: '💬', label: 'offers.action.thanks' },
  { action: 'wait', icon: '⏳', label: 'offers.sellerWait' },
  { action: 'no', icon: '❌', label: 'offers.action.no' },
  { action: 'leave', icon: '🚪', label: 'offers.leaveParty' },
] as const;
const feed = computed(() => [
  ...props.trade.active.map(offer => ({ kind: 'offer' as const, id: offer.id, at: offer.lastReceivedAt, offer })),
  ...(props.trade.incomingMessages ?? []).map(message => ({ ...message, kind: 'received' as const, at: message.receivedAt, player: message.sender })),
  ...props.trade.outgoing.map(message => ({ ...message, kind: 'sent' as const, at: message.sentAt, player: message.recipient })),
].sort((a, b) => b.at - a.at));
const visibleFeed = computed(() => feed.value.filter(entry => tab.value === 'outgoing' ? entry.kind === 'sent' : entry.kind !== 'sent'));
const tabItems = computed(() => [
  { id: 'incoming', icon: '📥', label: 'offers.incomingTab', count: props.trade.active.length + (props.trade.incomingMessages?.length ?? 0) },
  { id: 'outgoing', icon: '📤', label: 'offers.outgoingTab', count: props.trade.outgoing.length },
  { id: 'history', icon: '🕘', label: 'offers.historyTab', count: props.trade.history.length },
] as const);
const selected = computed(() => props.trade.active.find(offer => offer.id === props.trade.selectedId) ?? null);
const confirmed = ref(false);
const armedUntil = ref(0);
const openedFolder = ref('');
const folderNames = computed(() => [...new Set((props.snapshot?.stashTabs ?? []).flatMap(tab => tab.folder ? [tab.folder.name] : []))]);
const stashOpen = computed(() => armedUntil.value > now.value);
async function confirmStash(): Promise<void> {
  if (busy.value) return;
  if (stashOpen.value) { disarm(); return; }
  try {
    const result = await (openedFolder.value ? api.stashArm(true, openedFolder.value) : api.stashArm(true));
    armedUntil.value = result.ok ? result.expiresAt ?? 0 : 0;
    feedback.value = result.ok ? '' : props.t('offers.navigate.' + result.code);
  } catch { armedUntil.value = 0; feedback.value = props.t('offers.actionError'); }
}
function disarm(): void { armedUntil.value = 0; confirmed.value = false; emit('highlight', null); void api.stashArm?.(false)?.catch(() => {}); }
watch(() => JSON.stringify([props.snapshot?.windowState.foreground, props.snapshot?.gameWindow?.x, props.snapshot?.gameWindow?.y, props.snapshot?.gameWindow?.width, props.snapshot?.gameWindow?.height]), () => { disarm(); confirmed.value = false; emit('highlight', null); });
const tab = ref<'incoming' | 'outgoing' | 'history'>(props.trade.notify ? props.trade.newRequestDirection ?? 'incoming' : 'incoming');
const sentTime = computed(() => new Intl.DateTimeFormat(props.language, { timeStyle: 'short' }));
const sentDateTime = computed(() => new Intl.DateTimeFormat(props.language, { dateStyle: 'short', timeStyle: 'short' }));
const priceFormat = computed(() => new Intl.NumberFormat(props.language, { maximumFractionDigits: 8 }));
const feedback = ref('');
const busy = ref<string | null>(null);
const now = ref(Date.now());
let timer: ReturnType<typeof setInterval> | null = null;
let observer: ResizeObserver | null = null;
let drag: { pointer: Point; origin: Point; id: number; handle: HTMLElement } | null = null;

watch(() => props.trade.revision, () => {
  if (props.trade.notify && props.trade.newRequestDirection) tab.value = props.trade.newRequestDirection;
});
watch(() => props.trade.selectedId, () => { confirmed.value = false; emit('highlight', null); feedback.value = ''; });
const highlightReason = computed(() => selected.value ? highlightOffer(props.snapshot?.gameWindow ?? null, selected.value, props.snapshot?.stashTabs ?? [], confirmed.value ? selected.value.section : null).reason : 'confirm-tab');

function timeLabel(at: number): string {
  const sameDay = new Date(at).toDateString() === new Date(now.value).toDateString();
  return (sameDay ? sentTime.value : sentDateTime.value).format(at);
}
function conflicts(offer: Offer): number { return props.trade.active.filter(other => other.id !== offer.id && other.league === offer.league && other.section === offer.section && other.column === offer.column && other.row === offer.row).length; }
async function changeReplyLanguage(offer: {id:string;replyLanguage?:ReplyLanguageMode}, language: ReplyLanguageMode): Promise<void> {
  if (busy.value || (offer.replyLanguage ?? 'auto') === language) return;
  busy.value = offer.id; feedback.value = '';
  try {
    const result = await api.offerAction(offer.id, 'reply-language', language);
    if (!result.ok) throw new Error('Language update failed');
  } catch {
    feedback.value = props.t('offers.actionError');
  } finally { busy.value = null; }
}
async function act(id: string, action: OfferAction): Promise<void> {
  if (busy.value) return;
  if (action === 'select' || action === 'dismiss' || action === 'sold') { confirmed.value = false; emit('highlight', null); }
  busy.value = id;
  feedback.value = '';
  try {
    const result = await api.offerAction(id, action);
    if (!result.ok) feedback.value = props.t(result.code==='focus-lost'?'offers.sendFocusError':'offers.actionError');
    else if (action === 'select' && stashOpen.value) {
      const navigation = await api.stashNavigate(id);
      await nextTick();
      if (navigation.ok) {
        const requested = props.trade.active.find(entry => entry.id === id);
        openedFolder.value = props.snapshot?.stashTabs.find(tab => tab.name === requested?.section)?.folder?.name ?? '';
        const offer = props.trade.active.find(entry => entry.id === id);
        if (offer && props.trade.selectedId === id && stashOpen.value) { confirmed.value = true; emit('highlight', { id, tab: offer.section }); }
      } else {
        feedback.value = props.t('offers.navigate.' + navigation.code);
        if (['not-armed', 'no-game', 'target-changed', 'input-error', 'keys-held'].includes(navigation.code)) disarm();
      }
    }
    else if (result.code === 'sent') feedback.value = props.t('offers.sent');
  } catch { feedback.value = props.t('offers.actionError'); }
  finally { busy.value = null; }
}
async function playerAction(id: string, action: TradeChatAction = 'locate'): Promise<void> {
  if (busy.value) return;
  busy.value = id;
  feedback.value = '';

  try {
    const result = await api.tradePlayerAction(id, action);
    feedback.value = props.t(result.ok ? (action === 'locate' ? 'offers.checkSent' : action === 'repeat' ? 'offers.repeatSent' : 'offers.playerActionSent') : 'offers.playerActionError');
  } catch { feedback.value = props.t('offers.playerActionError'); }
  finally { busy.value = null; }
}
async function removeRequest(id: string): Promise<void> {
  if (busy.value) return;
  busy.value = id;
  feedback.value = '';

  try {
    if (!await api.removeTradeRequest(id)) feedback.value = props.t('offers.removeError');
  } catch { feedback.value = props.t('offers.removeError'); }
  finally { busy.value = null; }
}
function showHighlight(): void {
  const offer = selected.value;
  if (offer && highlightReason.value === 'ready') emit('highlight', { id: offer.id, tab: offer.section });
}
function clearHighlight(): void { emit('highlight', null); }
function close(): void { emit('close'); }
function startDrag(event: PointerEvent): void {
  if (props.pinned || event.button !== 0 || drag) return;
  const handle = event.currentTarget as HTMLElement;
  drag = { pointer: { x: event.clientX, y: event.clientY }, origin: position.value, id: event.pointerId, handle };
  try { handle.setPointerCapture?.(event.pointerId); } catch { /* Window listeners also receive pointer movement. */ }
  window.addEventListener('pointermove', moveDrag);
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  window.addEventListener('blur', endDrag);
  event.preventDefault();
}
function moveDrag(event: PointerEvent): void {
  if (!drag || drag.id !== event.pointerId || props.pinned) return;
  desired.value = { x: drag.origin.x + event.clientX - drag.pointer.x, y: drag.origin.y + event.clientY - drag.pointer.y };
}
function endDrag(event?: Event): void {
  if (!drag || (event && 'pointerId' in event && drag.id !== event.pointerId)) return;
  const { handle, id } = drag;
  drag = null;
  try { if (handle.hasPointerCapture?.(id)) handle.releasePointerCapture(id); } catch { /* The handle can already be detached. */ }
  window.removeEventListener('pointermove', moveDrag);
  window.removeEventListener('pointerup', endDrag);
  window.removeEventListener('pointercancel', endDrag);
  window.removeEventListener('blur', endDrag);
  if (desired.value) {
    desired.value = { ...position.value };
    emit('move', desired.value);
  }
}
function togglePin(): void { endDrag(); emit('togglePin'); }
onMounted(() => {
  timer = setInterval(() => { now.value = Date.now(); }, 1000);
  if (root.value) {
    observer = new ResizeObserver(() => { if (root.value) size.value = { width: root.value.offsetWidth, height: root.value.offsetHeight }; });
    observer.observe(root.value);
  }
});
onBeforeUnmount(() => { endDrag(); disarm(); if (timer) clearInterval(timer); observer?.disconnect(); void api.setInteractive(false); });
</script>

<template>
  <section ref="root" class="card ornate-panel offers-panel floating" :data-language="language" :style="{ left: position.x + 'px', top: position.y + 'px', ...(props.position?.size?{width:props.position.size.width+'px',height:props.position.size.height+'px'}:{}) }" @mouseenter="api.setInteractive(true)" @mouseleave="api.setInteractive(false)" @keydown.esc.stop="close">
    <header class="offers-header">
      <div class="offers-title" :class="{ drag: !pinned }" @pointerdown="startDrag"><span v-if="!pinned" aria-hidden="true">⠿ </span>{{ t('offers.title') }}</div>
      <nav class="offer-tabs" :aria-label="t('offers.title')">
        <button v-for="item in tabItems" :key="item.id" class="trade-icon offer-tab" type="button" :data-trade-tab="item.id"
          :aria-pressed="tab === item.id" :title="t(item.label)" :aria-label="t(item.label)"
          @click="tab = item.id"><span aria-hidden="true">{{ item.icon }}</span><span>{{ t(item.label) }}</span><span>{{ item.count }}</span></button>
      </nav>
      <span v-if="trade.logStatus !== 'reading'" class="trade-indicator warn" :title="t('offers.log.' + trade.logStatus)" :aria-label="t('offers.log.' + trade.logStatus)">⚠</span>
      <span v-if="trade.doNotDisturb" class="trade-indicator" :title="t('offers.dnd')" :aria-label="t('offers.dnd')">⊘</span>
      <span v-if="trade.overflow" class="trade-indicator warn" :title="t('offers.overflow', { count: trade.overflow })" :aria-label="t('offers.overflow', { count: trade.overflow })">!</span>
      <PanelPin :pinned="!!pinned" :label="t(pinned ? 'areaGuide.unpin' : 'areaGuide.pin')" @toggle="togglePin" />
      <button type="button" class="close" :title="t('offers.hideQueue')" :aria-label="t('offers.hideQueue')" @click.stop="close">×</button>
    </header>
    <details v-if="tab === 'incoming' && trade.active.length" class="stash-navigation-controls">
      <summary :title="t('offers.stashControls')" :aria-label="t('offers.stashControls')"><span aria-hidden="true">📦</span> {{ t('offers.button.stash') }}<span v-if="stashOpen" class="stash-ready"> · {{ t('offers.stashArmed', { seconds: Math.max(0, Math.ceil((armedUntil - now) / 1000)) }) }}</span></summary>
      <label v-if="folderNames.length">{{ t('offers.currentFolder') }}<select v-model="openedFolder" @change="disarm"><option value="">{{ t('offers.otherFolder') }}</option><option v-for="name in folderNames" :key="name" :value="name">{{ name }}</option></select></label>
      <button :disabled="busy !== null" :class="{ active: stashOpen }" @click="confirmStash">{{ t(stashOpen ? 'offers.stashDisarm' : 'offers.stashArm') }}</button>
      <p class="status">{{ t('offers.stashNavigationHint') }}</p>
    </details>
    <div v-if="tab !== 'history'" class="offer-list offer-message-area" :aria-label="t(tab === 'outgoing' ? 'offers.outgoingTab' : 'offers.incomingTab')">
      <p v-if="!visibleFeed.length" class="status offer-empty">{{ t(tab === 'outgoing' ? 'offers.outgoingEmpty' : 'offers.incomingEmpty') }}</p>
      <template v-for="entry in visibleFeed" :key="entry.id">
      <article v-if="entry.kind === 'offer'" class="offer" :class="{ selected: entry.id === trade.selectedId, fresh: entry.id === trade.newOfferId && trade.notify }" @click="act(entry.id, 'select')">
        <div class="offer-heading">
          <strong><OfferItemName :item="entry.offer.item" :player="entry.offer.buyer" :tooltip="itemPreviews?.[entry.id]" :viewport="viewport" :language="language" /> · <span class="offer-price"><span v-if="entry.offer.priceUnspecified" class="muted">{{t('offers.priceUnspecified')}}</span><template v-else>{{ priceFormat.format(entry.offer.amount) }} <CurrencyIcon :currency="entry.offer.currency" :language="language" /></template></span></strong>
          <span class="muted offer-time" :title="sentDateTime.format(entry.at)">{{ timeLabel(entry.at) }} <template v-if="entry.offer.repeats > 1">· ×{{ entry.offer.repeats }}</template></span>
          <div class="offer-actions">
            <button class="trade-icon" type="button" :disabled="busy !== null" :title="t('offers.ignorePlayer')" :aria-label="t('offers.ignorePlayer')" @click.stop="playerAction(entry.id, 'ignore')"><span aria-hidden="true">🚫</span> {{ t('offers.button.ignore') }}</button>
            <button class="trade-icon" type="button" :disabled="busy !== null" :title="t('offers.removeRequest')" :aria-label="t('offers.removeRequest')" @click.stop="removeRequest(entry.id)"><span aria-hidden="true">🗑️</span> {{ t('offers.button.dismiss') }}</button>
          </div>
        </div>
        <p class="status">{{ t('offers.location', { tab: entry.offer.section, column: entry.offer.column, row: entry.offer.row }) }}</p>
        <p v-if="conflicts(entry.offer)" class="status warn">{{ t('offers.conflict', { count: conflicts(entry.offer) }) }}</p>
        <TradeConversation v-if="trade.showTradeConversation !== false" :messages="entry.offer.conversation" :player="entry.offer.buyer" :language="language" :t="t"/>
        <template v-if="entry.id === trade.selectedId">
          <div class="offer-toolbar" @click.stop>
            <ReplyLanguagePicker :value="entry.offer.replyLanguage" :detected="entry.offer.detectedReplyLanguage" :disabled="busy!==null" :t="t" @change="changeReplyLanguage(entry.offer,$event)"/>
            <div class="offer-actions">
              <button class="trade-icon" type="button" :disabled="busy !== null" :title="t('offers.checkPlayer')" :aria-label="t('offers.checkPlayer')" @click="playerAction(entry.id)"><span aria-hidden="true">📍</span> {{ t('offers.button.locate') }}</button>
              <button class="trade-icon" :title="t('sales.confirm')" :aria-label="t('sales.confirm')" @click="recordSale(entry.id)"><span aria-hidden="true">🧾</span> {{ t('offers.button.sale') }}</button>
              <button v-for="(icon, action) in actionIcons" :key="action" class="trade-icon" type="button" :disabled="busy !== null"
                :title="t('offers.action.' + action)" :aria-label="t('offers.action.' + action)" @click="act(entry.id, action)"><span aria-hidden="true">{{ icon }}</span> {{ t('offers.button.' + action) }}</button>
            </div>
          </div>
          <details class="offer-highlight-controls" @click.stop>
            <summary :title="t('offers.highlightButton')" :aria-label="t('offers.highlightButton')"><span aria-hidden="true">🔎</span> {{ t('offers.button.highlight') }}</summary>
            <label class="check"><input v-model="confirmed" type="checkbox" @change="clearHighlight" />{{ t('offers.tabConfirmed', { tab: entry.offer.section }) }}</label>
            <p v-if="highlightReason !== 'ready'" class="status">{{ t('offers.highlight.' + highlightReason) }}</p>
            <button :disabled="highlightReason !== 'ready'" @click="showHighlight">{{ t('offers.highlightButton') }}</button>
            <button @click="clearHighlight">{{ t('offers.hideHighlight') }}</button>
          </details>
        </template>
      </article>
      <article v-else class="offer offer-message">
        <div class="offer-heading">
          <strong><OfferItemName :item="entry.item" :player="entry.player" :tooltip="entry.kind === 'sent' ? entry.tooltip : undefined" :viewport="viewport" :language="language" /> · <span class="offer-price"><span v-if="entry.priceUnspecified" class="muted">{{t('offers.priceUnspecified')}}</span><template v-else>{{ priceFormat.format(entry.amount) }} <CurrencyIcon :currency="entry.currency" :language="language" /></template></span></strong>
          <span class="muted offer-time" :title="sentDateTime.format(entry.at)">{{ timeLabel(entry.at) }}</span>
        </div>
        <p v-if="entry.kind === 'received'" class="status">{{ t('offers.unknownLocation') }}</p>
        <TradeConversation v-if="trade.showTradeConversation !== false" :messages="entry.conversation" :player="entry.player" :language="language" :t="t"/>
        <div class="offer-heading">
          <div class="offer-actions">
            <button class="trade-icon" type="button" :disabled="busy !== null" :title="t('offers.checkPlayer')" :aria-label="t('offers.checkPlayer')" @click="playerAction(entry.id)"><span aria-hidden="true">📍</span> {{ t('offers.button.locate') }}</button>
            <template v-if="entry.kind === 'sent'">
              <ReplyLanguagePicker :value="entry.replyLanguage" :detected="entry.detectedReplyLanguage" :known="entry.sellerLanguage" :disabled="busy!==null" :t="t" @change="changeReplyLanguage(entry,$event)"/>
              <button class="trade-icon" type="button" :disabled="busy !== null" :title="t('offers.repeatRequest')" :aria-label="t('offers.repeatRequest')" @click="playerAction(entry.id, 'repeat')"><span aria-hidden="true">🔁</span> {{ t('offers.button.repeat') }}</button>
              <button v-for="{ action, icon, label } in sentActions" :key="action" class="trade-icon" type="button"
                :disabled="busy !== null" :title="t(label)" :aria-label="t(label)" @click="playerAction(entry.id, action)"><span aria-hidden="true">{{ icon }}</span> {{ t('offers.button.' + action) }}</button>
            </template>
            <button class="trade-icon" type="button" :disabled="busy !== null" :title="t('offers.ignorePlayer')" :aria-label="t('offers.ignorePlayer')" @click="playerAction(entry.id, 'ignore')"><span aria-hidden="true">🚫</span> {{ t('offers.button.ignore') }}</button>
            <button class="trade-icon" type="button" :disabled="busy !== null" :title="t('offers.removeRequest')" :aria-label="t('offers.removeRequest')" @click="removeRequest(entry.id)"><span aria-hidden="true">🗑️</span> {{ t('offers.button.dismiss') }}</button>
          </div>
        </div>
      </article>
      </template>
    </div>
    <div v-else class="offer-list offer-message-area" :aria-label="t('offers.historyTab')">
      <p v-if="!trade.history.length" class="status offer-empty">{{ t('offers.historyEmpty') }}</p>
      <article v-for="offer in trade.history" :key="offer.id" class="offer">
        <div class="offer-heading">
          <strong><OfferItemName :item="offer.item" :player="offer.buyer" :tooltip="itemPreviews?.[offer.id]" :viewport="viewport" :language="language" /> · <span class="offer-price"><span v-if="offer.priceUnspecified" class="muted">{{t('offers.priceUnspecified')}}</span><template v-else>{{ priceFormat.format(offer.amount) }} <CurrencyIcon :currency="offer.currency" :language="language" /></template></span></strong>
          <span :title="t('offers.status.' + offer.status)" :aria-label="t('offers.status.' + offer.status)">{{ offer.status === 'sold' ? '✅' : offer.status === 'overflow' ? '!' : '×' }}</span>
          <span class="muted offer-time" :title="sentDateTime.format(offer.lastReceivedAt)">{{ timeLabel(offer.lastReceivedAt) }}</span>
        </div>
        <TradeConversation v-if="trade.showTradeConversation !== false" :messages="offer.conversation" :player="offer.buyer" :language="language" :t="t"/>
        <div class="offer-actions">
          <button class="trade-icon" :title="t('sales.confirm')" @click="recordSale(offer.id)"><span aria-hidden="true">🧾</span> {{ t('offers.button.sale') }}</button><button class="trade-icon" type="button" :disabled="busy !== null" :title="t('offers.checkPlayer')" :aria-label="t('offers.checkPlayer')" @click="playerAction(offer.id)"><span aria-hidden="true">📍</span> {{ t('offers.button.locate') }}</button>
          <button class="trade-icon" type="button" :disabled="busy !== null" :title="t('offers.ignorePlayer')" :aria-label="t('offers.ignorePlayer')" @click="playerAction(offer.id, 'ignore')"><span aria-hidden="true">🚫</span> {{ t('offers.button.ignore') }}</button>
        </div>
      </article>
    </div>
    <div v-if="saleDraft" class="sale-confirm ornate-panel"><p>{{t('sales.confirmPrompt')}}</p><div class="row"><input v-model.number="saleDraft.amount" type="number" min="0" :aria-label="t('sales.amount')"/><select v-model="saleDraft.currency" :aria-label="t('price.currencies')"><option v-for="currency in currencies.entries" :key="currency.id" :value="currency.id">{{currency[language]}}</option></select></div><div class="companion-actions"><button :disabled="saleDraft.amount===null||!Number.isFinite(saleDraft.amount)||saleDraft.amount<0" @click="confirmSale">{{t('sales.confirm')}}</button><button @click="saleDraft=null">{{t('capture.cancel')}}</button></div></div>
    <p v-if="feedback" class="status" role="status">{{ feedback }}</p>
  </section>
</template>

<style scoped>
.offer-time { white-space: nowrap; flex-shrink: 0; }
</style>
