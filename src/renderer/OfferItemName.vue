<script setup lang="ts">
import { ref } from 'vue';
import { nameColorClass, type ItemTooltip as TooltipModel } from '../core/features/price-check/tooltip';
import type { Lang, Point, Size } from '../shared/types';
import ItemTooltip from './ItemTooltip.vue';

defineProps<{ item: string; player: string; tooltip?: TooltipModel; viewport: Size; language: Lang }>();
const anchor = ref<Point | null>(null);

function show(event: Event): void {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
  anchor.value = { x: box.right, y: box.top };
}
</script>

<template>
  <span class="offer-item-name" :class="nameColorClass(tooltip?.frameType ?? null)" :title="tooltip ? undefined : player"
    :tabindex="tooltip ? 0 : undefined" @pointerenter="show" @pointerleave="anchor = null" @focus="show" @blur="anchor = null">
    {{ item }}
  </span>
  <Teleport to="body">
    <ItemTooltip v-if="tooltip && anchor" class="offer-item-preview" :tooltip="tooltip"
      :x="anchor.x" :y="anchor.y" :viewport="viewport" :language="language" />
  </Teleport>
</template>
