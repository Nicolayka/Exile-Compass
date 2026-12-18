<script setup lang="ts">
import { computed } from 'vue';
import type { TrialRoom } from '../core/features/endgame';
import { trialProjectionModel, type TrialLiveState } from '../core/features/trial-projection';
const props = defineProps<{rooms:TrialRoom[];state:TrialLiveState;viewport:{width:number;height:number}}>();
const model = computed(() => trialProjectionModel(props.rooms, props.state, props.viewport));
</script>
<template>
 <svg class="trial-projection" :viewBox="`0 0 ${viewport.width} ${viewport.height}`" preserveAspectRatio="none" :style="{opacity:state.opacity/100}" aria-hidden="true">
  <line v-for="link in model.links" :key="link.from.id+'-'+link.to.id" :x1="link.from.x" :y1="link.from.y" :x2="link.to.x" :y2="link.to.y" :class="{route:link.route}"/>
  <g v-for="room in model.rooms" :key="room.id" :class="room.tone" :transform="`translate(${room.x} ${room.y})`">
   <circle :r="room.radius"/><text v-if="state.labels" text-anchor="middle" dominant-baseline="central">{{room.id}}</text>
  </g>
 </svg>
</template>
<style scoped>
.trial-projection{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;user-select:none}
line{stroke:#aab6bd;stroke-width:2;stroke-opacity:.55;vector-effect:non-scaling-stroke}line.route{stroke:#71dda0;stroke-width:3;stroke-opacity:1}
g{color:#c1cbd2}circle{fill:rgb(8 12 16 / .12);stroke:currentColor;stroke-width:3;vector-effect:non-scaling-stroke}
.good{color:#71dda0}.danger{color:#f18a83}.avoid{color:#f18a83}.avoid circle{stroke-dasharray:5 3}.passed{color:#8f9b9f;opacity:.5}.current{color:#f3ce76}.target{color:#83baff}.target circle,.current circle{stroke-width:4}
text{font-size:11px;font-weight:600;fill:currentColor;paint-order:stroke;stroke:#0b0f12;stroke-width:3px;stroke-linejoin:round}
</style>
