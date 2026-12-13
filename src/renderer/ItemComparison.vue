<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount } from 'vue';
import { clampPanelPosition } from '../core/platform/window/panels';
import type { Point } from '../shared/types';
import { compareItems, type ComparisonItem, type ComparisonRow } from '../core/features/price-check/comparison';
import type { SelectedStat } from '../core/features/market-api/stat-catalog';
const props = defineProps<{
  own: ComparisonItem; found: ComparisonItem; selected: SelectedStat[]; language: 'ru' | 'en'; seller?: string | null;
  t: (key: string, vars?: Record<string, string | number>) => string;
  position?: Point;
}>();
const emit = defineEmits<{ close: []; move: [position: Point] }>();
const root = ref<HTMLElement | null>(null);
const viewport = ref({ width: window.innerWidth, height: window.innerHeight });
const size = ref({ width: 0, height: 0 });
const desired = ref<Point | null>(null);
const position = computed(() => clampPanelPosition(desired.value ?? props.position ?? { x: (viewport.value.width - size.value.width) / 2, y: (viewport.value.height - size.value.height) / 2 }, size.value, { x: 0, y: 0, ...viewport.value }));
const style = computed(() => size.value.width ? { left: position.value.x + 'px', top: position.value.y + 'px', transform: 'none' } : undefined);
let observer: ResizeObserver | null = null;
let drag: { pointer: Point; origin: Point; id: number; handle: HTMLElement } | null = null;
function resize(): void {
  viewport.value = { width: window.innerWidth, height: window.innerHeight };
  if (root.value) { const rect = root.value.getBoundingClientRect(); size.value = { width: rect.width, height: rect.height }; }
}
function startDrag(event: PointerEvent): void {
  if (event.button !== 0 || !root.value || drag) return;
  const rect = root.value.getBoundingClientRect();
  const handle = event.currentTarget as HTMLElement;
  drag = { pointer: { x: event.clientX, y: event.clientY }, origin: { x: rect.x, y: rect.y }, id: event.pointerId, handle };
  try { handle.setPointerCapture?.(event.pointerId); } catch { /* Window listeners keep the drag usable if capture is unavailable. */ }
  window.addEventListener('pointermove', moveDrag); window.addEventListener('pointerup', endDrag); window.addEventListener('pointercancel', endDrag); window.addEventListener('blur', endDrag);
  event.preventDefault();
}
function moveDrag(event: PointerEvent): void {
  if (!drag || event.pointerId !== drag.id) return;
  desired.value = { x: drag.origin.x + event.clientX - drag.pointer.x, y: drag.origin.y + event.clientY - drag.pointer.y };
}
function endDrag(event?: Event): void {
  if (event && 'pointerId' in event && drag && event.pointerId !== drag.id) return;
  if (drag) {
    try { if (drag.handle.hasPointerCapture?.(drag.id)) drag.handle.releasePointerCapture(drag.id); } catch { /* The handle may have been removed. */ }
    desired.value = { ...position.value }; emit('move', desired.value);
  }
  drag = null;
  window.removeEventListener('pointermove', moveDrag); window.removeEventListener('pointerup', endDrag); window.removeEventListener('pointercancel', endDrag); window.removeEventListener('blur', endDrag);
}
onMounted(() => { resize(); observer = new ResizeObserver(resize); if (root.value) observer.observe(root.value); window.addEventListener('resize', resize); });
onBeforeUnmount(() => { endDrag(); observer?.disconnect(); window.removeEventListener('resize', resize); });
const onlySelected = ref(false);
const rows = computed(() => compareItems(props.own, props.found, props.selected));
const hasSelected = computed(() => rows.value.some(row => row.selected));
const visibleRows = computed(() => onlySelected.value && hasSelected.value ? rows.value.filter(row => row.selected) : rows.value);
const formatter = computed(() => new Intl.NumberFormat(props.language, { maximumFractionDigits: 6 }));
function value(values: number[] | null, delta = false): string {
  if (!values) return '—';
  if (!values.length) return props.t(delta ? 'price.compare.equal' : 'price.compare.present');
  return values.map(number => (delta && number > 0 ? '+' : '') + formatter.value.format(number)).join(' / ');
}
function label(row: ComparisonRow): string {
  const key = row.id.replace('property.', '');
  return ['lvl', 'str', 'dex', 'int', 'damage'].includes(key) ? props.t('price.compare.' + key) : row.label;
}
</script>

<template>
  <section ref="root" class="card floating item-comparison" :style="style" role="dialog" aria-labelledby="item-comparison-title" @keydown.esc.stop="$emit('close')">
    <header class="comparison-header" @pointerdown="startDrag">
      <span class="comparison-drag-handle" aria-hidden="true">⠿</span>
      <strong id="item-comparison-title">{{ t('price.compare.title') }}</strong>
      <button class="close" :aria-label="t('price.compare.close')" @pointerdown.stop @click="$emit('close')">×</button>
    </header>
    <div class="comparison-titles">
      <div><p class="status">{{ t('price.compare.own') }}</p><p class="comparison-title" :class="'rarity-' + own.rarity"><span v-for="(line, index) in own.title" :key="index">{{ line }}</span></p></div>
      <div><p class="status">{{ t('price.compare.found') }}<template v-if="seller"> · {{ seller }}</template></p><p class="comparison-title" :class="'rarity-' + found.rarity"><span v-for="(line, index) in found.title" :key="index">{{ line }}</span></p></div>
    </div>
    <div class="comparison-controls"><button :disabled="!hasSelected" :aria-pressed="onlySelected" @click="onlySelected = !onlySelected">{{ t('price.compare.selectedOnly') }}</button></div>
    <div class="comparison-body">
      <table v-if="visibleRows.length" class="comparison-table">
        <thead><tr><th scope="col">{{ t('price.compare.property') }}</th><th scope="col">{{ t('price.compare.own') }}</th><th scope="col">{{ t('price.compare.found') }}</th><th scope="col">{{ t('price.compare.delta') }}</th></tr></thead>
        <tbody><tr v-for="row in visibleRows" :key="row.id" :data-metric="row.id" :class="{ 'comparison-selected': row.selected }">
          <th scope="row">{{ label(row) }}<span v-if="row.selected" class="comparison-selected-label">{{ t('price.compare.selected') }}</span></th>
          <td>{{ value(row.own) }}</td><td>{{ value(row.found) }}</td>
          <td :class="'comparison-' + row.tone" :title="row.status === 'ok' ? undefined : t('price.compare.' + row.status)">{{ value(row.delta, true) }}<span v-if="row.status === 'ambiguous'" class="comparison-unknown">{{ t('price.compare.ambiguous') }}</span></td>
        </tr></tbody>
      </table>
      <p v-else class="status">{{ t('price.compare.empty') }}</p>
    </div>
    <footer><p class="status">{{ t('price.compare.hint') }}</p><p class="status">{{ t('price.compare.missing') }}</p></footer>
  </section>
</template>
