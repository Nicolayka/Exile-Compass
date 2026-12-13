<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import catalog from '../../data/currencies.json';
const props = withDefaults(defineProps<{ currency: string; language?: string }>(), { language: 'ru' });
const icons = import.meta.glob('./assets/currency/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const entry = computed(() => catalog.entries.find(entry => entry.id === props.currency));
const label = computed(() => entry.value ? (props.language === 'ru' ? entry.value.ru : entry.value.en) : props.currency);
const source = computed(() => icons['./assets/currency/' + entry.value?.id + '.png']);
const failed = ref(false);
watch(() => props.currency, () => { failed.value = false; });
</script>
<template>
  <img v-if="source && !failed" class="currency-icon" :src="source" :alt="label" :title="label + ' (' + currency + ')'" @error="failed = true" />
  <span v-else class="currency-fallback" :title="label">{{ currency }}</span>
</template>
