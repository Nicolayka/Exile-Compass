<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { campaignGuide } from '../core/features/area-guide';
import { campaignActs, campaignRewards, type CampaignAct, type CampaignRewardStatus } from '../core/features/campaign-rewards';
import type { Lang } from '../shared/types';

const props = defineProps<{
  language: Lang;
  t: (key: string, vars?: Record<string, string | number>) => string;
}>();
const api=window.marketRitual;
const status = ref<CampaignRewardStatus>();
const selectedList=ref<'pending'|'confirmed'>('pending'),changing=ref(false),error=ref('');let revision=0;
async function confirmReward(id:string,received:boolean){if(changing.value||!status.value?.context||!api.confirmCampaignReward)return;const request=++revision;changing.value=true;error.value='';try{const result=await api.confirmCampaignReward(id,received,status.value.context);if(!stopped&&request===revision)status.value=result;}catch{if(!stopped)error.value='campaignRewards.saveError';}finally{changing.value=false;}}
const filter = ref<'all' | 'current' | CampaignAct>('all');
const languageIndex = computed(() => props.language === 'ru' ? 0 : 1);
const confirmed = computed(() => new Set(status.value?.confirmed));
const selectedAct = computed(() => filter.value === 'current' ? status.value?.currentAct : filter.value);
const selectedEntries=computed(()=>campaignRewards.filter(entry=>selectedAct.value==='all'||entry.act===selectedAct.value));
const pendingCount=computed(()=>selectedEntries.value.filter(entry=>!confirmed.value.has(entry.id)).length);
const confirmedCount=computed(()=>selectedEntries.value.filter(entry=>confirmed.value.has(entry.id)).length);
const groups = computed(() => campaignActs.filter(act => selectedAct.value === 'all' || act === selectedAct.value)
  .map(act => ({
    act,
    entries: campaignRewards.filter(entry => entry.act === act && (selectedList.value==='confirmed'?confirmed.value.has(entry.id):!confirmed.value.has(entry.id))),
  })).filter(group => group.entries.length));

let timer: ReturnType<typeof setTimeout>;
let stopped = false;
async function refresh() {
  const request=revision;
  try {
    const result = await window.marketRitual.campaignRewards();
    if (!stopped&&request===revision) status.value = result;
  } catch {
    if(!stopped&&request===revision)error.value='campaignRewards.loadError';
  } finally {
    if (!stopped) timer = setTimeout(refresh, 2000);
  }
}
onMounted(() => { if (typeof window.marketRitual.campaignRewards === 'function') void refresh(); });
onUnmounted(() => { stopped = true; clearTimeout(timer); });
</script>

<template>
  <p class="status">{{ t('campaignRewards.hint') }}</p>
  <label>
    {{ t('campaignRewards.filter') }}
    <select v-model="filter">
      <option value="all">{{ t('campaignRewards.all') }}</option>
      <option value="current">{{ t('campaignRewards.currentAct') }}</option>
      <option v-for="act in campaignActs" :key="act" :value="act">{{ t('campaignRewards.act', { act }) }}</option>
    </select>
  </label>
  <p class="status">{{status?.character?t('campaignRewards.character',{name:status.character}):t('campaignRewards.profileScope')}}</p>
  <div class="reward-tabs" role="tablist" :aria-label="t('campaignRewards.title')"><button type="button" role="tab" :aria-selected="selectedList==='pending'" :class="{selected:selectedList==='pending'}" @click="selectedList='pending'">{{t('campaignRewards.pendingList')}} · {{pendingCount}}</button><button type="button" role="tab" :aria-selected="selectedList==='confirmed'" :class="{selected:selectedList==='confirmed'}" @click="selectedList='confirmed'">{{t('campaignRewards.confirmedList')}} · {{confirmedCount}}</button></div>
  <p v-if="error" class="status warn" role="alert">{{t(error)}}</p>
  <p v-if="!groups.length" class="status">
    {{ t(filter === 'current' && !selectedAct ? 'campaignRewards.unknownAct' : selectedList==='confirmed'?'campaignRewards.confirmedEmpty':'campaignRewards.pendingEmpty') }}
  </p>
  <div v-for="{ act, entries } in groups" :key="act" class="reward-group">
    <h3>{{ t('campaignRewards.act', { act }) }}</h3>
    <ul class="reward-list">
      <li v-for="entry in entries" :key="entry.id" :data-reward="entry.id">
        <div class="reward-heading"><strong>{{ entry.reward[languageIndex] }}</strong><button type="button" :disabled="changing||!status?.context||!api.confirmCampaignReward" :title="t(confirmed.has(entry.id)?'campaignRewards.undo':'campaignRewards.confirmAction')" @click="confirmReward(entry.id,!confirmed.has(entry.id))">{{t(confirmed.has(entry.id)?'campaignRewards.markUnreceived':'campaignRewards.confirmAction')}}</button></div>
        <small v-if="confirmed.has(entry.id)" class="reward-confirmed">{{ t('campaignRewards.confirmed') }}</small>
        <div class="status">
          {{ campaignGuide[entry.area]?.title[languageIndex] }}
          <small v-if="status?.currentArea === entry.area">{{ t('campaignRewards.here') }}</small>
        </div>
        <p>{{ (entry.objective ?? campaignGuide[entry.area]?.optional)?.[languageIndex] }}</p>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.reward-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.reward-tabs .selected{border-color:var(--control-gold);background:var(--control-selected)}.reward-heading{display:flex;align-items:center;justify-content:space-between;gap:8px}.reward-heading strong{min-width:0}.reward-heading button{flex-shrink:0;padding:3px 7px;min-height:26px;font-size:11px}.reward-group h3 { margin: 0.8rem 0 0.25rem; }
.reward-list { list-style: none; padding: 0; margin: 0; }
.reward-list li { padding: 0.45rem 0; border-top: 1px solid rgb(128 150 178 / 25%); }
.reward-list p, .reward-list .status { margin: 0.15rem 0 0; }
.reward-list small { margin-inline-start: 0.45rem; }
.reward-confirmed { color: #96dfb0; }
</style>
