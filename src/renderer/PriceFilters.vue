<script setup lang="ts">
import MechanicHelp from './MechanicHelp.vue';
import { corruptedProperty } from '../core/features/price-check/item-properties';
import { highlightRequirements } from '../core/features/price-check/requirements';
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import type { PriceCheckView } from '../shared/ipc';
import GemSockets from './GemSockets.vue';
import ItemFrameOrnament from './ItemFrameOrnament.vue';
import InfoTip from './InfoTip.vue';
import SearchToolsManager from './SearchToolsManager.vue';
import { statKindLabel } from './stat-kind-label';
import { applySearchTemplate, type SearchTemplate } from '../core/features/price-check/search-tools';
import { bundledLeagues, leagueLabel } from '../core/features/market-api/leagues';
import type { Lang } from '../shared/types';
import type { ItemTextSegment } from '../core/features/price-check/item-text';
import type { ItemStatRow, SelectedStat } from '../core/features/market-api/stat-catalog';
const props = defineProps<{ view: PriceCheckView; language?: Lang; t: (key: string, vars?: Record<string, string | number>) => string }>();
const emit = defineEmits<{ searching: [busy: boolean]; favorites: []; toolsChanged: [] }>();
const api = window.marketRitual;
const busy = ref(false), error = ref('');
const toolsOpen = ref(false), templateDialog = ref(false), templateName = ref(''), templateSaving = ref(false), templateNotice = ref('');
const toolsManager = ref<InstanceType<typeof SearchToolsManager> | null>(null);
const toolsMode = ref<'templates' | 'excluded'>('templates');
function showTools(mode: 'templates' | 'excluded') { toolsOpen.value = toolsMode.value === mode ? !toolsOpen.value : true; toolsMode.value = mode; }
const l = (ru: string, en: string) => props.language === 'en' ? en : ru;
async function saveTemplate() {
  const filters = collectFilters();
  if (!filters || !props.view.checkId || props.view.searchVersion === undefined || templateSaving.value) return;
  if (!templateName.value.trim()) { error.value = l('Введите название шаблона', 'Enter a template name'); return; }
  templateSaving.value = true;
  try {
    await api.changeSearchTools({ kind: 'save', checkId: props.view.checkId, version: props.view.searchVersion, name: templateName.value.trim(), filters });
    templateDialog.value = false; toolsMode.value = 'templates'; toolsOpen.value = true; await nextTick(); await toolsManager.value?.load();
    templateNotice.value = l('Шаблон сохранён', 'Template saved'); void api.setPriceInputFocus(false);
  } catch { error.value = l('Не удалось сохранить шаблон. Проверьте текущий поиск.', 'Could not save template. Check the current search.'); }
  finally { templateSaving.value = false; }
}
function useTemplate(template: SearchTemplate) {
  if (busy.value || template.itemClass !== props.view.sourceItem?.itemClass) return;
  const result = applySearchTemplate(template, rows.value);
  // Do not silently broaden the search by dropping unavailable or ambiguous filters.
  if (result.missing.length) { templateNotice.value = l('Шаблон не применён. Недоступные свойства: ', 'Template not applied. Unavailable properties: ') + result.missing.join('; '); return; }
  closeVariants();
  for (const choice of Object.values(choices)) choice.enabled = false;
  for (const filter of result.filters) Object.assign(choices[filter.row]!, { enabled: true, id: filter.id, min: filter.min?.toString() ?? '', max: filter.max?.toString() ?? '' });
  templateNotice.value = l('Применён шаблон: ', 'Applied template: ') + template.name;
}
const favoriteLeagueLabel = computed(() => {
  const language = props.language ?? 'ru', entries = bundledLeagues(language), id = props.view.league ?? '';
  return leagueLabel(entries.find(entry => entry.id === id) ?? { id, text: id, realm: 'poe2' }, language, entries);
});
const favoriteDialog = ref(false), favoriteName = ref(''), favoriteSaving = ref(false), favoriteSaved = ref(false);
const favoriteInput = ref<HTMLInputElement | null>(null);
function closeFavorite(): void { favoriteDialog.value = false; void api.setPriceInputFocus(false); }
function openFavorites(): void { closeFavorite(); emit('favorites'); }
async function persistFavorite(): Promise<void> {
  if (favoriteSaving.value || !props.view.checkId || props.view.searchVersion === undefined) return;
  if (!favoriteName.value.trim()) { error.value = props.t('favorites.invalid'); return; }
  const filters = collectFilters(false, true); if (!filters) return;
  favoriteSaving.value = true; error.value = '';
  try {
    const result = await api.saveFavorite(props.view.checkId, props.view.searchVersion, favoriteName.value.trim(), filters);
    if (!result.ok) { error.value = props.t('favorites.' + result.code); return; }
    favoriteSaved.value = true; closeFavorite();
  } catch { error.value = props.t('favorites.error'); }
  finally { favoriteSaving.value = false; }
}
const editingCombined = ref<number | null>(null);
const choices = reactive<Record<number, { enabled: boolean; id: string; min: string; max: string }>>({});
for (const row of props.view.modifiers ?? []) {
  const selected = props.view.selectedStats?.find(filter => filter.row === row.key);
  choices[row.key] = { enabled: !!selected, id: selected?.id ?? row.preferredId ?? (row.candidates.length === 1 ? row.candidates[0]!.id : ''), min: selected?.min?.toString() ?? '', max: selected?.max?.toString() ?? '' };
}
watch(choices, () => { favoriteSaved.value = false; }, { deep: true });
const rows = computed(() => props.view.modifiers ?? []);
const variantKey = ref<number | null>(null);
const variantRow = computed(() => rows.value.find(row => row.key === variantKey.value));
const variantPopup = ref<HTMLElement | null>(null);
const variantStyle = ref({ left: '0px', top: '0px', visibility: 'hidden' as 'hidden' | 'visible' });
let variantAnchor: HTMLElement | null = null;
let variantInteractive = false;
function setVariantInteractive(interactive: boolean): void {
  if (variantInteractive === interactive) return;
  variantInteractive = interactive;
  void api.setInteractive?.(interactive);
}
function closeVariants(): void {
  variantKey.value = null;
  variantAnchor = null;
  setVariantInteractive(false);
}
function placeVariants(): void {
  if (!variantAnchor || !variantPopup.value) return;
  const anchor = variantAnchor.getBoundingClientRect();
  const panel = variantAnchor.closest('.price-panel')?.getBoundingClientRect();
  if (panel && (anchor.bottom <= panel.top || anchor.top >= panel.bottom)) { closeVariants(); return; }
  const { width, height } = variantPopup.value.getBoundingClientRect();
  const gap = 4;
  const below = window.innerHeight - anchor.bottom - 8;
  const above = anchor.top - 8;
  const top = height + gap <= below || below >= above ? anchor.bottom + gap : anchor.top - height - gap;
  variantStyle.value = {
    left: Math.max(8, Math.min(anchor.right - width, window.innerWidth - width - 8)) + 'px',
    top: Math.max(8, Math.min(top, window.innerHeight - height - 8)) + 'px',
    visibility: 'visible',
  };
}
function openVariants(key: number, event?: MouseEvent): void {
  if (variantKey.value === key) { closeVariants(); return; }
  const anchor = event?.currentTarget;
  if (!(anchor instanceof HTMLElement)) return;
  variantAnchor = anchor.closest<HTMLElement>('.price-filter-row') ?? anchor;
  variantStyle.value.visibility = 'hidden';
  variantKey.value = key;
  void nextTick(placeVariants);
}
function closeVariantsOutside(event: Event): void {
  if (variantKey.value !== null && event.target instanceof Node && !variantAnchor?.contains(event.target) && !variantPopup.value?.contains(event.target)) closeVariants();
}
function closeVariantsOnEscape(event: KeyboardEvent): void {
  if (event.key === 'Escape' && variantKey.value !== null) { closeVariants(); event.stopPropagation(); }
}
onMounted(() => {
  document.addEventListener('pointerdown', closeVariantsOutside, true);
  document.addEventListener('keydown', closeVariantsOnEscape, true);
  document.addEventListener('scroll', placeVariants, true);
  window.addEventListener('resize', placeVariants);
});
onBeforeUnmount(() => {
  closeVariants();
  document.removeEventListener('pointerdown', closeVariantsOutside, true);
  document.removeEventListener('keydown', closeVariantsOnEscape, true);
  document.removeEventListener('scroll', placeVariants, true);
  window.removeEventListener('resize', placeVariants);
});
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
    const groupOf = (entry: typeof line) => entry.row?.preferredId === corruptedProperty ? 'properties' : entry.row?.affix?.kind ?? entry.row?.sourceKind ?? entry.sourceKind ?? (props.view.sourceItem?.rarity === 'unique' && entry.row && entry.row.propertyIndex === undefined && !entry.row.computed ? 'unique' : undefined) ?? (entry.row?.computed ? 'computed' : 'properties');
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
function toggle(key: number, event?: MouseEvent): void {
  if (busy.value) return;
  const row = rows.value.find(row => row.key === key); if (!row?.candidates.length) return;
  const choice = choices[key]!; choice.enabled = !choice.enabled;
  if (choice.enabled) editingCombined.value = key;
  if (choice.enabled) {
    if (!choice.id) openVariants(key, event);
    initializeRange(key);
  } else if (variantKey.value === key) closeVariants();
  error.value = '';
}
function choose(key: number, id: string): void {
  const choice = choices[key]!; choice.id = id; closeVariants();
  if (selectedCandidate(key)?.values.length !== 1) { choice.min = ''; choice.max = ''; }
  initializeRange(key); error.value = '';
}
const itemTitle = computed(() => props.view.sourceItem?.title ?? [props.view.item?.name, props.view.item?.baseType].filter(Boolean));
async function inputFocus(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  await api.setPriceInputFocus(true); if (input.isConnected) input.focus();
}
onBeforeUnmount(() => { emit('searching', false); void api.setPriceInputFocus(false); });
function collectFilters(baseOnly = false, allowEmpty = false): SelectedStat[] | null {
  error.value = '';
  const filters: SelectedStat[] = [];
  if (!baseOnly) for (const row of rows.value) {
    const choice = choices[row.key]!; if (!choice.enabled) continue;
    if (!selectedCandidate(row.key)) { error.value = props.t('price.filters.choose'); return null; }
    const filter: SelectedStat = { row: row.key, id: choice.id };
    for (const bound of ['min', 'max'] as const) if (choice[bound].trim() !== '') {
      const value = Number(choice[bound].replace(',', '.'));
      if (!Number.isFinite(value)) { error.value = props.t('price.filters.invalid'); return null; }
      if (isLevel(row.key) && (!Number.isInteger(value) || value < 1)) { error.value = props.t('price.filters.levelInvalid'); return null; }
      if (selectedCandidate(row.key)?.type === 'gem-sockets' && (!Number.isInteger(value) || value < 0 || value > 5)) { error.value = props.t('price.socketInvalid'); return null; }
      filter[bound] = value;
    }
    if (filter.min !== undefined && filter.max !== undefined && filter.min > filter.max) { error.value = props.t('price.filters.invalid'); return null; }
    if ((selectedCandidate(row.key)?.id ?? '').startsWith('property.') && selectedCandidate(row.key)?.values.length === 1 && filter.min === undefined && filter.max === undefined) { error.value = props.t('price.filters.levelInvalid'); return null; }
    filters.push(filter);
  }
  if (filters.filter(filter => !filter.id.startsWith('property.')).length > 10 || (!baseOnly && !allowEmpty && !filters.length)) { error.value = props.t('price.filters.limit'); return null; }
  return filters;
}
async function search(baseOnly = false, favorite = false): Promise<void> {
  if (busy.value || !props.view.checkId) return;
  const filters = collectFilters(baseOnly, favorite);
  if (!filters) return;
  if (favorite) {
    favoriteName.value = props.view.favoriteName ?? props.view.item?.baseType ?? props.view.sourceItem?.title.at(-1) ?? ''; favoriteDialog.value = true;
    await api.setPriceInputFocus(true); await nextTick(); if (favoriteDialog.value) favoriteInput.value?.focus(); return;
  }
  busy.value = true; emit('searching', true);
  try { await api.setPriceInputFocus(false); const result = await api.refinePrice(props.view.checkId, filters); if (!result.ok) error.value = props.t('price.filters.' + (result.code === 'invalid' ? 'invalidSelection' : result.code)); }
  catch { error.value = props.t('price.filters.error'); }
  finally { busy.value = false; emit('searching', false); }
}
</script>
<template>
  <div class="price-filter-block">
  <section class="price-filters price-item-details" :class="'rarity-' + (view.sourceItem?.rarity ?? 'normal')">
    <header v-if="itemTitle.length" class="price-item-header item-name-frame">
      <ItemFrameOrnament :variant="view.sourceItem?.rarity" /><div><p v-for="(line, index) in itemTitle" :key="index">{{ line }}</p></div><ItemFrameOrnament :variant="view.sourceItem?.rarity" class="item-frame-ornament-right" />
      <GemSockets v-if="view.sourceItem?.rarity === 'gem' && view.sourceItem.sockets !== undefined" :count="view.sourceItem.sockets" :label="t('price.supportSockets')" />
    </header>
    <p v-if="view.sourceItem" class="price-item-class">{{ view.sourceItem.itemClass }}</p>
    <aside v-if="view.sourceItem?.dangerMods?.length" class="waystone-warning" role="status">
      <strong>{{ t('endgame.waystone.warning') }}</strong>
      <ul><li v-for="mod in view.sourceItem.dangerMods" :key="mod">{{ mod }}</li></ul>
    </aside>
    <template v-for="line in presentationLines" :key="line.key">
      <div v-if="line.separator" :class="'group-' + line.group" class="price-item-separator" aria-hidden="true"></div>
      <div v-else-if="line.parts" class="price-filter-combined" :class="{ active: line.parts.some(part => choices[part.key]?.enabled) }">
        <p class="price-combined-text"><template v-for="(piece, index) in combinedPieces(line)" :key="index"><span v-if="piece.row" :data-stat-row="piece.row.key" class="price-combined-part" :class="{ active: choices[piece.row.key]!.enabled }" @pointerenter="choices[piece.row.key]!.enabled && (editingCombined = piece.row.key)" @focusin="editingCombined = piece.row.key"><button class="price-property-toggle" :aria-pressed="choices[piece.row.key]!.enabled" :disabled="busy || !piece.row.candidates.length" @click="toggle(piece.row.key)"><span v-for="(segment, partIndex) in piece.segments" :key="partIndex" :class="'source-text-' + segment.tone">{{ segment.text }}</span></button></span><template v-else><span v-for="(segment, partIndex) in piece.segments" :key="partIndex" :class="'source-text-' + segment.tone">{{ segment.text }}</span></template></template></p>
        <template v-for="part in combinedEditor(line.parts)" :key="part.key"><div v-if="choices[part.key]!.enabled" class="price-combined-range" :title="part.text"><div class="price-filter-range"><label>{{ t('price.filters.from') }}<input :value="choices[part.key]!.min" type="number" :step="numericStep(part.key)" @input="setBound(part.key, 'min', $event)" :aria-label="t('price.filters.from') + ': ' + part.text" @pointerdown="inputFocus" @blur="api.setPriceInputFocus(false)" :disabled="busy" /></label><label>{{ t('price.filters.to') }}<input :value="choices[part.key]!.max" type="number" :step="numericStep(part.key)" @input="setBound(part.key, 'max', $event)" :aria-label="t('price.filters.to') + ': ' + part.text" @pointerdown="inputFocus" @blur="api.setPriceInputFocus(false)" :disabled="busy" /></label></div></div></template>
      </div>
      <p v-else-if="!line.row" class="price-item-info" :class="{ implicit: line.sourceKind === 'implicit' }"><span v-if="line.sourceKind === 'implicit' && line.showGroupLabel" class="price-affix-badge implicit-badge" :title="t('price.filters.kind.implicit')">{{ t('price.affix.implicitShort') }}</span><template v-if="line.segments?.length"><span v-for="(segment, index) in line.segments" :key="index" :class="'source-text-' + segment.tone">{{ segment.text }}</span></template><template v-else>{{ line.text }}</template></p>
      <template v-else v-for="row in [line.row]" :key="row.key">
    <div class="price-filter-row" :class="{ active: choices[row.key]!.enabled, unavailable: !row.candidates.length, implicit: row.sourceKind === 'implicit', 'item-property': selectedCandidate(row.key)?.id.startsWith('property.'), 'affix-prefix': row.affix?.kind === 'prefix', 'affix-suffix': row.affix?.kind === 'suffix', 'computed-property': row.computed }" :data-stat-row="row.key">
      <div class="price-filter-line" :class="{ 'has-variants': row.candidates.length > 1 && !row.preferredId }">
        <button class="price-property-toggle" :title="!row.candidates.length ? t(row.computed ? 'price.dps.unavailable' : 'price.filters.unknown') : selectedCandidate(row.key)?.values.length !== 1 && selectedCandidate(row.key)?.type !== 'corrupted' ? t(selectedCandidate(row.key)?.type === 'base-skill' ? 'price.filters.baseSkill' : 'price.filters.presence') : undefined" :aria-pressed="choices[row.key]!.enabled" :disabled="busy || !row.candidates.length" @click="toggle(row.key, $event)"><span v-if="row.affix && line.showGroupLabel" class="price-affix-badge" :title="t('price.affix.' + row.affix.kind) + ': ' + row.affix.affix + (row.affix.tier === null ? '' : ' · T' + row.affix.tier)">{{ t('price.affix.' + row.affix.kind) }}</span><span v-else-if="row.sourceKind === 'implicit' && line.showGroupLabel" class="price-affix-badge implicit-badge" :title="t('price.filters.kind.implicit')">{{ t('price.affix.implicitShort') }}</span><span v-else-if="line.group === 'unique' && line.showGroupLabel" class="price-affix-badge">{{ t('price.affix.unique') }}</span><span class="price-property-text"><template v-if="row.segments?.length"><span v-for="(segment, index) in displaySegments(row)" :key="index" :class="'source-text-' + segment.tone">{{ segment.text }}</span></template><template v-else>{{ row.text }}</template></span></button>
        <div v-if="choices[row.key]!.enabled && rangeCandidate(row.key)?.values.length === 1" class="price-filter-range" @click.stop>
          <label>{{ t('price.filters.from') }}<input :value="choices[row.key]!.min" type="number" :step="numericStep(row.key)" :min="isLevel(row.key) ? 1 : undefined" @input="setBound(row.key, 'min', $event)" :aria-label="t('price.filters.from') + ': ' + row.text" :disabled="busy" @pointerdown="inputFocus" @blur="api.setPriceInputFocus(false)" @keydown.esc="($event.target as HTMLInputElement).blur()" /></label>
          <label>{{ t('price.filters.to') }}<input :value="choices[row.key]!.max" type="number" :step="numericStep(row.key)" :min="isLevel(row.key) ? 1 : undefined" @input="setBound(row.key, 'max', $event)" :aria-label="t('price.filters.to') + ': ' + row.text" :disabled="busy" @pointerdown="inputFocus" @blur="api.setPriceInputFocus(false)" @keydown.esc="($event.target as HTMLInputElement).blur()" /></label>
        </div>
        <button v-if="choices[row.key]!.enabled && row.candidates.length > 1 && !row.preferredId" class="price-variant-toggle" :aria-expanded="variantKey === row.key" :disabled="busy" @click="openVariants(row.key, $event)">{{ selectedCandidate(row.key) ? statKindLabel(selectedCandidate(row.key)!.type, t) : t('price.filters.choose') }}</button>
        <span v-if="line.showTier && row.affix?.tier !== null && row.affix?.tier !== undefined" class="price-affix-tier" :title="row.affix.affix">T{{ row.affix.tier }}</span>
      </div>
      <template v-if="choices[row.key]!.enabled">
        <p v-if="selectedCandidate(row.key) && selectedCandidate(row.key)?.values.length !== 1 && selectedCandidate(row.key)?.type !== 'corrupted'" class="status price-property-note">{{ t(selectedCandidate(row.key)?.type === 'base-skill' ? 'price.filters.baseSkill' : 'price.filters.presence') }}</p>
      </template>
    </div>
      </template>
    </template>
    <p v-if="!rows.length" class="status">{{ t('price.filters.empty') }}</p>
  </section>
    <Teleport to="body">
      <div v-if="variantRow" ref="variantPopup" class="price-variant-options" :style="variantStyle" role="group" :aria-label="t('price.filters.choose')"
        @mouseenter="setVariantInteractive(true)" @mouseleave="setVariantInteractive(false)">
        <button v-for="candidate in variantRow.candidates" :key="candidate.id" :data-stat-id="candidate.id"
          :aria-pressed="choices[variantRow.key]!.id === candidate.id" :title="candidate.id" :disabled="busy"
          @click="choose(variantRow.key, candidate.id)">{{ statKindLabel(candidate.type, t) }} · {{ candidate.text }}</button>
      </div>
    </Teleport>
    <div class="buttons price-filter-actions"><button :disabled="busy || favoriteSaving" @click="search(false)">{{ t(busy ? 'price.filters.searching' : 'price.filters.search') }}</button><button :disabled="busy || favoriteSaving" @click="search(true)">{{ t('price.filters.base') }}</button><MechanicHelp topic="search" :t="t"/><InfoTip :text="t('price.filters.clickHint')" :label="t('price.info.properties')" /><button class="favorite-add" :disabled="busy || favoriteSaving || view.searchVersion === undefined" :title="t('favorites.add')" :aria-label="t('favorites.add')" @click="search(false, true)">{{ favoriteSaved ? '★' : '☆' }}</button><button class="favorites-open" @click="openFavorites">★ {{ t('favorites.short') }}</button></div>
    <div class="buttons price-filter-actions"><button :disabled="busy || templateSaving" @click="templateDialog = !templateDialog">{{ l('Сохранить шаблон', 'Save template') }}</button><button :aria-expanded="toolsOpen && toolsMode === 'templates'" @click="showTools('templates')">{{ l('Шаблоны', 'Templates') }}</button><button :aria-expanded="toolsOpen && toolsMode === 'excluded'" @click="showTools('excluded')">{{ l('Исключённые продавцы', 'Excluded sellers') }}</button></div>
    <form v-if="templateDialog" class="favorite-save-dialog ornate-panel" @submit.prevent="saveTemplate">
      <label>{{ l('Название шаблона', 'Template name') }}<input v-model="templateName" maxlength="80" @pointerdown="inputFocus" @blur="api.setPriceInputFocus(false)" /></label>
      <div class="buttons"><button :disabled="busy || templateSaving" type="submit">{{ l('Сохранить', 'Save') }}</button><button type="button" @click="templateDialog = false; api.setPriceInputFocus(false)">{{ l('Отмена', 'Cancel') }}</button></div>
    </form>
    <SearchToolsManager v-if="toolsOpen" ref="toolsManager" :mode="toolsMode" :language="language" :item-class="view.sourceItem?.itemClass" @apply="useTemplate" @changed="emit('toolsChanged')" />
    <p v-if="templateNotice" class="status" role="status">{{ templateNotice }}</p>
    <section v-if="favoriteDialog" class="favorite-save-dialog ornate-panel" role="dialog" :aria-label="t('favorites.add')" @keydown.esc.stop="closeFavorite">
      <label>{{ t('favorites.name') }}<input ref="favoriteInput" v-model="favoriteName" maxlength="80" :disabled="favoriteSaving" @pointerdown="inputFocus" @blur="api.setPriceInputFocus(false)" @keydown.enter.prevent="persistFavorite" /></label>
      <p v-if="view.league" class="status">{{ t('favorites.league') }}: {{ favoriteLeagueLabel }}</p>
      <div class="buttons"><button :disabled="favoriteSaving" @click="persistFavorite">{{ t('favorites.save') }}</button><button :disabled="favoriteSaving" @click="closeFavorite">{{ t('favorites.cancel') }}</button></div>
    </section>
    <p v-if="error" class="status warn price-filter-error" role="alert">{{ error }}</p>
  </div>
</template>
