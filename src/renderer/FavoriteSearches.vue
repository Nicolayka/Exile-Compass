<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import type { SavedSearchSummary, FavoritePatch, FavoriteResult } from '../core/features/price-check/favorites';
import { bundledLeagues, leagueLabel, type League } from '../core/features/market-api/leagues';
import type { Lang } from '../shared/types';
const props = defineProps<{ language: Lang; overlay?: boolean; t: (key: string, vars?: Record<string, string | number>) => string }>();
const emit = defineEmits<{ close: []; run: []; dragStart: [event: PointerEvent] }>();
const api = window.marketRitual;
const entries = ref<SavedSearchSummary[]>([]), loading = ref(true), busy = ref(''), error = ref('');
const editing = ref<string | null>(null);
const draft = ref<FavoritePatch>({ name: '', league: '', sort: 'price', order: 'asc' });
const leagues = ref<League[]>(bundledLeagues(props.language));
let stop: (() => void) | undefined, alive = true;
watch(() => props.language, language => { leagues.value = bundledLeagues(language); });
const leagueName = (id: string) => leagueLabel(leagues.value.find(league => league.id === id) ?? { id, text: id, realm: 'poe2' }, props.language, leagues.value);
function showError(result?: FavoriteResult): void { error.value = props.t('favorites.' + (result?.code ?? 'error')); }
async function load(): Promise<void> {
  try { const result = await api.favoriteSearches(); if (alive) entries.value = result; }
  catch { if (alive) showError(); }
  finally { if (alive) loading.value = false; }
}
function edit(entry: SavedSearchSummary): void {
  editing.value = entry.id; draft.value = { name: entry.name, league: entry.league, sort: entry.sort, order: entry.order }; error.value = '';
  void api.leagues?.(props.language).then(result => { if (alive) leagues.value = result.entries; }).catch(() => {});
}
async function focus(event: Event): Promise<void> {
  if (!props.overlay) return;
  const input = event.target as HTMLInputElement;
  await api.setPriceInputFocus(true); if (input.isConnected) input.focus();
}
function blur(): void { if (props.overlay) void api.setPriceInputFocus(false); }
async function act(entry: SavedSearchSummary, action: 'run' | 'save' | 'delete'): Promise<void> {
  if (busy.value) return;
  if (action === 'save' && (!draft.value.name.trim() || !draft.value.league.trim())) { showError({ok:false,code:'invalid'}); return; }
  busy.value = entry.id; error.value = '';
  try {
    blur();
    const result = await (action === 'run' ? api.runFavorite(entry.id) : action === 'save' ? api.updateFavorite(entry.id, { ...draft.value }) : api.deleteFavorite(entry.id));
    if (!alive) return;
    if (!result.ok) { showError(result); return; }
    if (action === 'run') emit('run');
    else { editing.value = null; await load(); }
  } catch { if (alive) showError(); }
  finally { if (alive) busy.value = ''; }
}
onMounted(() => { void load(); stop = api.onFavoritesChanged?.(result => { if (alive) entries.value = result; }); });
onBeforeUnmount(() => { alive = false; stop?.(); blur(); });
</script>

<template>
  <section class="favorite-searches" :class="{ 'card floating ornate-panel favorite-search-panel': overlay }">
    <header :class="{ drag: overlay }" @pointerdown="overlay && emit('dragStart', $event)"><strong><span v-if="overlay" aria-hidden="true">⠿ </span>★ {{ t('favorites.title') }}</strong><button v-if="overlay" class="close" :aria-label="t('favorites.close')" :title="t('favorites.close')" @pointerdown.stop @click="emit('close')">×</button></header>
    <p v-if="loading" class="status">{{ t('favorites.loading') }}</p>
    <p v-else-if="!entries.length && !error" class="status">{{ t('favorites.empty') }}</p>
    <p v-if="error" class="status warn" role="alert">{{ error }}</p>
    <div class="favorite-list">
      <article v-for="entry in entries" :key="entry.id" class="favorite-entry" :data-favorite="entry.id">
        <template v-if="editing === entry.id">
          <label>{{ t('favorites.name') }}<input v-model="draft.name" maxlength="80" :disabled="!!busy" @pointerdown="focus" @blur="blur" @keydown.esc="editing = null; blur()" /></label>
          <label>{{ t('favorites.league') }}<select v-model="draft.league" :disabled="!!busy" @pointerdown="focus" @blur="blur"><option v-if="!leagues.some(league => league.id === draft.league)" :value="draft.league">{{ draft.league }}</option><option v-for="league in leagues" :key="league.id" :value="league.id">{{ leagueName(league.id) }}</option></select></label>
          <div class="favorite-sort-fields"><label>{{ t('price.sort.label') }}<select v-model="draft.sort" :disabled="!!busy" @pointerdown="focus" @blur="blur"><option v-for="sort in entry.sorts" :key="sort" :value="sort">{{ t('price.sort.' + sort) }}</option></select></label><label>{{ t('favorites.order') }}<select v-model="draft.order" :disabled="!!busy" @pointerdown="focus" @blur="blur"><option value="asc">{{ t('favorites.asc') }}</option><option value="desc">{{ t('favorites.desc') }}</option></select></label></div>
          <div class="buttons"><button :disabled="!!busy" @click="act(entry, 'save')">{{ t('favorites.save') }}</button><button :disabled="!!busy" @click="editing = null; blur()">{{ t('favorites.cancel') }}</button></div>
        </template>
        <template v-else>
          <strong class="favorite-name">{{ entry.name }}</strong>
          <p class="status">{{ entry.baseType }} · {{ leagueName(entry.league) }} · {{ t('settings.priceStatus.' + entry.status) }}</p>
          <p class="status">{{ t('price.sort.' + entry.sort) }} {{ entry.order === 'asc' ? '↑' : '↓' }} · {{ t('favorites.filterCount', { count: entry.filters.length }) }}</p>
          <details v-if="entry.filters.length"><summary>{{ t('favorites.properties') }}</summary><ul><li v-for="(filter, index) in entry.filters" :key="index">{{ filter.label }}<template v-if="filter.min !== undefined || filter.max !== undefined"> · {{ t('price.filters.from') }} {{ filter.min ?? '—' }} · {{ t('price.filters.to') }} {{ filter.max ?? '—' }}</template></li></ul></details>
          <div class="buttons"><button class="favorite-run" :disabled="!!busy" @click="act(entry, 'run')">{{ t(busy === entry.id ? 'favorites.running' : 'favorites.run') }}</button><button :disabled="!!busy" @click="edit(entry)">{{ t('favorites.edit') }}</button><button :disabled="!!busy" @click="act(entry, 'delete')">{{ t('favorites.delete') }}</button></div>
        </template>
      </article>
    </div>
  </section>
</template>
