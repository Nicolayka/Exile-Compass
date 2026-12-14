<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { predecessors, trialRoute, type TrialRoom } from '../core/features/endgame';
const props = defineProps<{ rooms: TrialRoom[]; t: (key: string) => string }>();
const current = ref(0), target = ref<number>();
const avoided = ref<number[]>([]);
watch(() => props.rooms, () => { current.value = 0; target.value = props.rooms.at(-1)?.id; avoided.value = []; }, { immediate: true });
const available = computed(() => props.rooms.map(room => ({ ...room, from: predecessors(room).map(id => id === current.value ? 0 : id).join(', '), blocked: room.blocked || avoided.value.includes(room.id) || room.id <= current.value })));
const route = computed(() => target.value ? trialRoute(available.value, target.value).route?.ids ?? [] : []);
const positions = computed(() => {
  const depths = new Map<number, number>([[0, -1]]);
  for (const room of [...props.rooms].sort((a, b) => a.id - b.id)) depths.set(room.id, 1 + Math.max(...predecessors(room).map(id => depths.get(id) ?? -1)));
  const columns = new Map<number, number>();
  return props.rooms.map(room => {
    const col = depths.get(room.id)!;
    const row = columns.get(col) ?? 0; columns.set(col, row + 1);
    return { ...room, x: 28 + col * 68, y: 25 + row * 48 };
  });
});
const width = computed(() => Math.max(140, ...positions.value.map(room => room.x + 30)));
const height = computed(() => Math.max(80, ...positions.value.map(room => room.y + 25)));
const links = computed(() => positions.value.flatMap(room => predecessors(room).flatMap(id => {
  const from = positions.value.find(item => item.id === id); return from ? [{ from, to: room }] : [];
})));
</script>
<template>
  <div class="trial-live">
    <p class="muted">{{ t('trialLive.help') }}</p>
    <svg :viewBox="'0 0 ' + width + ' ' + height" role="img" :aria-label="t('endgame.trial.title')">
      <line v-for="link in links" :key="link.from.id + '-' + link.to.id" :x1="link.from.x" :y1="link.from.y" :x2="link.to.x" :y2="link.to.y" :stroke="route.includes(link.to.id) && (route.includes(link.from.id) || current === link.from.id) ? '#91d7a2' : '#59616b'" />
      <g v-for="room in positions" :key="room.id" :transform="'translate(' + room.x + ' ' + room.y + ')'">
        <circle r="15" :fill="avoided.includes(room.id) || room.blocked ? '#803e3e' : current === room.id ? '#856f32' : route.includes(room.id) ? '#326045' : '#25303b'" stroke="#c3b282" />
        <text text-anchor="middle" dominant-baseline="central" fill="white">{{ room.id }}</text>
      </g>
    </svg>
    <div v-for="room in rooms" :key="room.id" class="trial-live-row">
      <span>{{ room.id }} {{ room.name }}</span>
      <button :aria-pressed="target === room.id" @click="target = room.id">{{ t('trialLive.target') }}</button>
      <button :aria-pressed="current === room.id" @click="current = current === room.id ? 0 : room.id">{{ t('trialLive.passed') }}</button>
      <button :aria-pressed="avoided.includes(room.id)" @click="avoided = avoided.includes(room.id) ? avoided.filter(id => id !== room.id) : [...avoided, room.id]">{{ t('trialLive.avoid') }}</button>
    </div>
    <p>{{ route.length ? route.join(' → ') : t('endgame.trial.unreachable') }}</p>
  </div>
</template>
<style scoped>
svg { width: 100%; max-height: 200px; } text { font-size: 12px; }
.trial-live-row { display: flex; gap: 3px; align-items: center; margin: 2px 0; } .trial-live-row span { flex: 1; } button { font-size: 10px; padding: 2px 4px; } button[aria-pressed=true] { border-color: #dfc384; background: #574e35; }
</style>
