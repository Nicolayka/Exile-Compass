<script setup lang="ts">
import { highlightRequirements } from '../core/features/price-check/requirements';
import { computed, onBeforeUnmount, reactive, ref } from 'vue';
import type { PriceCheckView } from '../shared/ipc';
import GemSockets from './GemSockets.vue';
import ItemFrameOrnament from './ItemFrameOrnament.vue';
import type { ItemTextSegment } from '../core/features/price-check/item-text';
import type { ItemStatRow, SelectedStat } from '../core/features/market-api/stat-catalog';
const props = defineProps<{ view: PriceCheckView; t: (key: string, vars?: Record<string, string | number>) => string }>();
const emit = defineEmits<{ searching: [busy: boolean] }>();
const api = window.marketRitual;
const busy = ref(false), error = ref('');
const editingCombined = ref<number | null>(null);
const choices = reactive<Record<number, { enabled: boolean; id: string; min: string; max: string; expanded: boolean }>>({});
for (const row of props.view.modifiers ?? []) {
  const selected = props.view.selectedStats?.find(filter => filter.row === row.key);
  choices[row.key] = { enabled: !!selected, id: selected?.id ?? row.preferredId ?? (row.candidates.length === 1 ? row.candidates[0]!.id : ''), min: selected?.min?.toString() ?? '', max: selected?.max?.toString() ?? '', expanded: false };
}
const rows = computed(() => props.view.modifiers ?? []);
const displaySegments = (row: ItemStatRow) => row.candidates.some(candidate => /^property\.(lvl|str|dex|int)$/.test(candidate.id))
  ? highlightRequirements(row.segments ?? [{ text: row.text, tone: 'normal' as const }], props.view.characterStats) : row.segments;
const selectedCandidate = (key: number) => rows.value.find(row => row.key === key)?.candidates.find(candidate => candidate.id === choices[key]?.id);
function rangeCandidate(key: number) {
  const selected = selectedCandidate(key); if (selected) return selected;
  const candidates = rows.value.find(row => row.key === key)?.candidates ?? [];
  return candidates.length && candidates.every(candidate => candidate.values.length === 1 && candidate.values[0] === candidates[0]!.values[0]) ? candidates[0] : undefined;
}
const displayProperties = computed(() => (props.view.sourceItem?.properties ?? []).filter((_property, index) => !rows.value.some(row => row.propertyIndex === index)));
const presentationLines = computed(() => {
  const lines: Array<{ key: string; text: string; separator?: boolean; row?: ItemStatRow; segments?: ItemTextSegment[]; sourceKind?: string; parts?: ItemStatRow[]; group?: string; showGroupLabel?: boolean; showTier?: boolean; }> = [];
  const used = new Set<number>();
  for (const row of rows.value.filter(row => row.computed)) { used.add(row.key); lines.push({ key: "computed-" + row.key, text: row.text, row }); }
  if (props.view.sourceItem?.lines) {
    for (const line of props.view.sourceItem.lines) {
      const matching = rows.value.filter(row => !row.computed && row.lineIndex === line.lineIndex);
      if (matching.length > 1) { for (const row of matching) used.add(row.key); lines.push({ key: 'source-' + line.lineIndex, text: line.text, segments: line.segments, parts: matching }); }
      else if (matching.length) for (const row of matching) { used.add(row.key); lines.push({ key: 'source-' + line.lineIndex + '-' + row.key, text: line.text, row: { ...row, text: line.text, segments: line.segments ?? row.segments } }); }
      else lines.push({ key: 'source-' + line.lineIndex, text: line.text, separator: line.separator, segments: line.segments, sourceKind: line.sourceKind });
    }
  } else {
    for (const [index, property] of displayProperties.value.entries()) lines.push({ key: 'property-' + index, text: `${property.label}: ${property.value}` });
  }
  for (const row of rows.value) if (!used.has(row.key)) lines.push({ key: 'stat-' + row.key, text: row.text, row });
  const grouped: typeof lines = []; let previous = ''; let previousAffix = '';
  for (const [index, line] of lines.entries()) {
    const groupOf = (entry: typeof line) => entry.row?.affix?.kind ?? entry.row?.sourceKind ?? entry.sourceKind ?? (props.view.sourceItem?.rarity === 'unique' && entry.row && entry.row.propertyIndex === undefined && !entry.row.computed ? 'unique' : undefined) ?? (entry.row?.computed ? 'computed' : 'properties');
    const group = line.separator ? groupOf(lines.slice(index + 1).find(next => !next.separator) ?? line) : groupOf(line);
    const key = group;
    if (line.separator && previous === group && ['prefix','suffix','implicit','unique'].includes(group)) continue;
    if (!line.separator && previous && key !== previous && !grouped.at(-1)?.separator) grouped.push({ key: 'group-' + line.key, text: '', separator: true, group });
    grouped.push({ ...line, group, showGroupLabel: !line.separator && previous !== key, showTier: !!line.row?.affix && previousAffix !== line.row.affix.header });
    if (!line.separator) { previous = key; previousAffix = line.row?.affix?.header ?? ''; }
  }
  return grouped;
});
function combinedPieces(line: { text: string; segments?: ItemTextSegment[]; parts?: ItemStatRow[] }) {
  const pieces: Array<{ text: string; row?: ItemStatRow; segments: ItemTextSegment[] }> = []; let offset = 0;
  const source = line.segments ?? [{ text: line.text, tone: 'normal' as const }];
  const slice = (start: number, end: number): ItemTextSegment[] => {
    let at = 0; const result: ItemTextSegment[] = [];
    for (const segment of source) { const from = Math.max(start - at, 0), to = Math.min(end - at, segment.text.length); if (to > from) result.push({ text: segment.text.slice(from, to), tone: segment.tone }); at += segment.text.length; }
    return result;
  };
  for (const row of line.parts ?? []) {
    const index = line.text.indexOf(row.text, offset); if (index < 0) continue;
    if (index > offset) pieces.push({ text: line.text.slice(offset, index), segments: slice(offset, index) });
    pieces.push({ text: row.text, row, segments: slice(index, index + row.text.length) }); offset = index + row.text.length;
  }
  if (offset < line.text.length) pieces.push({ text: line.text.slice(offset), segments: slice(offset, line.text.length) });
  return pieces;
}
function combinedEditor(parts: ItemStatRow[]): ItemStatRow[] {
  const active = parts.find(part => part.key === editingCombined.value && choices[part.key]?.enabled) ?? parts.find(part => choices[part.key]?.enabled);
  return active ? [active] : [];
}
function isLevel(key: number): boolean { const candidate = rangeCandidate(key); return candidate?.type === 'skill' || !!candidate && /^property\.(ilvl|gem_level|lvl|area_level|map_tier)$/.test(candidate.id); }
function numericStep(key: number): number {
  if (isLevel(key) || selectedCandidate(key)?.type === 'gem-sockets') return 1;
  const value = rangeCandidate(key)?.values[0];
  const decimals = value?.toString().split('.')[1]?.length ?? 0;
  return decimals ? 10 ** -Math.min(3, decimals) : 1;
}
function setBound(key: number, bound: 'min' | 'max', event: Event): void { choices[key]![bound] = (event.target as HTMLInputElement).value; }
function initializeRange(key: number): void {
  const choice = choices[key]!; const candidate = rangeCandidate(key);
  if (choice.enabled && candidate?.values.length === 1 && choice.min === '' && choice.max === '') { choice.min = String(candidate.values[0]); if (candidate.type === 'gem-sockets') choice.max = choice.min; }
}
function toggle(key: number): void {
  if (busy.value) return;
  const row = rows.value.find(row => row.key === key); if (!row?.candidates.length) return;
  const choice = choices[key]!; choice.enabled = !choice.enabled;
  if (choice.enabled) editingCombined.value = key;
  if (choice.enabled) { choice.expanded = !choice.id; initializeRange(key); }
  error.value = '';
}
function choose(key: number, id: string): void {
  const choice = choices[key]!; choice.id = id; choice.expanded = false;
  if (selectedCandidate(key)?.values.length !== 1) { choice.min = ''; choice.max = ''; }
  initializeRange(key); error.value = '';
}
const itemTitle = computed(() => props.view.sourceItem?.title ?? [props.view.item?.name, props.view.item?.baseType].filter(Boolean));
async function inputFocus(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  await api.setPriceInputFocus(true); if (input.isConnected) input.focus();
}
onBeforeUnmount(() => { emit('searching', false); void api.setPriceInputFocus(false); });
async function search(baseOnly = false): Promise<void> {
  if (busy.value || !props.view.checkId) return;
  error.value = '';
  const filters: SelectedStat[] = [];
  if (!baseOnly) for (const row of rows.value) {
    const choice = choices[row.key]!; if (!choice.enabled) continue;
    if (!selectedCandidate(row.key)) { error.value = props.t('price.filters.choose'); return; }
    const filter: SelectedStat = { row: row.key, id: choice.id };
    for (const bound of ['min', 'max'] as const) if (choice[bound].trim() !== '') {
      const value = Number(choice[bound].replace(',', '.'));
      if (!Number.isFinite(value)) { error.value = props.t('price.filters.invalid'); return; }
      if (isLevel(row.key) && (!Number.isInteger(value) || value < 1)) { error.value = props.t('price.filters.levelInvalid'); return; }
      if (selectedCandidate(row.key)?.type === 'gem-sockets' && (!Number.isInteger(value) || value < 0 || value > 5)) { error.value = props.t('price.socketInvalid'); return; }
      filter[bound] = value;
    }
    if (filter.min !== undefined && filter.max !== undefined && filter.min > filter.max) { error.value = props.t('price.filters.invalid'); return; }
    if ((selectedCandidate(row.key)?.id ?? '').startsWith('property.') && selectedCandidate(row.key)?.values.length === 1 && filter.min === undefined && filter.max === undefined) { error.value = props.t('price.filters.levelInvalid'); return; }
    filters.push(filter);
  }
  if (filters.filter(filter => !filter.id.startsWith('property.')).length > 10 || (!baseOnly && !filters.length)) { error.value = props.t('price.filters.limit'); return; }
  busy.value = true; emit('searching', true);
  try { await api.setPriceInputFocus(false); const result = await api.refinePrice(props.view.checkId, filters); if (!result.ok) error.value = props.t('price.filters.' + (result.code === 'invalid' ? 'invalidSelection' : result.code)); }
  catch { error.value = props.t('price.filters.error'); }
  finally { busy.value = false; emit('searching', false); }
}
</script>
<template>
  <section class="price-filters price-item-details" :class="'rarity-' + (view.sourceItem?.rarity ?? 'normal')">
    <header v-if="itemTitle.length" class="price-item-header" :class="{ 'single-title': itemTitle.length === 1 }">
      <ItemFrameOrnament :variant="view.sourceItem?.rarity" /><div><p v-for="(line, index) in itemTitle" :key="index">{{ line }}</p></div><ItemFrameOrnament :variant="view.sourceItem?.rarity" class="item-frame-ornament-right" />
      <GemSockets v-if="view.sourceItem?.rarity === 'gem' && view.sourceItem.sockets !== undefined" :count="view.sourceItem.sockets" :label="t('price.supportSockets')" />
    </header>
    <p v-if="view.sourceItem" class="price-item-class">{{ view.sourceItem.itemClass }}</p>
    <template v-for="line in presentationLines" :key="line.key">
      <div v-if="line.separator" :class="'group-' + line.group" class="price-item-separator" aria-hidden="true"></div>
      <div v-else-if="line.parts" class="price-filter-combined" :class="{ active: line.parts.some(part => choices[part.key]?.enabled) }">
        <p class="price-combined-text"><template v-for="(piece, index) in combinedPieces(line)" :key="index"><span v-if="piece.row" :data-stat-row="piece.row.key" class="price-combined-part" :class="{ active: choices[piece.row.key]!.enabled }" @pointerenter="choices[piece.row.key]!.enabled && (editingCombined = piece.row.key)" @focusin="editingCombined = piece.row.key"><button class="price-property-toggle" :aria-pressed="choices[piece.row.key]!.enabled" :disabled="busy || !piece.row.candidates.length" @click="toggle(piece.row.key)"><span v-for="(segment, partIndex) in piece.segments" :key="partIndex" :class="'source-text-' + segment.tone">{{ segment.text }}</span></button></span><template v-else><span v-for="(segment, partIndex) in piece.segments" :key="partIndex" :class="'source-text-' + segment.tone">{{ segment.text }}</span></template></template></p>
        <template v-for="part in combinedEditor(line.parts)" :key="part.key"><div v-if="choices[part.key]!.enabled" class="price-combined-range" :title="part.text"><div class="price-filter-range"><label>{{ t('price.filters.from') }}<input :value="choices[part.key]!.min" type="number" :step="numericStep(part.key)" @input="setBound(part.key, 'min', $event)" :aria-label="t('price.filters.from') + ': ' + part.text" @pointerdown="inputFocus" @blur="api.setPriceInputFocus(false)" :disabled="busy" /></label><label>{{ t('price.filters.to') }}<input :value="choices[part.key]!.max" type="number" :step="numericStep(part.key)" @input="setBound(part.key, 'max', $event)" :aria-label="t('price.filters.to') + ': ' + part.text" @pointerdown="inputFocus" @blur="api.setPriceInputFocus(false)" :disabled="busy" /></label></div></div></template>
      </div>
      <p v-else-if="!line.row" class="price-item-info" :class="{ implicit: line.sourceKind === 'implicit' }"><span v-if="line.sourceKind === 'implicit' && line.showGroupLabel" class="price-affix-badge implicit-badge" :title="t('price.filters.kind.implicit')">{{ t('price.affix.implicitShort') }}</span><template v-if="line.segments?.length"><span v-for="(segment, index) in line.segments" :key="index" :class="'source-text-' + segment.tone">{{ segment.text }}</span></template><template v-else>{{ line.text }}</template></p>
      <template v-else v-for="row in [line.row]" :key="row.key">
    <div class="price-filter-row" :class="{ active: choices[row.key]!.enabled, unavailable: !row.candidates.length, implicit: row.sourceKind === 'implicit', 'item-property': selectedCandidate(row.key)?.id.startsWith('property.'), 'affix-prefix': row.affix?.kind === 'prefix', 'affix-suffix': row.affix?.kind === 'suffix', 'computed-property': row.computed }" :data-stat-row="row.key">
      <div class="price-filter-line">
        <button class="price-property-toggle" :title="!row.candidates.length ? t(row.computed ? 'price.dps.unavailable' : 'price.filters.unknown') : selectedCandidate(row.key)?.values.length !== 1 ? t(selectedCandidate(row.key)?.type === 'base-skill' ? 'price.filters.baseSkill' : 'price.filters.presence') : undefined" :aria-pressed="choices[row.key]!.enabled" :disabled="busy || !row.candidates.length" @click="toggle(row.key)"><span v-if="row.affix && line.showGroupLabel" class="price-affix-badge" :title="t('price.affix.' + row.affix.kind) + ': ' + row.affix.affix + (row.affix.tier === null ? '' : ' · T' + row.affix.tier)">{{ t('price.affix.' + row.affix.kind) }}</span><span v-else-if="row.sourceKind === 'implicit' && line.showGroupLabel" class="price-affix-badge implicit-badge" :title="t('price.filters.kind.implicit')">{{ t('price.affix.implicitShort') }}</span><span v-else-if="line.group === 'unique' && line.showGroupLabel" class="price-affix-badge">{{ t('price.affix.unique') }}</span><span class="price-property-text"><template v-if="row.segments?.length"><span v-for="(segment, index) in displaySegments(row)" :key="index" :class="'source-text-' + segment.tone">{{ segment.text }}</span></template><template v-else>{{ row.text }}</template></span><span v-if="line.showTier && row.affix?.tier !== null && row.affix?.tier !== undefined" class="price-affix-tier" :title="row.affix.affix">T{{ row.affix.tier }}</span></button>
        <div v-if="choices[row.key]!.enabled && rangeCandidate(row.key)?.values.length === 1" class="price-filter-range" @click.stop>
          <label>{{ t('price.filters.from') }}<input :value="choices[row.key]!.min" type="number" :step="numericStep(row.key)" :min="isLevel(row.key) ? 1 : undefined" @input="setBound(row.key, 'min', $event)" :aria-label="t('price.filters.from') + ': ' + row.text" :disabled="busy" @pointerdown="inputFocus" @blur="api.setPriceInputFocus(false)" @keydown.esc="($event.target as HTMLInputElement).blur()" /></label>
          <label>{{ t('price.filters.to') }}<input :value="choices[row.key]!.max" type="number" :step="numericStep(row.key)" :min="isLevel(row.key) ? 1 : undefined" @input="setBound(row.key, 'max', $event)" :aria-label="t('price.filters.to') + ': ' + row.text" :disabled="busy" @pointerdown="inputFocus" @blur="api.setPriceInputFocus(false)" @keydown.esc="($event.target as HTMLInputElement).blur()" /></label>
        </div>
      </div>
      <template v-if="choices[row.key]!.enabled">
        <button v-if="row.candidates.length > 1 && !row.preferredId" class="price-variant-toggle" :aria-expanded="choices[row.key]!.expanded" :disabled="busy" @click="choices[row.key]!.expanded = !choices[row.key]!.expanded">{{ selectedCandidate(row.key) ? t('price.filters.kind.' + selectedCandidate(row.key)!.type) : t('price.filters.choose') }}</button>
        <div v-if="row.candidates.length > 1 && !row.preferredId && choices[row.key]!.expanded" class="price-variant-options" role="group" :aria-label="t('price.filters.choose')">
          <button v-for="candidate in row.candidates" :key="candidate.id" :data-stat-id="candidate.id" :aria-pressed="choices[row.key]!.id === candidate.id" :title="candidate.id" :disabled="busy" @click="choose(row.key, candidate.id)">{{ t('price.filters.kind.' + candidate.type) }} · {{ candidate.text }}</button>
        </div>
        <p v-if="selectedCandidate(row.key) && selectedCandidate(row.key)?.values.length !== 1" class="status price-property-note">{{ t(selectedCandidate(row.key)?.type === 'base-skill' ? 'price.filters.baseSkill' : 'price.filters.presence') }}</p>
      </template>
    </div>
      </template>
    </template>
    <p class="status price-filter-help">{{ t('price.filters.clickHint') }}</p>
    <p v-if="!rows.length" class="status">{{ t('price.filters.empty') }}</p>
    <p v-if="error" class="status warn price-filter-error" role="alert">{{ error }}</p>
    <div class="buttons price-filter-actions"><button :disabled="busy" @click="search(false)">{{ t(busy ? 'price.filters.searching' : 'price.filters.search') }}</button><button :disabled="busy" @click="search(true)">{{ t('price.filters.base') }}</button></div>
  </section>
</template>
