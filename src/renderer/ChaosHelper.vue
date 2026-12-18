<script setup lang="ts">
import {chaosSummary,chaosFamily} from '../core/features/chaos-summary';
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
const summary=computed(()=>chaosSummary(selected.value));
function summaryValue(row:import('../core/features/chaos-summary').ChaosTotal){if(row.mode==='blocked')return props.t('chaos.summary.mode.blocked');const value=new Intl.NumberFormat(props.languageIndex===0?'ru':'en',{maximumFractionDigits:2}).format(Math.abs(row.value));return row.mode==='points'?(row.value<0?'−':'+')+value+' '+props.t('chaos.summary.points'):value+'% '+props.t('chaos.summary.mode.'+row.mode);}
const cumulativeRisks=computed(()=>combinedRisks(selected.value.flatMap(id=>[...chaosModifiers[id].description]),props.combinations??[]));
const candidateRisks=(id:ChaosId)=>combinedRisks([...selected.value,id].flatMap(key=>[...chaosModifiers[key].description]),props.combinations??[]);
const entries = computed(() => (offered.value.length ? offered.value : chaosIds).filter(id => !selected.value.includes(id)).filter(id =>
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
  const previous=selected.value.findIndex(entry=>chaosFamily(entry)===chaosFamily(id));if(previous>=0)selected.value.splice(previous,1,id);else selected.value.push(id);room.value++; offered.value = []; search.value = '';
}
</script>
<template>
  <div class="chaos-helper">
    <div class="row"><MechanicHelp topic="chaos" :t="t" /><strong>{{ t('chaos.room') }} {{ room }}</strong><InfoTip :text="t('chaos.help')" :label="t('chaos.about')"/><button :disabled="busy" @click="scan">{{ t('chaos.scan') }}</button><button @click="selected = []; offered = []; room = 1">{{ t('chaos.reset') }}</button></div>
    <p v-if="status" role="status">{{ t(status) }}</p>
    <input v-model="search" type="search" :placeholder="t('chaos.search')" @pointerdown="$emit('inputFocus', true)" @blur="$emit('inputFocus', false)" />
    <div class="chaos-options">
      <details v-for="id in entries" :key="id" :class="{ 'chaos-danger': chaosRisk(id, rules).length }">
        <summary>{{ chaosModifiers[id].name[languageIndex] }}<span v-if="chaosRisk(id,rules).length"> ⚠</span></summary>
        <p>{{ chaosModifiers[id].description[languageIndex] }}</p><p v-for="risk in candidateRisks(id)" :key="risk.name" class="chaos-danger">⚠ {{risk.name}}</p>
        <button @click="choose(id)">{{ t('chaos.choose') }}</button>
      </details>
      <p v-if="!entries.length" class="muted">{{t('chaos.noOptions')}}</p>
    </div>
    <p v-for="risk in cumulativeRisks" :key="risk.name" class="chaos-danger">⚠ {{risk.name}}<small v-for="line in risk.lines" :key="line"> · {{line}}</small></p><strong>{{ t('chaos.selected') }} · {{selected.length}}</strong>
    <div class="chaos-selected-list"><span v-for="(id,index) in selected" :key="id" class="chaos-selected-entry" :class="{ 'chaos-danger': chaosRisk(id,rules).length }" :title="chaosModifiers[id].description[languageIndex]"><span>{{ chaosModifiers[id].name[languageIndex] }}</span><button type="button" :title="t('chaos.remove')" :aria-label="t('chaos.remove')+' — '+chaosModifiers[id].name[languageIndex]" @click="selected.splice(index,1)">×</button></span><span v-if="!selected.length" class="muted">{{t('chaos.selectedEmpty')}}</span></div>
    <div v-if="selected.length" class="chaos-summary"><strong>{{t('chaos.summary.title')}}</strong><InfoTip :text="t('chaos.summary.help')" :label="t('chaos.summary.title')"/><dl v-if="summary.totals.length"><div v-for="row in summary.totals" :key="row.key"><dt>{{t('chaos.summary.'+row.key)}}</dt><dd>{{summaryValue(row)}}</dd></div></dl><p v-if="summary.upgrades" class="chaos-danger">{{t('chaos.summary.upgrades')}}</p><details v-if="summary.other.length" class="description-spoiler"><summary>{{t('chaos.summary.other')}} · {{summary.other.length}}</summary><div class="description-spoiler-body"><p v-for="id in summary.other" :key="id"><strong>{{chaosModifiers[id].name[languageIndex]}}</strong> — {{chaosModifiers[id].description[languageIndex]}}</p></div></details></div>
    <details><summary>{{ t('chaos.bosses') }}</summary><p>{{ t('chaos.bossHelp') }}</p></details>
  </div>
</template>
<style scoped>
.chaos-helper { display: grid; grid-template-columns: minmax(0, 1fr); min-width: 0; max-width: 100%; gap: 2px; font-size: 11px; overflow-wrap: anywhere; }
.chaos-helper > * { min-width: 0; }
.chaos-options { max-height: 160px; overflow: auto; }
.chaos-options details { padding: 1px 0; border-bottom: 1px solid #63717a; } summary { cursor: pointer; } button { padding: 2px 5px; font-size: 11px; }
.chaos-danger { color: #ffa096; } input { min-width: 0; width: 100%; min-height: 19px; height: 19px; padding: 1px 4px; font-size: 11px; }
.chaos-helper .row { gap: 3px; margin: 0; flex-wrap: wrap; }
.chaos-helper p { margin: 2px 0; }
.chaos-helper button { min-height: 18px; padding: 1px 4px; font-size: 10px; }
.chaos-helper summary { line-height: 1.2; }
.chaos-selected-list{display:flex;flex-wrap:wrap;gap:4px;max-height:100px;overflow:auto;align-content:start}.chaos-selected-entry{display:inline-flex;align-items:center;gap:4px;max-width:100%;padding:1px 3px 1px 5px;border:1px solid var(--control-border);border-radius:3px;background:var(--control-surface);line-height:1.2}.chaos-selected-entry>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.chaos-helper .chaos-selected-entry button{width:16px;height:16px;min-height:16px;padding:0;flex-shrink:0;line-height:1}.chaos-summary{margin-top:5px;padding-top:5px;border-top:1px solid var(--control-border)}.chaos-summary>strong{margin-right:5px}.chaos-summary dl{display:block;margin:4px 0;min-width:0}.chaos-summary dl>div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start;gap:8px;padding:2px 0;border-bottom:1px solid #87909a22}.chaos-summary dt{min-width:0}.chaos-summary dd{min-width:0;margin:0;white-space:normal;overflow-wrap:anywhere;text-align:right;color:#ffa096}.chaos-summary .description-spoiler{margin-top:4px}</style>
