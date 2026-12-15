<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, nextTick } from 'vue';
import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import PriceFilters from '../renderer/PriceFilters.vue';
import ItemTooltip from '../renderer/ItemTooltip.vue';
import CurrencyIcon from '../renderer/CurrencyIcon.vue';
import icon from '../../assets/exilecompass-icon-256.png';
import { I18n, type Dictionary } from '../core/platform/i18n';
import { bundledLeagues, leagueLabel } from '../core/features/market-api/leagues';
import { parseItemString } from '../core/features/price-check/item-parser';
import { sourceItemView } from '../core/features/price-check/source-item-view';
import { matchItemStats, type SelectedStat } from '../core/features/market-api/stat-catalog';
import { searchItem, fetchLeagues } from './search';
import ru from '../../locales/ru.json'; import en from '../../locales/en.json';
import type { OverlayApi, PriceCheckView } from '../shared/ipc';
import type { Lang } from '../shared/types';
const overlay = new URLSearchParams(location.search).get('view') === 'overlay';
const language = ref<Lang>('ru'), leagues = ref(bundledLeagues('ru')), league = ref('Conquerors of Wraeclast');
const i18n = new I18n({ ru: ru as Dictionary, en: en as Dictionary }, 'ru');
const t = (key: string, vars?: Record<string, string | number>) => i18n.t(key, vars);
const text = ref(''), busy = ref(false), error = ref(''), view = ref<PriceCheckView | null>(null), passthrough = ref(false);
const geometry = ref<{ width: number; height: number; foreground: boolean } | null>(null);
const viewport = ref({ width: window.innerWidth, height: window.innerHeight });
const panel = ref<HTMLElement | null>(null), hover = ref<{ index: number; x: number; y: number } | null>(null);
const hovered = computed(() => hover.value ? view.value?.listings?.[hover.value.index]?.tooltip : null);
let searchGeneration = 0;
let cancelListen: UnlistenFn | undefined;
let unlisten: UnlistenFn | undefined, resize: ResizeObserver | undefined, timer: ReturnType<typeof setInterval> | undefined;
async function publish(value: PriceCheckView) { view.value = value; await invoke('publish_price', { view: value, language: language.value, passthrough: passthrough.value }); }
async function search(filters: SelectedStat[] = []) { const generation = ++searchGeneration; busy.value = true; error.value = ''; try { const result = await searchItem(text.value, league.value, filters); if (generation === searchGeneration) await publish(result); } catch (e) { error.value = String(e); } finally { busy.value = false; } }
window.marketRitual = {
  setPriceInputFocus: (focused: boolean) => invoke('price_focus', { focused }),
  refinePrice: async (_id: string, filters: SelectedStat[]) => {
    let cleanup: UnlistenFn | undefined; let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      return await new Promise<{ ok: boolean; code: 'ready' | 'invalid' }>((resolve, reject) => {
        void listen<{ ok: boolean; code: 'ready' | 'invalid' }>('refine-finished', event => resolve(event.payload)).then(off => {
          cleanup = off; timeout = setTimeout(() => reject(new Error('Search timeout')), 30000);
          void invoke('refine_request', { filters }).catch(reject);
        }).catch(reject);
      });
    } finally { cleanup?.(); if (timeout) clearTimeout(timeout); }
  },
} as unknown as OverlayApi;
async function clipboard() { try { text.value = await invoke<string>('read_clipboard'); } catch (e) { error.value = String(e); } }
async function demo() { const raw = 'Item Class: Wands\nRarity: Magic\nSiphoning Wand\n--------\nRequires: Level 8, 12 Int\n--------\nItem Level: 21\n--------\n+12 to maximum Mana'; text.value = raw; const item = parseItemString(raw); await publish({ state: 'ok', ranAt: Date.now(), checkId: 'demo', searchVersion: Date.now(), sourceItem: sourceItemView(item), modifiers: matchItemStats(item), listings: [] }); }
async function setLanguage() { i18n.setLang(language.value); leagues.value = bundledLeagues(language.value); try { leagues.value = await fetchLeagues(language.value); } catch { /* offline catalog */ } }
function onResize() { viewport.value = { width: window.innerWidth, height: window.innerHeight }; if (overlay) void bounds(); }
onMounted(async () => {
  window.addEventListener('resize', onResize);
  if (overlay) {
    unlisten = await listen<{ view: PriceCheckView; language: Lang }>('price-view', async event => { view.value = event.payload.view; language.value = event.payload.language; i18n.setLang(language.value); hover.value = null; await nextTick(); if (panel.value) { resize?.disconnect(); resize = new ResizeObserver(() => void bounds()); resize.observe(panel.value); await bounds(); } });
    const initial = await invoke<{ view: PriceCheckView; language: Lang } | null>('current_price');
    if (initial) { view.value = initial.view; language.value = initial.language; i18n.setLang(language.value); await nextTick(); if (panel.value) { resize = new ResizeObserver(() => void bounds()); resize.observe(panel.value); await bounds(); } }
  } else {
    cancelListen = await listen('overlay-hidden', () => { searchGeneration++; });
    await setLanguage();
    const off = await listen<SelectedStat[]>('refine-item', event => { if (!busy.value) void search(event.payload).then(() => invoke('finish_refine', { ok: !error.value })); }); unlisten = off;
    timer = setInterval(async () => { try { geometry.value = await invoke('game_geometry'); } catch { geometry.value = null; } }, 1000);
  }
});
async function bounds() { const b = panel.value?.getBoundingClientRect(); if (b) await invoke('panel_bounds', { rect: { x: b.x, y: b.y, width: b.width, height: b.height } }); }
onBeforeUnmount(() => { window.removeEventListener('resize', onResize); cancelListen?.(); unlisten?.(); resize?.disconnect(); if (timer) clearInterval(timer); });
</script>
<template>
  <main v-if="!overlay" class="prototype-settings">
    <header><img :src="icon" alt="" /><div><h1>MarketRitual · Tauri</h1><p class="prototype-note">Экспериментальная сборка 0.1.0 · WebView2 · отдельный профиль</p></div></header>
    <section><h2>Проверка оверлея</h2><p>{{ geometry ? `Окно игры: ${geometry.width} × ${geometry.height}` : 'Окно Path of Exile 2 не найдено' }}</p><p class="prototype-note">Параметры: трей или Ctrl+Shift+F11. Окно оверлея следует за игрой; при её отсутствии демонстрация открывается на основном мониторе.</p><label class="check"><input v-model="passthrough" type="checkbox" />Пропускать все щелчки сквозь карточку</label><div class="buttons"><button @click="demo">Показать демонстрационную карточку</button><button @click="invoke('hide_overlay')">Скрыть оверлей</button></div></section>
    <section><h2>Прайс-чек на общих компонентах</h2><p class="prototype-note">В прототипе текст предмета копируется вручную. Автоматический захват, сообщения продавцам и переход по тайнику ещё не перенесены.</p><div class="row"><label>Язык<select v-model="language" @change="setLanguage"><option value="ru">Русский</option><option value="en">English</option></select></label><label>Лига<select v-model="league"><option v-for="entry in leagues" :key="entry.id" :value="entry.id">{{ leagueLabel(entry, language, leagues) }}</option></select></label><button @click="clipboard">Прочитать буфер</button></div><textarea v-model="text" placeholder="Скопируйте предмет в игре и прочитайте буфер либо вставьте текст сюда."></textarea><button :disabled="busy || !text.trim()" @click="search()">{{ busy ? 'Поиск…' : 'Проверить цену' }}</button><p v-if="error" class="status warn">{{ error }}</p></section>
    <section><h2>Что проверяем</h2><p>Размер EXE без встроенного Chromium, прозрачность, фокус, пропуск щелчков, трей, положение относительно окна игры и повторное использование прайс-чека Vue/TypeScript.</p><p class="prototype-note">Это прототип, не полная замена Electron. Рабочая версия сохранена коммитом a983491.</p></section>
  </main>
  <main v-else class="prototype-overlay">
    <section v-if="view" ref="panel" class="prototype-price"><header><strong>MarketRitual · Tauri</strong><button @click="invoke('hide_overlay')">×</button></header><PriceFilters :key="view.checkId + ':' + view.searchVersion" :view="view" :t="t" /><p v-if="view.totalMatches != null" class="status">{{ t('price.filters.applied', { count: view.appliedStats ?? 0 }) }} · {{ view.totalMatches }}</p><p v-if="view.message" class="status warn">{{ view.message }}</p><div v-for="(listing, index) in view.listings" :key="listing.id ?? index" class="prototype-listing" @pointermove="hover = { index, x: $event.clientX, y: $event.clientY }" @pointerleave="hover = null"><span>{{ listing.amount }} <CurrencyIcon :currency="listing.currency ?? ''" :language="language" /></span><span>{{ listing.account }}</span></div></section>
    <ItemTooltip v-if="hover && hovered" :tooltip="hovered" :x="hover.x" :y="hover.y" :viewport="viewport" :language="language" />
  </main>
</template>
