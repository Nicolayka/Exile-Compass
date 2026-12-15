<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { SavedRelic } from '../core/features/sekhema-relics';
import { relicTotals, type RelicSet } from '../core/features/relic-sets';
const props = defineProps<{ relics: SavedRelic[]; t: (key: string) => string }>();
const sets = defineModel<RelicSet[]>({ required: true });
const chosen = ref<number[]>([]);
watch(() => props.relics, () => { chosen.value = []; });
const name = ref('');
const other = ref(-1);
const selected = computed(() => chosen.value.flatMap(index => props.relics[index] ?? []));
const totals = computed(() => relicTotals(selected.value));
const comparison = computed(() => relicTotals(sets.value[other.value]?.relics ?? []));
const rows = computed(() => [...new Set([...totals.value.keys(), ...comparison.value.keys()])].map(key => ({
  key, own: totals.value.get(key), other: comparison.value.get(key),
})));
function save() {
  if (!name.value.trim() || !selected.value.length || sets.value.length >= 20) return;
  sets.value = [...sets.value, { name: name.value.trim(), relics: structuredClone(JSON.parse(JSON.stringify(selected.value))) }];
  name.value = '';
}
function load(index: number) {
  chosen.value = sets.value[index]!.relics.flatMap(relic => {
    const found = props.relics.findIndex(item => JSON.stringify(item) === JSON.stringify(relic));
    return found >= 0 ? [found] : [];
  });
}
</script>
<template>
  <div class="relic-sets">
    <p class="tool-description">{{t('relicSets.help')}}</p>
    <strong>{{ t('relicSets.title') }}</strong>
    <label v-for="(relic, index) in relics" :key="index" class="check"><input v-model="chosen" type="checkbox" :value="index" />{{ relic.title }}</label>
    <div class="row"><input v-model="name" maxlength="80" :placeholder="t('relicSets.name')" /><button :disabled="!name.trim() || !selected.length || sets.length >= 20" @click="save">{{ t('relicSets.save') }}</button></div>
    <div v-for="(set, index) in sets" :key="index" class="row"><span>{{ set.name }}</span><details v-if="set.layout"><summary>{{t('relicPack.title')}} · {{set.layout.width}}×{{set.layout.height}}</summary><p v-for="cell in set.layout.cells" :key="cell.relic">{{set.relics[cell.relic]?.title}} · {{cell.x+1}}, {{cell.y+1}} · {{cell.width}}×{{cell.height}}</p></details><button @click="load(index)">{{ t('relicSets.load') }}</button><button @click="sets = sets.filter((_, position) => position !== index); other = -1">×</button></div>
    <label>{{ t('relicSets.compare') }}<select v-model="other"><option :value="-1">{{ t('relicSets.none') }}</option><option v-for="(set, index) in sets" :key="index" :value="index">{{ set.name }}</option></select></label>
    <table v-if="rows.length"><thead><tr><th>{{ t('relicSets.bonus') }}</th><th>{{ t('relicSets.current') }}</th><th v-if="other >= 0">{{ sets[other]?.name }}</th></tr></thead><tbody><tr v-for="row in rows" :key="row.key"><td>{{ (row.own ?? row.other)?.text }}</td><td>{{ row.own ? row.own.value === null ? '✓' : Number(row.own.value.toFixed(2)) : '—' }}<small v-if="other >= 0 && row.own?.value != null && row.other?.value != null"> ({{ Number((row.own.value - row.other.value).toFixed(2)) > 0 ? '+' : '' }}{{ Number((row.own.value - row.other.value).toFixed(2)) }})</small></td><td v-if="other >= 0">{{ row.other ? row.other.value === null ? '✓' : Number(row.other.value.toFixed(2)) : '—' }}</td></tr></tbody></table>
  </div>
</template>
<style scoped>
.relic-sets { display: grid; gap: 5px; }
table { width: 100%; font-size: 12px; border-collapse: collapse; } td, th { padding: 3px; border-bottom: 1px solid #53616a; text-align: left; }
</style>
