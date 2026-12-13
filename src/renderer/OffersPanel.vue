<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { GameSnapshot, TradeState } from '../shared/ipc';
import type { Lang, Point, Rect } from '../shared/types';
import type { Offer } from '../core/features/offers/book';
import type { OfferAction } from '../core/features/offers/actions';
import { validReplyLanguage } from '../core/features/offers/reply-language';
import { highlightOffer } from '../core/features/stash/offer-highlight';
import { clampPanelPosition } from '../core/platform/window/panels';

const props = defineProps<{
  trade: TradeState; snapshot: GameSnapshot | null; viewport: Rect; language: Lang;
  t: (key: string, vars?: Record<string, string | number>) => string;
}>();
const emit = defineEmits<{ close: []; highlight: [target: { id: string; tab: string } | null] }>();
const api = window.marketRitual;
const root = ref<HTMLElement | null>(null);
const size = ref({ width: 440, height: 500 });
const desired = ref<Point | null>(null);
const position = computed(() => clampPanelPosition(desired.value ?? props.snapshot?.panels.offers ?? { x: 16, y: 16 }, size.value, props.viewport));
const orderedOffers = computed(() => [...props.trade.active].sort((a, b) => b.lastReceivedAt - a.lastReceivedAt));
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
const showingHistory = ref(false);
const feedback = ref('');
const copiedText = ref('');
const busy = ref<string | null>(null);
const now = ref(Date.now());
let timer: ReturnType<typeof setInterval> | null = null;
let observer: ResizeObserver | null = null;
let drag: { pointer: Point; origin: Point } | null = null;

watch(() => props.trade.revision, () => { if (props.trade.notify) showingHistory.value = false; });
watch(() => props.trade.selectedId, () => { confirmed.value = false; emit('highlight', null); feedback.value = ''; copiedText.value = ''; });
const highlightReason = computed(() => selected.value ? highlightOffer(props.snapshot?.gameWindow ?? null, selected.value, props.snapshot?.stashTabs ?? [], confirmed.value ? selected.value.section : null).reason : 'confirm-tab');

function age(offer: Offer): string { return props.t('offers.age', { seconds: Math.max(0, Math.floor((now.value - offer.receivedAt) / 1000)) }); }
function conflicts(offer: Offer): number { return props.trade.active.filter(other => other.id !== offer.id && other.league === offer.league && other.section === offer.section && other.column === offer.column && other.row === offer.row).length; }
function autoReplyLabel(offer: Offer): string {
  return props.t(offer.requestLanguage ? 'offers.reply.autoDetected' : 'offers.reply.autoFallback', { language: props.t(offer.requestLanguage === 'ru' ? 'offers.reply.ru' : 'offers.reply.en') });
}
async function changeReplyLanguage(id: string, event: Event): Promise<void> {
  const select = event.target as HTMLSelectElement;
  if (busy.value || !validReplyLanguage(select.value)) return;
  busy.value = id; feedback.value = ''; copiedText.value = '';
  try {
    const result = await api.offerAction(id, 'reply-language', select.value);
    if (!result.ok) throw new Error('Language update failed');
  } catch {
    feedback.value = props.t('offers.actionError');
    select.value = props.trade.active.find(offer => offer.id === id)?.replyLanguage ?? 'auto';
  } finally { busy.value = null; }
}
async function act(id: string, action: OfferAction): Promise<void> {
  if (busy.value) return;
  if (action === 'select' || action === 'dismiss' || action === 'sold') { confirmed.value = false; emit('highlight', null); }
  busy.value = id;
  feedback.value = ''; copiedText.value = '';
  try {
    const result = await api.offerAction(id, action);
    if (!result.ok) feedback.value = props.t('offers.actionError');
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
    else if (result.code === 'copied') { feedback.value = props.t('offers.copied'); copiedText.value = result.text ?? ''; }
  } catch { feedback.value = props.t('offers.actionError'); }
  finally { busy.value = null; }
}
function showHighlight(): void {
  const offer = selected.value;
  if (offer && highlightReason.value === 'ready') emit('highlight', { id: offer.id, tab: offer.section });
}
function clearHighlight(): void { emit('highlight', null); }
function close(): void { disarm(); emit('highlight', null); void api.setInteractive(false); emit('close'); }
function startDrag(event: PointerEvent): void {
  drag = { pointer: { x: event.clientX, y: event.clientY }, origin: position.value };
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  event.preventDefault();
}
function moveDrag(event: PointerEvent): void {
  if (drag) desired.value = { x: drag.origin.x + event.clientX - drag.pointer.x, y: drag.origin.y + event.clientY - drag.pointer.y };
}
function endDrag(): void {
  if (!drag) return;
  drag = null;
  void api.setPanelPosition('offers', position.value.x, position.value.y);
}
onMounted(() => {
  timer = setInterval(() => { now.value = Date.now(); }, 1000);
  if (root.value) {
    observer = new ResizeObserver(() => { if (root.value) size.value = { width: root.value.offsetWidth, height: root.value.offsetHeight }; });
    observer.observe(root.value);
  }
});
onBeforeUnmount(() => { disarm(); if (timer) clearInterval(timer); observer?.disconnect(); void api.setInteractive(false); });
</script>

<template>
  <section ref="root" class="offers-panel floating" :data-language="language" :style="{ left: position.x + 'px', top: position.y + 'px' }" @mouseenter="api.setInteractive(true)" @mouseleave="api.setInteractive(false)">
    <div class="drag" @pointerdown="startDrag" @pointermove="moveDrag" @pointerup="endDrag" @pointercancel="endDrag">
      ⠿ {{ t('offers.title') }} · {{ trade.active.length }}
      <button class="close" @pointerdown.stop @click="close">×</button>
    </div>
    <p class="status" :class="{ warn: trade.logStatus !== 'reading' }">{{ t('offers.log.' + trade.logStatus) }}</p>
    <p v-if="trade.doNotDisturb" class="status">{{ t('offers.dnd') }}</p>
    <p v-if="trade.overflow" class="status warn">{{ t('offers.overflow', { count: trade.overflow }) }}</p>
    <div class="buttons">
      <button :class="{ active: !showingHistory }" @click="showingHistory = false">{{ t('offers.pending') }}</button>
      <button :class="{ active: showingHistory }" @click="showingHistory = true">{{ t('offers.history', { count: trade.history.length }) }}</button>
    </div>
    <div class="stash-navigation-controls">
      <label v-if="folderNames.length">{{ t('offers.currentFolder') }}<select v-model="openedFolder" @change="disarm"><option value="">{{ t('offers.otherFolder') }}</option><option v-for="name in folderNames" :key="name" :value="name">{{ name }}</option></select></label>
      <button :disabled="busy !== null" :class="{ active: stashOpen }" @click="confirmStash">{{ t(stashOpen ? 'offers.stashDisarm' : 'offers.stashArm') }}</button>
      <p class="status">{{ t('offers.stashNavigationHint') }}</p>
      <p v-if="stashOpen" class="status">{{ t('offers.stashArmed', { seconds: Math.max(0, Math.ceil((armedUntil - now) / 1000)) }) }}</p>
    </div>
    <div v-if="!showingHistory" class="offer-list">
      <p v-if="!trade.active.length" class="status">{{ t('offers.empty') }}</p>
      <article v-for="offer in orderedOffers" :key="offer.id" class="offer" :class="{ selected: offer.id === trade.selectedId, fresh: offer.id === trade.newOfferId && trade.notify }" @click="act(offer.id, 'select')">
        <div class="offer-heading"><strong>{{ offer.buyer }}</strong><span class="muted">{{ age(offer) }} <template v-if="offer.repeats > 1">· ×{{ offer.repeats }}</template></span></div>
        <p class="value">{{ offer.item }}</p>
        <p class="value">{{ offer.amount }} {{ offer.currency }} · {{ offer.league }}</p>
        <p class="status">{{ t('offers.location', { tab: offer.section, column: offer.column, row: offer.row }) }}</p>
        <p v-if="conflicts(offer)" class="status warn">{{ t('offers.conflict', { count: conflicts(offer) }) }}</p>
        <template v-if="offer.id === trade.selectedId">
          <div class="offer-reply-language" @click.stop>
            <label>{{ t('offers.reply.language') }}<select :value="offer.replyLanguage ?? 'auto'" :disabled="busy !== null" @change="changeReplyLanguage(offer.id, $event)">
              <option value="auto">{{ autoReplyLabel(offer) }}</option>
              <option value="ru">{{ t('offers.reply.ru') }}</option>
              <option value="en">{{ t('offers.reply.en') }}</option>
            </select></label>
            <p class="status">{{ t('offers.reply.hint') }}</p>
          </div>
          <div class="buttons" @click.stop>
            <button v-for="action in ['invite', 'trade', 'wait', 'thanks', 'sold', 'no', 'fixed', 'kick'] as const" :key="action" :disabled="busy !== null" @click="act(offer.id, action)">{{ t('offers.action.' + action) }}</button>
            <button :disabled="busy !== null" @click="act(offer.id, 'dismiss')">{{ t('offers.action.dismiss') }}</button>
          </div>
          <div class="offer-highlight-controls" @click.stop>
            <p class="status">{{ t('offers.openTab', { tab: offer.section }) }}</p>
            <label class="check"><input v-model="confirmed" type="checkbox" @change="clearHighlight" />{{ t('offers.tabConfirmed', { tab: offer.section }) }}</label>
            <p v-if="highlightReason !== 'ready'" class="status">{{ t('offers.highlight.' + highlightReason) }}</p>
            <button :disabled="highlightReason !== 'ready'" @click="showHighlight">{{ t('offers.highlightButton') }}</button>
            <button @click="clearHighlight">{{ t('offers.hideHighlight') }}</button>
          </div>
        </template>
      </article>
    </div>
    <div v-else class="offer-list">
      <p class="status">{{ t('offers.sessionHistory') }}</p>
      <article v-for="offer in trade.history" :key="offer.id" class="offer">
        <strong>{{ offer.buyer }}</strong> · {{ t('offers.status.' + offer.status) }}
        <p>{{ offer.item }} · {{ offer.amount }} {{ offer.currency }}</p>
      </article>
    </div>
    <p v-if="feedback" class="status">{{ feedback }}</p>
    <p v-if="copiedText" class="reply-preview">{{ copiedText }}</p>
    <p class="notice">{{ t('offers.clipboardHint') }}</p>
  </section>
</template>
