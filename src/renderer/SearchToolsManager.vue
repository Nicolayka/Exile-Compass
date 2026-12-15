<script setup lang="ts">
import { onMounted, ref } from 'vue';
import type { SearchTemplate, SearchTools, SearchToolsAction } from '../core/features/price-check/search-tools';
const props = defineProps<{ language?: string; itemClass?: string; mode?: 'templates' | 'excluded' }>();
const emit = defineEmits<{ apply: [template: SearchTemplate]; changed: [] }>();
const data = ref<SearchTools>({ excluded: [], templates: [] }), error = ref(''), busy = ref(false);
const l = (ru: string, en: string) => props.language === 'en' ? en : ru;
async function load() { try { data.value = await window.marketRitual.searchTools(); } catch { error.value = l('Не удалось загрузить данные', 'Could not load data'); } }
async function change(action: SearchToolsAction) {
  if (busy.value) return; busy.value = true; error.value = '';
  try { data.value = await window.marketRitual.changeSearchTools(action); emit('changed'); }
  catch { error.value = l('Не удалось сохранить изменения', 'Could not save changes'); }
  finally { busy.value = false; }
}
onMounted(load);
defineExpose({ load });
</script>
<template>
  <section class="search-tools-manager ornate-panel">
    <template v-if="mode !== 'excluded'">
    <h4>{{ l('Шаблоны поиска', 'Search templates') }}</h4>
    <p v-if="!data.templates.length" class="status">{{ l('Выберите свойства предмета и сохраните шаблон под его карточкой.', 'Select item properties and save a template below the item card.') }}</p>
    <div v-for="entry in data.templates" :key="entry.id" class="search-tool-entry">
      <details><summary>{{ entry.name }} · {{ entry.itemClass }}</summary><p v-for="filter in entry.filters" :key="filter.id" class="status">{{ filter.label }} <template v-if="filter.min !== undefined || filter.max !== undefined"> · {{ filter.min ?? '—' }} — {{ filter.max ?? '—' }}</template></p></details>
      <button v-if="itemClass" :disabled="busy || entry.itemClass !== itemClass" @click="emit('apply', entry)">{{ l('Применить', 'Apply') }}</button>
      <button :disabled="busy" @click="change({ kind: 'delete', id: entry.id })">{{ l('Удалить', 'Delete') }}</button>
    </div>
    </template>
    <template v-if="mode !== 'templates'">
    <h4>{{ l('Исключённые продавцы', 'Excluded sellers') }} ({{ data.excluded.length }})</h4>
    <p v-if="!data.excluded.length" class="status">{{ l('Список пуст', 'The list is empty') }}</p>
    <div v-for="account in data.excluded" :key="account" class="search-tool-entry"><span>{{ account }}</span><button :disabled="busy" :aria-label="l('Удалить из исключений: ', 'Remove from exclusions: ') + account" @click="change({ kind: 'restore', account })">{{ l('Удалить из исключений', 'Remove from exclusions') }}</button></div>
    </template>
    <p v-if="error" class="status warn" role="alert">{{ error }}</p>
  </section>
</template>
