<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { atlasMapIds, atlasMaps, matchAtlasTitle, type AtlasCard, type AtlasId } from '../core/features/atlas-guide';
import { campaignGuide } from '../core/features/area-guide';
import { campaignActForArea, campaignActs } from '../core/features/campaign-rewards';

const props = defineProps<{ card: AtlasCard; languageIndex: 0 | 1; t: (key: string, vars?: Record<string, string | number>) => string }>();
const emit = defineEmits<{ inputFocus: [focused: boolean] }>();
type Selection = { kind: 'atlas'; id: AtlasId } | { kind: 'campaign'; id: string };
const selected = ref<Selection | null>(null);
const choosing = ref(false);
const query = ref('');
const inputFocused = ref(false);
const normalize = (text: string) => text.toLowerCase().replace(/ё/gu, 'е').trim();
const normalizedQuery = computed(() => normalize(query.value));
const groups = computed(() => {
  const locale = props.languageIndex === 0 ? 'ru' : 'en';
  const matches = (names: readonly string[]) => names.some(name => normalize(name).includes(normalizedQuery.value));
  const atlas = atlasMapIds.flatMap(id => {
    const entry = atlasMaps[id];
    if (!matches([...entry.name, ...(entry.aliases ?? [])])) return [];
    const name = entry.name[props.languageIndex];
    const label = props.languageIndex === 0 && !matchAtlasTitle(name) ? name + ' (' + entry.name[1] + ')' : name;
    return [{ selection: { kind: 'atlas' as const, id }, label }];
  }).sort((a, b) => a.label.localeCompare(b.label, locale));
  const campaign = campaignActs.map(act => ({
    key: String(act),
    label: props.t('campaignRewards.act', { act }),
    entries: Object.entries(campaignGuide).flatMap(([id, entry]) =>
      id !== 'g_endgame_town' && campaignActForArea(id) === act && matches(entry.title)
        ? [{ selection: { kind: 'campaign' as const, id }, label: entry.title[props.languageIndex] }] : []).sort((a, b) => a.label.localeCompare(b.label, locale)),
  }));
  return [...campaign, { key: 'atlas', label: props.t('atlas.groupAtlas'), entries: atlas }].filter(group => group.entries.length);
});
function setInputFocus(focused: boolean): void {
  if (inputFocused.value === focused) return;
  inputFocused.value = focused;
  emit('inputFocus', focused);
}
function pick(selection: Selection): void {
  selected.value = selection;
  choosing.value = false;
  setInputFocus(false);
}
function togglePicker(): void {
  choosing.value = !choosing.value;
  if (!choosing.value) setInputFocus(false);
}
watch(() => props.card, card => {
  setInputFocus(false);
  selected.value = card.id ? { kind: 'atlas', id: card.id } : null;
  choosing.value = !card.id;
  query.value = '';
}, { immediate: true });
onBeforeUnmount(() => setInputFocus(false));
const map = computed(() => selected.value?.kind === 'atlas' ? atlasMaps[selected.value.id] : null);
const area = computed(() => selected.value?.kind === 'campaign' ? campaignGuide[selected.value.id] : null);
const average = computed(() => selected.value?.kind === 'atlas' ? props.card.averages[selected.value.id] : undefined);
const shapes = {
  hub: 'M12 18 L50 40 L88 17 M50 40 V72 M50 40 L80 64',
  open: 'M14 48 C25 25 40 14 67 18 C93 20 94 47 79 63 C62 79 29 77 17 61 Z',
  loop: 'M14 68 H33 V16 H84 V64 H33',
  linear: 'M12 68 H31 V48 H52 V26 H75 V13 H90',
  maze: 'M10 68 H40 V48 H20 V18 H48 V34 H72 V13 H92 M40 68 H80 V50 H60 M72 34 H92 V63',
};
const format = (ms: number) => {
  const s = Math.round(ms / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
</script>

<template>
  <div class="atlas-card-content">
    <strong v-if="map || area">{{ (map?.name ?? area?.title)?.[languageIndex] }}</strong>
    <p v-else class="muted">{{ t('atlas.unrecognized') }}</p>
    <template v-if="map">
      <p v-if="map.boss[languageIndex]">{{ t('atlas.boss') }} · {{ map.boss[languageIndex] }}</p>
      <p v-else class="muted">{{ t('atlas.bossUnknown') }}</p>
      <div class="atlas-layout">
        <svg v-if="map.layout !== 'unknown'" viewBox="0 0 100 80" class="atlas-schematic" role="img" :aria-label="t('atlas.' + map.layout)">
          <path :d="shapes[map.layout]" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <p class="muted">{{ t('atlas.' + map.layout) }}</p>
      </div>
      <p v-if="average">{{ t('atlas.average', { time: format(average.durationMs), count: average.count }) }}</p>
      <p v-else class="muted">{{ t('atlas.noVisits') }}</p>
    </template>
    <template v-else-if="area">
      <p v-if="area.bosses">{{ t('atlas.boss') }} · {{ area.bosses[languageIndex] }}</p>
      <p v-if="area.story">{{ area.story[languageIndex] }}</p>
      <p v-if="area.reward" class="muted">{{ area.reward[languageIndex] }}</p>
    </template>
    <button class="atlas-choose" type="button" :aria-expanded="choosing" @mousedown.prevent @click="togglePicker">{{ t('atlas.choose') }}</button>
    <div v-if="choosing" class="atlas-picker">
      <input v-model="query" type="search" :aria-label="t('atlas.search')" :placeholder="t('atlas.search')"
        @pointerdown="setInputFocus(true)" @focus="setInputFocus(true)" @blur="setInputFocus(false)" @keydown.esc.stop="($event.target as HTMLInputElement).blur()" />
      <div class="atlas-groups">
        <p v-if="!groups.length" class="muted">{{ t('atlas.noMatches') }}</p>
        <details v-for="group in groups" :key="group.key" :open="!!normalizedQuery || group.key === 'atlas'">
          <summary @mousedown.prevent>{{ group.label }}</summary>
          <div class="atlas-options">
            <button v-for="entry in group.entries" :key="entry.selection.id" type="button"
              :aria-pressed="selected?.kind === entry.selection.kind && selected.id === entry.selection.id" @mousedown.prevent @click="pick(entry.selection)">{{ entry.label }}</button>
          </div>
        </details>
      </div>
    </div>
  </div>
</template>
