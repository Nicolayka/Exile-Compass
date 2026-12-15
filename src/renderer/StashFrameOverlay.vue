<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { StashFrameView } from '../shared/ipc';
import type { Point, Rect, Size } from '../shared/types';
import { adjustStashFrame, anchorFromFrame, frameFromAnchor } from '../core/features/stash/frame-editor';
import type { StashAnchor } from '../core/features/stash/highlight';
const props = defineProps<{ session: StashFrameView; viewport: Size; t: (key: string) => string }>();
const emit = defineEmits<{ finish: [anchor: StashAnchor | null] }>();
const api = window.marketRitual;
const mode = ref<'position' | 'size'>('position');
const step = ref(5);
const rect = ref<Rect>(frameFromAnchor(props.session.draft.anchor, props.session.draft.kind, props.viewport));
watch(() => [props.session, props.viewport.width, props.viewport.height], () => { rect.value = frameFromAnchor(props.session.draft.anchor, props.session.draft.kind, props.viewport); mode.value = 'position'; });
const cells = computed(() => props.session.draft.kind === 'quad' ? 24 : 12);
const style = computed(() => ({ left: rect.value.x + 'px', top: rect.value.y + 'px', width: rect.value.width + 'px', height: rect.value.height + 'px', backgroundSize: `${rect.value.width / cells.value}px ${rect.value.height / cells.value}px` }));
let drag: { pointer: Point; rect: Rect; mode: 'position' | 'size' } | null = null;
function down(event: PointerEvent): void {
  if (event.button !== 0 || !props.session.editable) return;
  drag = { pointer: { x: event.clientX, y: event.clientY }, rect: { ...rect.value }, mode: mode.value };
  (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId); event.preventDefault();
}
function move(event: PointerEvent): void {
  if (!drag) return;
  rect.value = adjustStashFrame(drag.rect, drag.mode, event.clientX - drag.pointer.x, event.clientY - drag.pointer.y, step.value, props.viewport, props.session.draft.kind);
}
function stop(event?: PointerEvent): void {
  drag = null;
  if (event) {
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
    if (event.type === 'pointercancel' || event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) void api.setInteractive(false);
  }
}
function nudge(dx: number, dy: number): void { rect.value = adjustStashFrame(rect.value, mode.value, dx * step.value, dy * step.value, step.value, props.viewport, props.session.draft.kind); }
function finish(): void { const anchor = anchorFromFrame(rect.value, props.session.draft.kind, props.viewport); if (anchor) emit('finish', anchor); }
</script>
<template>
  <div class="stash-grid-frame" :style="style" :class="{ editing: session.editable }">
    <span class="stash-grid-label">{{ session.draft.label }} · {{ cells }} × {{ cells }}</span>
    <button v-if="session.editable" class="stash-grid-handle" :class="mode" :aria-label="t(mode === 'position' ? 'stashFrame.position' : 'stashFrame.size')" @mouseenter="api.setInteractive(true)" @mouseleave="!drag && api.setInteractive(false)" @pointerdown="down" @pointermove="move" @pointerup="stop" @pointercancel="stop">{{ mode === 'position' ? '1' : '2' }}</button>
  </div>
  <section v-if="session.editable" class="stash-frame-tools card ornate-panel" @mouseenter="api.setInteractive(true)" @mouseleave="api.setInteractive(false)">
    <strong>{{ t('stashFrame.title') }}</strong>
    <p class="status">{{ t('stashFrame.steps') }}</p>
    <div class="buttons"><button :class="{ active: mode === 'position' }" @click="stop(); mode = 'position'">1. {{ t('stashFrame.position') }}</button><button :class="{ active: mode === 'size' }" @click="stop(); mode = 'size'">2. {{ t('stashFrame.size') }}</button></div>
    <label>{{ t('stashFrame.step') }} <select v-model.number="step"><option :value="1">1 px</option><option :value="5">5 px</option><option :value="10">10 px</option></select></label>
    <div class="buttons"><button v-for="(delta, index) in [[-1, 0], [1, 0], [0, -1], [0, 1]]" :key="index" @click="nudge(delta[0]!, delta[1]!)">{{ ['←', '→', '↑', '↓'][index] }}</button></div>
    <p class="status">X {{ Math.round(rect.x) }} · Y {{ Math.round(rect.y) }} · {{ Math.round(rect.width) }} × {{ Math.round(rect.height) }}</p>
    <div class="buttons"><button @click="finish">3. {{ t('stashFrame.apply') }}</button><button @click="emit('finish', null)">{{ t('stashFrame.cancel') }}</button></div>
  </section>
</template>
