<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { campaignGuide } from '../core/features/area-guide';
import { campaignActs, campaignRewards, type CampaignAct, type CampaignRewardStatus } from '../core/features/campaign-rewards';
import type { Lang } from '../shared/types';

const props = defineProps<{
  language: Lang;
  t: (key: string, vars?: Record<string, string | number>) => string;
}>();
const status = ref<CampaignRewardStatus>();
const filter = ref<'all' | 'current' | CampaignAct>('all');
const unconfirmedOnly = ref(false);
const languageIndex = computed(() => props.language === 'ru' ? 0 : 1);
const confirmed = computed(() => new Set(status.value?.confirmed));
const selectedAct = computed(() => filter.value === 'current' ? status.value?.currentAct : filter.value);
const groups = computed(() => campaignActs.filter(act => selectedAct.value === 'all' || act === selectedAct.value)
  .map(act => ({
    act,
    entries: campaignRewards.filter(entry => entry.act === act && (!unconfirmedOnly.value || !confirmed.value.has(entry.id))),
  })).filter(group => group.entries.length));

let timer: ReturnType<typeof setTimeout>;
let stopped = false;
async function refresh() {
  try {
    const result = await window.marketRitual.campaignRewards();
    if (!stopped) status.value = result;
  } catch {
    status.value = undefined;
  } finally {
    if (!stopped) timer = setTimeout(refresh, 2000);
  }
}
onMounted(() => { if (typeof window.marketRitual.campaignRewards === 'function') void refresh(); });
onUnmounted(() => { stopped = true; clearTimeout(timer); });
</script>

<template>
  <h2>{{ t('campaignRewards.title') }}</h2>
  <p class="status">{{ t('campaignRewards.hint') }}</p>
  <label>
    {{ t('campaignRewards.filter') }}
    <select v-model="filter">
      <option value="all">{{ t('campaignRewards.all') }}</option>
      <option value="current">{{ t('campaignRewards.currentAct') }}</option>
      <option v-for="act in campaignActs" :key="act" :value="act">{{ t('campaignRewards.act', { act }) }}</option>
    </select>
  </label>
  <label class="check">
    <input v-model="unconfirmedOnly" type="checkbox" />{{ t('campaignRewards.unconfirmedOnly') }}
  </label>
  <p v-if="!groups.length" class="status">
    {{ t(filter === 'current' && !selectedAct ? 'campaignRewards.unknownAct' : 'campaignRewards.empty') }}
  </p>
  <div v-for="{ act, entries } in groups" :key="act" class="reward-group">
    <h3>{{ t('campaignRewards.act', { act }) }}</h3>
    <ul class="reward-list">
      <li v-for="entry in entries" :key="entry.id">
        <strong>{{ entry.reward[languageIndex] }}</strong>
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
.reward-group h3 { margin: 0.8rem 0 0.25rem; }
.reward-list { list-style: none; padding: 0; margin: 0; }
.reward-list li { padding: 0.45rem 0; border-top: 1px solid rgb(128 150 178 / 25%); }
.reward-list p, .reward-list .status { margin: 0.15rem 0 0; }
.reward-list small { margin-inline-start: 0.45rem; }
.reward-confirmed { color: #96dfb0; }
</style>
