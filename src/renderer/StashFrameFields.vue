<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import type { StashAnchor } from '../core/features/stash/highlight';
import { anchorFromFrame, frameFromAnchor, initialStashFrame, type GridKind } from '../core/features/stash/frame-editor';
import type { Rect, Size } from '../shared/types';
const props = defineProps<{ modelValue: StashAnchor; kind: GridKind; size: Size | null; label: string; t: (key: string) => string }>();
const emit = defineEmits<{ 'update:modelValue': [anchor: StashAnchor]; preview: [anchor: StashAnchor | null]; edit: [anchor: StashAnchor] }>();
const rect = reactive<Rect>({ x: 0, y: 0, width: 0, height: 0 });
watch(() => [props.modelValue, props.kind, props.size?.width, props.size?.height], () => {
  if (props.size) Object.assign(rect, frameFromAnchor(props.modelValue, props.kind, props.size));
}, { immediate: true, deep: true });
const anchor = computed(() => props.size ? anchorFromFrame(rect, props.kind, props.size) : null);
function numberChanged(key: keyof Rect, event: Event): void {
  rect[key] = (event.target as HTMLInputElement).valueAsNumber;
  if (props.size) {
    const cells = props.kind === 'quad' ? 24 : 12;
    emit('update:modelValue', { originX: rect.x / props.size.width, originY: rect.y / props.size.height, cellWidth: rect.width / cells / props.size.width, cellHeight: rect.height / cells / props.size.height });
  }
  if (!anchor.value) emit('preview', null);
}
function edit(): void {
  if (!props.size) return;
  const start = anchor.value ?? anchorFromFrame(initialStashFrame(props.size), props.kind, props.size);
  if (start) emit('edit', start);
}
</script>
<template>
  <div class="stash-frame-fields">
    <div class="grid4">
      <label v-for="(key, index) in (['x', 'y', 'width', 'height'] as const)" :key="key">{{ t(['settings.x', 'settings.y', 'settings.width', 'settings.height'][index]!) }}<input :data-frame-field="key" :value="Number.isFinite(rect[key]) ? Math.round(rect[key] * 100) / 100 : ''" type="number" min="0" step="1" :disabled="!size" @input="numberChanged(key, $event)" /></label>
    </div>
    <p class="status">{{ t('stashFrame.numericHint') }}</p>
    <p v-if="!size" class="status warn">{{ t('stashFrame.noWindow') }}</p>
    <p v-else-if="!anchor" class="status warn">{{ t('stashFrame.invalid') }}</p>
    <div class="buttons">
      <button :disabled="!anchor" @click="emit('preview', anchor)">{{ t('stashFrame.show') }}</button>
      <button @click="emit('preview', null)">{{ t('stashFrame.hide') }}</button>
      <button :disabled="!size" @click="edit">{{ t('stashFrame.edit') }}</button>
    </div>
  </div>
</template>
