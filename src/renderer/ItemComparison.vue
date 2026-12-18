<script setup lang="ts">
import PanelPin from './PanelPin.vue';
import MechanicHelp from './MechanicHelp.vue';
import { computed, ref,watch, onMounted, onBeforeUnmount } from 'vue';
import {livePins} from './layout-state';
import ItemTooltip from './ItemTooltip.vue';
import type {ItemTooltip as TooltipModel} from '../core/features/price-check/tooltip';
import { clampPanelPosition } from '../core/platform/window/panels';
import type { Point,PanelPlacement } from '../shared/types';
import { compareItems, comparisonKey, type ComparisonEntry, type ComparisonItem, type ComparisonRow } from '../core/features/price-check/comparison';
import type { SelectedStat } from '../core/features/market-api/stat-catalog';
defineOptions({inheritAttrs:false});
const props = defineProps<{
  own: ComparisonItem; found?: ComparisonItem; selected: SelectedStat[]; language: 'ru' | 'en'; seller?: string | null;
  baseLabel?: string; baseId?: string; primaryId?: string; additional?: ComparisonEntry[];
  localOnly?: boolean;
  writableIds?: string[]; sentIds?: string[]; writeDisabled?: boolean;
  t: (key: string, vars?: Record<string, string | number>) => string;
  position?: PanelPlacement; layoutName?:string;
}>();
const emit = defineEmits<{ close: []; move: [position: Point]; resize: [placement: PanelPlacement]; remove: [id: string]; write: [id: string] }>();
const root = ref<HTMLElement | null>(null);
const viewport = ref({ width: window.innerWidth, height: window.innerHeight });
const size = ref({ width: 0, height: 0 });
const desired = ref<Point | null>(null);
function fitSize(saved = props.position?.size) {
  const usable = saved && saved.width >= 640 && saved.height >= 360 ? saved : {width:1000,height:600};
  return {width:Math.min(usable.width,Math.max(1,viewport.value.width-24)),height:Math.min(usable.height,Math.max(1,viewport.value.height-24))};
}
const dimensions=ref(fitSize());
watch(()=>props.position,()=>{desired.value=null;dimensions.value=fitSize();});
let sizing: {x:number;y:number;width:number;height:number;id:number;handle:HTMLElement}|null=null;
function startResize(event:PointerEvent){
  if(event.button!==0||livePins[props.layoutName??'comparison'])return;
  const handle=event.currentTarget as HTMLElement;
  sizing={x:event.clientX,y:event.clientY,...dimensions.value,id:event.pointerId,handle};
  try{handle.setPointerCapture?.(event.pointerId);}catch{}
  window.addEventListener('pointermove',resizeMove);window.addEventListener('pointerup',resizeEnd);window.addEventListener('pointercancel',resizeEnd);window.addEventListener('blur',resizeEnd);
  event.preventDefault();event.stopPropagation();
}
function resizeMove(event:PointerEvent){
  if(!sizing||event.pointerId!==sizing.id)return;
  dimensions.value={width:Math.min(Math.max(640,sizing.width+event.clientX-sizing.x),Math.max(1,viewport.value.width-position.value.x-12)),height:Math.min(Math.max(360,sizing.height+event.clientY-sizing.y),Math.max(1,viewport.value.height-position.value.y-12))};
}
function resizeEnd(event?:Event){
  if(event&&'pointerId'in event&&sizing&&event.pointerId!==sizing.id)return;
  if(sizing){try{sizing.handle.releasePointerCapture?.(sizing.id);}catch{} emit('resize',{...position.value,size:{...dimensions.value}});}
  sizing=null;
  window.removeEventListener('pointermove',resizeMove);window.removeEventListener('pointerup',resizeEnd);window.removeEventListener('pointercancel',resizeEnd);window.removeEventListener('blur',resizeEnd);
}
const position = computed(() => clampPanelPosition(desired.value ?? props.position ?? { x: (viewport.value.width - size.value.width) / 2, y: (viewport.value.height - size.value.height) / 2 }, size.value, { x: 0, y: 0, ...viewport.value }));
const style = computed(() => ({ left: position.value.x + 'px', top: position.value.y + 'px', transform: 'none', width:dimensions.value.width+'px',height:dimensions.value.height+'px' }));
let observer: ResizeObserver | null = null;
let drag: { pointer: Point; origin: Point; id: number; handle: HTMLElement } | null = null;
function resize(): void {
  viewport.value = { width: window.innerWidth, height: window.innerHeight };
  dimensions.value=fitSize(dimensions.value);
  if (root.value) { const rect = root.value.getBoundingClientRect(); size.value = { width: rect.width, height: rect.height }; }
}
function startDrag(event: PointerEvent): void {
  if (livePins[props.layoutName??'comparison'] || event.button !== 0 || !root.value || drag) return;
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
onBeforeUnmount(() => { endDrag(); resizeEnd(); observer?.disconnect(); window.removeEventListener('resize', resize); });
const onlySelected = ref(false);
const baseTitle = computed(() => props.baseLabel ?? props.t('price.compare.own'));
const foundTitle = computed(() => props.seller || props.t('price.compare.found'));
const titleCards = computed(() => [
  { item: props.own, label: baseTitle.value, id: props.baseId },
  ...(props.found ? [{ item: props.found, label: foundTitle.value, id: props.primaryId }] : []),
  ...(props.additional ?? []).map(entry => ({ item: entry.item, label: entry.seller || props.t('price.compare.found'), id: entry.id })),
]);
const labelWidth = computed(() => Math.min(280, Math.max(180, (dimensions.value.width - 20) * .3)));
const tableStyle = computed(() => ({ '--comparison-label-width': labelWidth.value + 'px', minWidth: labelWidth.value + titleCards.value.length * 180 + 'px' }));
const preview = ref<{item:ComparisonItem; x:number; y:number; key:string} | null>(null);
let previewTimer:ReturnType<typeof setTimeout> | undefined;
const previewId = 'comparison-preview-' + (props.layoutName ?? 'comparison');
function hidePreview() { clearTimeout(previewTimer); preview.value = null; }
function keepPreview() { clearTimeout(previewTimer); void window.marketRitual?.setInteractive?.(true); }
function leavePreview() { clearTimeout(previewTimer); previewTimer = setTimeout(hidePreview, 140); }
function showPreview(card:typeof titleCards.value[number], index:number, event:Event) {
  keepPreview();
  const rect=(event.currentTarget as HTMLElement).getBoundingClientRect();
  preview.value={item:card.item,key:card.id??String(index),x:rect.right,y:rect.top};
}
const previewTooltip = computed<TooltipModel | null>(() => {
  const item=preview.value?.item;if(!item)return null;
  if(item.tooltip?.lines.length)return item.tooltip;
  // Older in-memory snapshots still provide a useful preview without another fetch.
  return {frameType:item.rarity.charAt(0).toUpperCase()+item.rarity.slice(1),width:null,height:null,lines:[
    ...item.title.map((text,index)=>({text,kind:index===item.title.length-1?'type' as const:'name' as const})),
    ...item.metrics.map(metric=>({text:metric.text??metric.label+': '+value(metric.values),kind:'mod' as const,affix:metric.affix})),
  ]};
});
watch(titleCards, hidePreview);
onBeforeUnmount(hidePreview);
const listingColumns = computed(() => titleCards.value.slice(1).map(card =>
  new Map(compareItems(props.own, card.item, props.selected).map(row => [comparisonKey(row.id), row] as const))));
const rows = computed(() => {
  const grouped = new Map<string, ComparisonRow>();
  const add = (row: ComparisonRow) => {
    const key = comparisonKey(row.id);
    const previous = grouped.get(key);
    if (!previous) grouped.set(key, row);
    else if (!previous.own && row.own) grouped.set(key, { ...previous, own: row.own, ownAffix: row.ownAffix, ownTier: row.ownTier });
  };
  for (const column of listingColumns.value) column.forEach(add);
  if (!listingColumns.value.length) compareItems(props.own, props.own, props.selected).forEach(add);
  return [...grouped].map(([key, row]) => ({ ...row, listings: listingColumns.value.map(column => column.get(key)) }));
});
const hasSelected = computed(() => rows.value.some(row => row.selected));
const visibleRows = computed(() => onlySelected.value && hasSelected.value ? rows.value.filter(row => row.selected) : rows.value);
const groups = computed(() => (['base', 'implicit', 'prefix', 'suffix'] as const).map(kind => ({
  kind,
  rows: visibleRows.value.filter(row => (row.ownAffix ?? row.foundAffix ?? 'base') === kind),
})).filter(group => group.rows.length));
const formatter = computed(() => new Intl.NumberFormat(props.language, { maximumFractionDigits: 6 }));
function value(values: number[] | null, delta = false, range = false): string {
  if (!values) return '—';
  if (!values.length) return props.t(delta ? 'price.compare.equal' : 'price.compare.present');
  const separator = !delta && range && values.length === 2 ? ' - ' : ' · ';
  return values.map(number => (delta && number > 0 ? '+' : '') + formatter.value.format(number)).join(separator);
}
function label(row: ComparisonRow): string {
  const key = row.id.replace('property.', '');
  return ['lvl', 'str', 'dex', 'int', 'damage'].includes(key) ? props.t('price.compare.' + key) : row.label;
}
function rarityLabel(rarity: string): string {
  const known = ['normal', 'magic', 'rare', 'unique', 'gem', 'currency'].includes(rarity);
  return props.t('price.compare.rarity.' + (known ? rarity : 'unknown'));
}
</script>

<template>
  <section ref="root" v-bind="$attrs" class="card floating ornate-panel item-comparison" :style="style" role="dialog" aria-labelledby="item-comparison-title" @keydown.esc.stop="$emit('close')">
    <header class="comparison-header" @pointerdown="startDrag">
      <span class="comparison-drag-handle" aria-hidden="true">⠿</span>
      <strong id="item-comparison-title">{{ t('price.compare.title') }}</strong>
      <PanelPin :pinned="!!livePins[layoutName??'comparison']" :label="t(livePins[layoutName??'comparison']?'areaGuide.unpin':'areaGuide.pin')" @toggle="livePins[layoutName??'comparison']=!livePins[layoutName??'comparison']" />
    <button class="close" :aria-label="t('price.compare.close')" @pointerdown.stop @click="$emit('close')">×</button>
    </header>
    <div class="comparison-controls"><slot name="actions" /><button :disabled="!hasSelected" :aria-pressed="onlySelected" @click="onlySelected = !onlySelected">{{ t('price.compare.selectedOnly') }}</button></div>
    <div class="comparison-body" @scroll="hidePreview">
      <table class="comparison-table" :style="tableStyle">
        <colgroup><col class="comparison-property-column" /><col v-for="(card,index) in titleCards" :key="card.id ?? index" /></colgroup>
        <thead><tr><th scope="col" class="comparison-property-heading">{{ t('price.compare.property') }}</th>
          <th v-for="(card, index) in titleCards" :key="card.id ?? index" scope="col" class="comparison-column-header" :class="['rarity-' + card.item.rarity, {'comparison-base-column':index===0}]">
            <div class="comparison-card-meta status"><span class="muted" :title="card.label">{{card.label}}</span><template v-if="card.id"><button v-if="!localOnly" class="comparison-write" :disabled="writeDisabled || !writableIds?.includes(card.id) || sentIds?.includes(card.id)" @click="$emit('write',card.id)">{{t(sentIds?.includes(card.id)?'price.whisperSentButton':'price.whisper')}}</button><button class="comparison-remove" :aria-label="t('price.compare.remove')" @click="hidePreview();$emit('remove',card.id)">×</button></template></div>
            <button type="button" class="comparison-item-trigger comparison-item-name" :aria-label="t('price.compare.preview',{item:card.item.title.join(' — ')})" :aria-describedby="preview?.key === (card.id ?? String(index)) ? previewId : undefined" @mouseenter="showPreview(card,index,$event)" @mouseleave="leavePreview" @focus="showPreview(card,index,$event)" @blur="leavePreview" @keydown.esc.stop="hidePreview">
              <span class="comparison-title">{{card.item.title[0]}}</span><span v-if="card.item.title.length > 1" class="comparison-base-type">{{card.item.title.slice(1).join(' · ')}}</span>
            </button>
          </th>
        </tr></thead>
        <tbody v-if="!onlySelected || !hasSelected">
          <tr data-metric="property.rarity">
            <th scope="row">{{ t('price.compare.rarity.label') }}</th>
            <td v-for="(card, index) in titleCards" :key="card.id ?? index" :class="['comparison-rarity rarity-' + card.item.rarity, {'comparison-base-column':index===0}]">{{ rarityLabel(card.item.rarity) }}</td>
          </tr>
        </tbody>
        <tbody v-for="group in groups" :key="group.kind" :class="'comparison-group-' + group.kind">
          <tr v-if="group.kind !== 'base'" class="comparison-group-heading">
            <th scope="rowgroup" :colspan="titleCards.length + 1">{{ t('price.compare.group.' + group.kind) }}</th>
          </tr>
          <tr v-for="row in group.rows" :key="row.id" :data-metric="row.id" :class="{ 'comparison-selected': row.selected }">
            <th scope="row">
              <div class="comparison-property"><span>{{ label(row) }}<span v-if="row.selected" class="comparison-selected-label">{{ t('price.compare.selected') }}</span></span></div>
            </th>
            <td class="comparison-base-column" :class="row.ownAffix && 'comparison-affix-' + row.ownAffix">
              <span class="comparison-value">{{ value(row.own, false, row.range) }}</span><small v-if="row.ownTier !== undefined" class="comparison-tier" :title="baseTitle">T{{row.ownTier}}</small>
            </td>
            <td v-for="(listing, index) in row.listings" :key="titleCards[index + 1]?.id ?? index"
              :class="listing?.foundAffix && 'comparison-affix-' + listing.foundAffix">
              <span class="comparison-value">{{ value(listing?.found ?? null, false, row.range) }}</span>
              <small v-if="listing?.foundTier !== undefined" class="comparison-tier" :title="titleCards[index+1]?.label">T{{ listing.foundTier }}</small>
              <small v-if="listing?.delta" class="comparison-delta" :class="'comparison-' + listing.tone">{{ value(listing.delta, true) }}</small>
              <span v-else-if="listing?.status === 'ambiguous'" class="comparison-unknown">{{ t('price.compare.ambiguous') }}</span>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-if="!visibleRows.length" class="status">{{ t('price.compare.empty') }}</p>
    </div>
    <div v-if="$slots.message" class="comparison-message"><slot name="message" /></div>
    <footer><p class="status">{{ t('price.compare.hint') }} <MechanicHelp topic="compare" :t="t"/></p><p class="status">{{ t('price.compare.missing') }}</p></footer>
  <span v-if="!livePins[layoutName??'comparison']" class="comparison-resize-grip" aria-hidden="true" @pointerdown="startResize"></span>
    <Teleport v-if="preview && previewTooltip" :to="root?.closest('.stage') ?? 'body'">
      <ItemTooltip :id="previewId" :tooltip="previewTooltip" :x="preview.x" :y="preview.y" :viewport="viewport" :language="language" @mouseenter="keepPreview" @mouseleave="hidePreview" @focusin="keepPreview" @focusout="leavePreview" @keydown.esc.stop="hidePreview" />
    </Teleport>
  </section>
</template>
