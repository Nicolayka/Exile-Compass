<script setup lang="ts">
import MechanicHelp from './MechanicHelp.vue';
import {combinedRisks,type RiskCombination} from '../core/features/risk-combinations';
import InfoTip from './InfoTip.vue';
import { computed, onBeforeUnmount, ref } from 'vue';
import { chaosIds, chaosModifiers, chaosRisk, recognizedChaos, type ChaosId } from '../core/features/chaos-trial';
const props = defineProps<{ rules: string; combinations?: RiskCombination[]; languageIndex: 0 | 1; t: (key: string) => string }>();
const search = ref('');
const selected = ref<ChaosId[]>([]);
const offered = ref<ChaosId[]>([]);
const busy = ref(false);
const status = ref('');
const room = ref(1);
let active = true;
onBeforeUnmount(() => { active = false; });
const cumulativeRisks=computed(()=>combinedRisks(selected.value.flatMap(id=>[...chaosModifiers[id].description]),props.combinations??[]));
const candidateRisks=(id:ChaosId)=>combinedRisks([...selected.value,id].flatMap(key=>[...chaosModifiers[key].description]),props.combinations??[]);
const entries = computed(() => (offered.value.length ? offered.value : chaosIds).filter(id =>
  [...chaosModifiers[id].name, ...chaosModifiers[id].description].join(' ').toLowerCase().includes(search.value.toLowerCase())).sort((a,b) =>
    chaosModifiers[a].name[props.languageIndex].localeCompare(chaosModifiers[b].name[props.languageIndex])));
async function scan() {
  if (!window.marketRitual.scanChaos || busy.value) return;
  busy.value = true; status.value = 'chaos.wait';
  try {
    const lines = await window.marketRitual.scanChaos();
    if (!active) return;
    offered.value = recognizedChaos(lines);
    status.value = offered.value.length ? '' : 'chaos.noRecognition';
  } catch { if (active) status.value = 'chaos.noRecognition'; }
  finally { busy.value = false; }
}
function choose(id: ChaosId) {
  if (selected.value.includes(id)) return;
  selected.value.push(id); room.value++; offered.value = []; search.value = '';
}
</script>
<template>
  <div class="chaos-helper">
    <div class="row"><MechanicHelp topic="chaos" :t="t" /><strong>{{ t('chaos.room') }} {{ room }}</strong><button :disabled="busy" @click="scan">{{ t('chaos.scan') }}</button><button @click="selected = []; offered = []; room = 1">{{ t('chaos.reset') }}</button></div>
    <p v-if="status" role="status">{{ t(status) }}</p>
    <input v-model="search" type="search" :placeholder="t('chaos.search')" @pointerdown="$emit('inputFocus', true)" @blur="$emit('inputFocus', false)" />
    <div class="chaos-options">
      <details v-for="id in entries" :key="id" :class="{ 'chaos-danger': chaosRisk(id, rules).length }">
        <summary>{{ chaosModifiers[id].name[languageIndex] }}<span v-if="chaosRisk(id,rules).length"> ⚠</span></summary>
        <p>{{ chaosModifiers[id].description[languageIndex] }}</p><p v-for="risk in candidateRisks(id)" :key="risk.name" class="chaos-danger">⚠ {{risk.name}}</p>
        <button :disabled="selected.includes(id)" @click="choose(id)">{{ t('chaos.choose') }}</button>
      </details>
    </div>
    <p v-for="risk in cumulativeRisks" :key="risk.name" class="chaos-danger">⚠ {{risk.name}}<small v-for="line in risk.lines" :key="line"> · {{line}}</small></p><strong>{{ t('chaos.selected') }}</strong>
    <div v-for="(id,index) in selected" :key="id" :class="{ 'chaos-danger': chaosRisk(id,rules).length }">
      {{ chaosModifiers[id].name[languageIndex] }} <button @click="selected.splice(index,1)">×</button>
    </div>
    <details><summary>{{ t('chaos.bosses') }}</summary><p>{{ t('chaos.bossHelp') }}</p></details>
  </div>
</template>
<style scoped>
.chaos-helper { display: grid; gap: 2px; font-size: 11px; }
.chaos-options { max-height: 160px; overflow: auto; }
.chaos-options details { padding: 1px 0; border-bottom: 1px solid #63717a; } summary { cursor: pointer; } button { padding: 2px 5px; font-size: 11px; }
.chaos-danger { color: #ffa096; } input { min-width: 0; width: 100%; min-height: 19px; height: 19px; padding: 1px 4px; font-size: 11px; }
.chaos-helper .row { gap: 3px; margin: 0; flex-wrap: wrap; }
.chaos-helper p { margin: 2px 0; }
.chaos-helper button { min-height: 18px; padding: 1px 4px; font-size: 10px; }
.chaos-helper summary { line-height: 1.2; }
</style>
