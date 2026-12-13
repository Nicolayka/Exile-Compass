<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { highlightRequirements, type CharacterStats } from '../core/features/price-check/requirements';
import GemSockets from './GemSockets.vue';
import ItemFrameOrnament from './ItemFrameOrnament.vue';
import { nameColorClass, type ItemTooltip as TooltipModel } from '../core/features/price-check/tooltip';

const props = defineProps<{ tooltip: TooltipModel; x: number; y: number; viewport: { width: number; height: number }; language?: string; characterStats?: CharacterStats }>();
const root = ref<HTMLElement | null>(null);
const measuredHeight = ref(0);
const title = computed(() => props.tooltip.lines.filter(line => line.kind === 'name' || line.kind === 'type'));
const sections = computed(() => {
  const sections: Array<{ kind: string; affix?: 'prefix' | 'suffix' | 'implicit'; lines: TooltipModel['lines'] }> = [];
  for (const original of props.tooltip.lines) {
    const line = original.kind === 'requirement' ? { ...original, segments: highlightRequirements(original.segments ?? [{ text: original.text, tone: 'value' as const }], props.characterStats) } : original;
    if (line.kind === 'name' || line.kind === 'type') continue;
    const previous = sections[sections.length - 1];
    if (previous?.kind === line.kind && previous.affix === line.affix) previous.lines.push(line);
    else sections.push({ kind: line.kind, affix: line.affix, lines: [line] });
  }
  return sections;
});
const style = computed(() => {
  const margin = Math.min(8, props.viewport.width / 4, props.viewport.height / 4);
  const width = Math.min(500, Math.max(1, props.viewport.width - margin * 2));
  const maxHeight = Math.max(1, props.viewport.height - margin * 2);
  const estimate = title.value.length * 22 + (props.tooltip.lines.length - title.value.length) * 21 + sections.value.length * 10 + 20;
  const height = Math.min(maxHeight, Math.max(estimate, measuredHeight.value));
  const desiredX = props.x + width + 20 <= props.viewport.width ? props.x + 16 : props.x - width - 16;
  const top = Math.max(margin, Math.min(props.y, props.viewport.height - height - margin));
  return {
    left: `${Math.max(margin, Math.min(props.viewport.width - width - margin, desiredX))}px`,
    top: `${top}px`,
    width: `${width}px`, maxHeight: `${Math.min(maxHeight, props.viewport.height - top - margin)}px`,
  };
});
let observer: ResizeObserver | null = null;
onMounted(() => {
  if (!root.value) return;
  observer = new ResizeObserver(() => { if (root.value) measuredHeight.value = root.value.offsetHeight; });
  observer.observe(root.value);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <div ref="root" class="item-tooltip" tabindex="0" :class="nameColorClass(tooltip.frameType)" :style="style" role="tooltip">
    <header v-if="title.length" class="item-tooltip-header" :class="{ 'single-title': title.length === 1 }">
      <ItemFrameOrnament :variant="tooltip.frameType?.toLowerCase()" />
      <div class="item-tooltip-title"><p v-for="(line, index) in title" :key="index" class="line" :class="'line-' + line.kind">{{ line.text }}</p></div>
      <ItemFrameOrnament :variant="tooltip.frameType?.toLowerCase()" class="item-frame-ornament-right" />
      <GemSockets v-if="tooltip.frameType === 'Gem' && tooltip.sockets !== undefined" :count="tooltip.sockets" :label="language === 'en' ? 'Support sockets' : 'Гнёзда поддержки'" />
    </header>
    <div class="item-tooltip-body">
      <section v-for="(section, index) in sections" :key="index" class="item-tooltip-section" :class="['section-' + section.kind, section.affix ? 'affix-' + section.affix : '']">
        <p v-for="(line, lineIndex) in section.lines" :key="lineIndex" class="line" :class="['line-' + line.kind, line.affix ? 'affix-' + line.affix : '']">
          <template v-if="line.segments?.length"><span v-for="(segment, segmentIndex) in line.segments" :key="segmentIndex" :class="'item-text-' + segment.tone">{{ segment.text }}</span></template>
          <template v-else>{{ line.text }}</template>
        </p>
      </section>
    </div>
  </div>
</template>
