<script setup lang="ts">
import MechanicHelp from './MechanicHelp.vue';
import { computed, ref, watch } from 'vue';
import { marketCategories, marketPropertyGroups, marketRarities, type MarketFilter, type MarketRarity } from '../core/features/market-api/manual-search';
import { bundledLeagues, leagueLabel } from '../core/features/market-api/leagues';
import type { Lang } from '../shared/types';
import type { ImportedMarketFields } from '../core/features/market-api/import-search';
import currencies from '../../data/currencies.json';
import { statKindLabel } from './stat-kind-label';

const props = defineProps<{ language: Lang; t: (key: string) => string }>();
const api = window.marketRitual;
const baseQuery = ref('');
const baseType = ref('');
const category = ref('');
const baseResults = ref<string[]>([]);
const statQuery = ref('');
const statKind = ref('all');
const statResults = ref<MarketFilter[]>([]);
const rarity = ref<MarketRarity | ''>('');
const league = ref('');
const leagues = ref(bundledLeagues(props.language));
const status = ref<'any' | 'online' | 'onlineleague'>('online');
const match = ref<'and' | 'count'>('and');
const minMatches = ref(1);
const priceCurrency = ref('exalted');
const minPrice = ref<number | ''>('');
const maxPrice = ref<number | ''>('');
const importLink = ref('');
const loadedLink = ref(false);
const filters = ref<Array<MarketFilter & { min: number | ''; max: number | '' }>>([]);
const busy = ref(false);
const error = ref('');
const kinds = ['all', 'pseudo', 'explicit', 'implicit', 'fractured', 'crafted', 'desecrated', 'enchant', 'augment', 'sanctum', 'skill'];
const propertyGroups = computed(() => marketPropertyGroups(props.language));
const propertyBounds = ref<Record<string, { min: number | ''; max: number | '' }>>(Object.fromEntries(
  propertyGroups.value.flatMap(group => group.fields.map(field => [field.id, { min: '', max: '' }])),
));
const selectedProperties = computed(() => Object.entries(propertyBounds.value)
  .filter(([, value]) => value.min !== '' || value.max !== '').map(([id, value]) => ({ id, ...value })));
const hasPrice = computed(() => minPrice.value !== '' || maxPrice.value !== '');
const searchReady = computed(() => !!baseQuery.value.trim() || !!category.value || !!rarity.value || !!filters.value.length || !!selectedProperties.value.length || hasPrice.value);
const candidates = computed(() => statResults.value.filter(entry => entry.type !== 'property' && !filters.value.some(filter => filter.id === entry.id)));
const modifierLimit = computed(() => filters.value.filter(filter => filter.type !== 'property').length >= 10);

watch(() => props.language, () => {
  baseQuery.value = '';
  baseType.value = '';
  statQuery.value = '';
  filters.value = [];
});
watch(() => props.language, async (language, _previous, cleanup) => {
  leagues.value = bundledLeagues(language);
  if (!api.leagues) return;
  let cancelled = false;
  cleanup(() => { cancelled = true; });
  try {
    const result = await api.leagues(language);
    if (!cancelled) leagues.value = result.entries;
  } catch { /* The bundled league list remains available. */ }
}, { immediate: true });
watch([baseQuery, () => props.language], ([query, language], _previous, cleanup) => {
  baseResults.value = [];
  if (!query.trim() || query === baseType.value) return;
  let cancelled = false;
  const timer = setTimeout(async () => {
    try {
      const results = await api.marketCatalog(language, query, 'base');
      if (!cancelled) baseResults.value = results as string[];
    } catch { if (!cancelled) error.value = props.t('marketSearch.error'); }
  }, 150);
  cleanup(() => { cancelled = true; clearTimeout(timer); });
});
watch([statQuery, statKind, () => props.language], ([query, kind, language], _previous, cleanup) => {
  statResults.value = [];
  if (!query.trim() && kind === 'all') return;
  let cancelled = false;
  const timer = setTimeout(async () => {
    try {
      const results = await api.marketCatalog(language, query, kind);
      if (!cancelled) statResults.value = results as MarketFilter[];
    } catch { if (!cancelled) error.value = props.t('marketSearch.error'); }
  }, 150);
  cleanup(() => { cancelled = true; clearTimeout(timer); });
});
function selectBase(value: string): void {
  baseType.value = value;
  baseQuery.value = value;
  baseResults.value = [];
}
function loadFields(fields: ImportedMarketFields): void {
  selectBase(fields.baseType);
  category.value = fields.category ?? '';
  rarity.value = fields.rarity ?? '';
  league.value = fields.league ?? '';
  status.value = fields.status ?? 'online';
  priceCurrency.value = fields.price?.currency ?? 'exalted';
  minPrice.value = fields.price?.min ?? '';
  maxPrice.value = fields.price?.max ?? '';
  match.value = fields.match ?? 'and';
  minMatches.value = fields.minMatches ?? 1;
  for (const id of Object.keys(propertyBounds.value)) propertyBounds.value[id] = { min: '', max: '' };
  filters.value = [];
  for (const filter of fields.filters) {
    const range = { min: filter.min ?? '' as const, max: filter.max ?? '' as const };
    if (filter.type === 'property') {
      if (propertyBounds.value[filter.id]) propertyBounds.value[filter.id] = range;
    } else {
      filters.value.push({ ...filter, ...range });
    }
  }
  loadedLink.value = true;
}
function addFilter(entry: MarketFilter): void {
  filters.value.push({ ...entry, min: '', max: '' });
}
function kindLabel(kind: string): string {
  return kind === 'all' ? props.t('marketSearch.kind.all') : statKindLabel(kind, props.t);
}
async function focusInput(event: PointerEvent): Promise<void> {
  const field = event.target;
  if (!(field instanceof HTMLInputElement)) return;
  await api.setMarketInputFocus(true);
  if (field.isConnected && field.getClientRects().length) field.focus();
}
function releaseInput(event: FocusEvent): void {
  if (!(event.relatedTarget instanceof Node) || !(event.currentTarget as HTMLElement).contains(event.relatedTarget)) void api.setMarketInputFocus(false);
}
function revealInvalidField(event: Event): void {
  const section = event.target instanceof Element ? event.target.closest('details') : null;
  if (section) section.open = true;
}
async function run(imported = false): Promise<void> {
  if (busy.value || !(imported ? importLink.value.trim() : searchReady.value)) return;
  error.value = '';
  busy.value = true;
  try {
    const result = await api.runMarketSearch(imported ? { link: importLink.value.trim() } : {
      locale: props.language, baseType: baseQuery.value.trim(), category: category.value || undefined, rarity: rarity.value || undefined,
      league: league.value || undefined, status: status.value,
      match: filters.value.length > 1 ? match.value : 'and',
      minMatches: filters.value.length > 1 && match.value === 'count' ? minMatches.value : undefined,
      ...(hasPrice.value ? { price: {
        currency: priceCurrency.value,
        ...(minPrice.value !== '' ? { min: minPrice.value } : {}),
        ...(maxPrice.value !== '' ? { max: maxPrice.value } : {}),
      } } : {}),
      filters: [...selectedProperties.value, ...filters.value].map(filter => ({
        id: filter.id,
        ...(filter.min !== '' ? { min: filter.min } : {}),
        ...(filter.max !== '' ? { max: filter.max } : {}),
      })),
    });
    if (result.ok) {
      if (result.importedFields) loadFields(result.importedFields);
    }
    else error.value = props.t('marketSearch.' + (imported && ['invalid', 'link'].includes(result.code) ? 'invalidLink'
      : ['busy', 'invalid', 'rate'].includes(result.code) ? result.code : 'error'));
  } catch { error.value = props.t('marketSearch.error'); }
  finally { busy.value = false; }
}
</script>

<template>
  <section class="market-search" @pointerdown="focusInput" @focusout="releaseInput">
    <div class="search-help"><MechanicHelp topic="search" :t="t"/><MechanicHelp topic="compare" :t="t"/></div>
    <form @submit.prevent="run()" @invalid.capture="revealInvalidField">
      <p v-if="loadedLink" class="muted small">{{ t('marketSearch.importEditable') }}</p>
      <div class="market-identity">
      <label class="market-category-field">{{ t('marketSearch.category') }}<select v-model="category" class="market-category">
        <option value="">{{ t('marketSearch.kind.all') }}</option>
        <option v-for="entry in marketCategories" :key="entry.id" :value="entry.id">{{ entry[language] }}</option>
      </select></label>
      <label>{{ t('marketSearch.base') }}<input v-model="baseQuery" maxlength="300" :placeholder="t('marketSearch.kind.all')" /></label>
      <div v-if="baseResults.length" class="market-suggestions market-bases">
        <button v-for="base in baseResults" :key="base" type="button" @click="selectBase(base)">{{ base }}</button>
      </div>
      <label>{{ t('marketSearch.rarity') }}<select v-model="rarity">
        <option value="">{{ t('marketSearch.kind.all') }}</option>
        <option v-for="kind in marketRarities" :key="kind" :value="kind">{{ t('price.compare.rarity.' + kind) }}</option>
      </select></label>
      <div class="market-picker market-trade">
      <label>{{ t('settings.league') }}<select v-model="league">
        <option value="">{{ t('marketSearch.currentLeague') }}</option>
        <option v-if="league && !leagues.some(entry => entry.id === league)" :value="league">{{ league }}</option>
        <option v-for="entry in leagues" :key="entry.id" :value="entry.id">{{ leagueLabel(entry, language, leagues) }}</option>
      </select></label>
      <label>{{ t('settings.priceStatus') }}<select v-model="status">
        <option v-for="value in ['online', 'onlineleague', 'any'] as const" :key="value" :value="value">{{ t('settings.priceStatus.' + value) }}</option>
      </select></label>
      </div>
      </div>
      <div class="market-sections">
      <details class="market-price">
        <summary>{{ t('marketSearch.price') }}</summary>
        <div class="market-filter">
          <label>{{ t('marketSearch.currency') }}<select v-model="priceCurrency">
            <option v-for="currency in currencies.entries" :key="currency.id" :value="currency.id">{{ language === 'ru' ? currency.ru : currency.en }}</option>
          </select></label>
          <input v-model.number="minPrice" type="number" step="any" min="0" :aria-label="t('marketSearch.priceMin')" :placeholder="t('marketSearch.from')" />
          <input v-model.number="maxPrice" type="number" step="any" min="0" :aria-label="t('marketSearch.priceMax')" :placeholder="t('marketSearch.to')" />
        </div>
      </details>
      <details v-for="group in propertyGroups" :key="group.group" class="market-property-group">
        <summary>{{ t('marketSearch.group.' + group.group) }}</summary>
        <div class="market-property-grid">
          <div v-for="field in group.fields" :key="field.id" class="market-filter">
            <span>{{ field.text }}</span>
            <input v-model.number="propertyBounds[field.id]!.min" type="number" step="any" min="0" :aria-label="t('price.filters.min') + ' · ' + field.text" :placeholder="t('marketSearch.from')" />
            <input v-model.number="propertyBounds[field.id]!.max" type="number" step="any" min="0" :aria-label="t('price.filters.max') + ' · ' + field.text" :placeholder="t('marketSearch.to')" />
          </div>
        </div>
      </details>
      <details class="market-modifier-group">
        <summary>{{ t('marketSearch.filters') }}</summary>
        <div class="market-modifier-fields">
          <div v-if="filters.length > 1" class="market-picker">
            <label>{{ t('marketSearch.match') }}<select v-model="match">
              <option value="and">{{ t('marketSearch.matchAll') }}</option><option value="count">{{ t('marketSearch.matchCount') }}</option>
            </select></label>
            <label v-if="match === 'count'">{{ t('marketSearch.minMatches') }}<input v-model.number="minMatches" type="number" min="1" :max="filters.length" step="1" required /></label>
          </div>
          <div v-for="filter in filters" :key="filter.id" class="market-filter market-modifier">
            <span>{{ filter.text }} <small>{{ kindLabel(filter.type) }}</small></span>
            <input v-if="filter.numeric" v-model.number="filter.min" type="number" step="any" :aria-label="t('price.filters.min') + ' · ' + filter.text" :placeholder="t('marketSearch.from')" />
            <input v-if="filter.numeric" v-model.number="filter.max" type="number" step="any" :aria-label="t('price.filters.max') + ' · ' + filter.text" :placeholder="t('marketSearch.to')" />
            <button type="button" :aria-label="t('marketSearch.remove') + ' · ' + filter.text" @click="filters = filters.filter(entry => entry.id !== filter.id)">×</button>
          </div>
          <div class="market-picker">
            <label>{{ t('marketSearch.findStat') }}<input v-model="statQuery" maxlength="300" /></label>
            <label>{{ t('marketSearch.statKind') }}<select v-model="statKind">
              <option v-for="kind in kinds" :key="kind" :value="kind">{{ kindLabel(kind) }}</option>
            </select></label>
          </div>
          <div v-if="candidates.length" class="market-suggestions">
            <button v-for="entry in candidates" :key="entry.id" type="button" :disabled="modifierLimit && entry.type !== 'property'" @click="addFilter(entry)">
              {{ entry.text }} <small>{{ kindLabel(entry.type) }}</small>
            </button>
          </div>
        </div>
      </details>
      </div>
      <div class="market-actions">
        <button class="market-primary" type="submit" :disabled="busy || !searchReady">{{ t(busy ? 'price.filters.searching' : 'marketSearch.run') }}</button>
      </div>
    </form>
    <details class="market-import">
      <summary>{{ t('marketSearch.import') }}</summary>
      <form @submit.prevent="run(true)">
        <label>{{ t('marketSearch.link') }}<input v-model="importLink" type="url" maxlength="20000" required /></label>
        <button type="submit" :disabled="busy || !importLink.trim()">{{ t('marketSearch.importRun') }}</button>
      </form>
    </details>
    <p v-if="error" class="status warn" role="status">{{ error }}</p>
  </section>
</template>

<style scoped>
.market-search { --search-gold: #dfc79b; --search-line: rgba(192, 163, 106, .27); color: #e4e6e9; font-size: 12px; line-height: 1.2; }
.search-help{display:flex;justify-content:flex-end;gap:6px;margin-bottom:4px}
.market-search form { display: grid; gap: 4px; }
.market-search label { display: grid; gap: 2px; min-width: 0; color: #b6bec8; font-size: 11px; }
.market-search input, .market-search select {
  box-sizing: border-box; min-width: 0; width: 100%; min-height: 21px; padding: 1px 5px;
  color: #eef0f3; font: inherit; background: #10161d; border: 1px solid #3b424d; border-radius: 3px;
}
.market-search button { font: inherit; }
.market-search p { margin: 3px 0; }
.market-search :is(input, select, button, summary):focus-visible { outline: 1px solid var(--search-gold); outline-offset: 2px; }
.market-identity {
  display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 4px 6px;
  padding: 5px; border: 1px solid var(--search-line); border-radius: 4px;
  background: linear-gradient(145deg, rgba(144, 113, 56, .13), rgba(11, 16, 23, .62) 65%);
}
.market-category-field, .market-bases, .market-trade { grid-column: 1 / -1; }
.market-sections { border-block: 1px solid var(--search-line); }
.market-search details + details { border-top: 1px solid rgba(154, 165, 181, .13); }
.market-search summary {
  display: flex; align-items: center; gap: 6px; cursor: pointer; padding: 4px 5px;
  color: #d7dce3; list-style: none;
}
.market-search summary::-webkit-details-marker { display: none; }
.market-search summary::before {
  content: ''; width: 5px; height: 5px; border: solid var(--search-gold); border-width: 1px 1px 0 0;
  transform: rotate(45deg); margin-right: 2px;
}
.market-search details[open] > summary::before { transform: rotate(135deg); }
.market-search summary:hover { background: rgba(222, 194, 143, .08); color: var(--search-gold); }
.market-property-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 290px), 1fr)); gap: 0 7px; }
.market-property-grid .market-filter, .market-price .market-filter {
  display: grid; grid-template-columns: minmax(0, 1fr) repeat(2, 4.25rem); padding: 2px 5px;
  border-top: 1px solid rgba(154, 165, 181, .09);
}
.market-property-grid .market-filter input, .market-price .market-filter input { width: 100%; }
.market-price label { display: flex; align-items: center; gap: 5px; }
.market-price label select { flex: 1; }
.market-import form { padding: 2px 5px 4px; }
.market-import { margin-top: 3px; border-top: 1px solid var(--search-line); }
.market-import form button { justify-self: start; }
.market-modifier-fields { display: grid; gap: 4px; padding: 2px 5px 5px; }
.market-picker, .market-filter { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.market-picker > *, .market-filter > span { flex: 1 1 7rem; }
.market-filter input { flex: 0 1 4.25rem; width: 4.25rem; }
.market-modifier { background: #161e28; border-inline-start: 2px solid #9a8159; padding: 2px 4px; }
.market-modifier button { padding: 1px 5px; }
.market-filter small, .market-suggestions small { color: var(--muted); margin-inline-start: 4px; }
.market-suggestions { display: grid; gap: 3px; max-height: 12rem; overflow: auto; }
.market-suggestions button { text-align: start; padding: 2px 5px; }
.market-actions { display: flex; justify-content: center; padding: 2px 0; }
.market-primary {
  padding: 3px 17px; color: #f7e7c7; border-color: #9c8050;
  background: linear-gradient(#463822, #27231d);
}
.market-primary:enabled:hover { background: linear-gradient(#59482d, #362c20); border-color: var(--search-gold); }
.market-primary:disabled { opacity: .55; }
</style>
