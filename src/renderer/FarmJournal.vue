<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue';
import { campaignGuide } from '../core/features/area-guide';
import type { FarmView, FarmVisit } from '../core/features/farm-journal';
import type { Lang } from '../shared/types';

const props = defineProps<{ view: FarmView; language: Lang; t: (key: string) => string }>();
const now = ref(Date.now());
let timer: ReturnType<typeof setInterval> | undefined;
onMounted(() => { timer = setInterval(() => { now.value = Date.now(); }, 1000); });
onBeforeUnmount(() => clearInterval(timer));

function areaName(visit: FarmVisit): string {
  return Object.hasOwn(campaignGuide, visit.area) ? campaignGuide[visit.area]!.title[props.language === 'ru' ? 0 : 1] : visit.area;
}
function elapsed(visit: FarmVisit): string {
  const runningSince = props.view.runningSince === undefined ? visit.startedAt : props.view.runningSince;
  const ms = visit.durationMs + (visit === props.view.current && runningSince !== null ? Math.max(0, now.value - runningSince) : 0);
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
</script>

<template>
  <div class="farm-journal-body">
    <p v-if="!view.current" class="muted">{{ t('farm.waiting') }}</p>
    <template v-else>
      <strong>{{ areaName(view.current) }} · {{ elapsed(view.current) }}</strong>
      <span v-if="view.runningSince === null" class="muted"> · {{ t('farm.paused') }}</span>
      <dl class="farm-counts">
        <dt>{{ t('farm.deaths') }}</dt><dd>{{ view.current.deaths }}</dd>
        <dt>{{ t('farm.bosses') }}</dt><dd>{{ view.current.bossConfirmations }}</dd>
        <dt>{{ t('farm.levelUps') }}</dt><dd>{{ view.current.levelUps }}</dd>
      </dl>
    </template>
    <details v-if="view.history.length">
      <summary>{{ t('farm.history') }}</summary>
      <details v-for="(visit, index) in view.history" :key="`${visit.startedAt}-${visit.area}-${index}`" class="farm-visit">
        <summary>{{ areaName(visit) }} · {{ elapsed(visit) }}</summary>
        <dl class="farm-counts">
          <dt>{{ t('farm.deaths') }}</dt><dd>{{ visit.deaths }}</dd>
          <dt>{{ t('farm.bosses') }}</dt><dd>{{ visit.bossConfirmations }}</dd>
          <dt>{{ t('farm.levelUps') }}</dt><dd>{{ visit.levelUps }}</dd>
        </dl>
      </details>
    </details>
  </div>
</template>
