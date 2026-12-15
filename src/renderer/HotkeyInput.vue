<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { availableKeys, keyboardKeyId } from '../core/platform/hotkeys/key-pair';
import { acceleratorLabel, normalizeAccelerator } from '../core/platform/hotkeys';
const props = defineProps<{ modelValue: string; t: (key: string) => string }>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
const recording = ref(false), capture = ref<HTMLElement | null>(null);
const modifiers = ['Shift', 'Ctrl', 'Alt', 'Super', 'Ctrl+Shift', 'Ctrl+Alt', 'Alt+Shift', 'Ctrl+Alt+Shift'];
const keys = availableKeys.filter(key => !['Shift', 'Ctrl', 'Alt', 'Super'].includes(key));
const parts = computed(() => props.modelValue.replace('CommandOrControl', 'Ctrl').split('+'));
const modifier = computed(() => parts.value.slice(0, -1).join('+'));
const trigger = computed(() => parts.value.at(-1) || 'Space');
function choose(mod: string, key: string) { emit('update:modelValue', [mod, key].filter(Boolean).join('+')); }
async function record() { recording.value = true; await nextTick(); capture.value?.focus(); }
function down(event: KeyboardEvent) {
  event.preventDefault(); event.stopPropagation();
  if (event.repeat) return;
  const key = keyboardKeyId(event.code);
  if (!key || ['Shift', 'Ctrl', 'Alt', 'Super'].includes(key)) return;
  const value = [...(event.ctrlKey ? ['Ctrl'] : []), ...(event.altKey ? ['Alt'] : []), ...(event.shiftKey ? ['Shift'] : []), ...(event.metaKey ? ['Super'] : []), key].join('+');
  if (normalizeAccelerator(value)) { emit('update:modelValue', value); recording.value = false; }
}
</script>
<template>
  <div class="hotkey-input">
    <output>{{ modelValue ? acceleratorLabel(modelValue) : t('settings.shortcutUnassigned') }}</output>
    <div class="row">
      <label>{{ t('settings.firstKey') }}<select :value="modifier" :disabled="recording" @change="choose(($event.target as HTMLSelectElement).value, trigger)"><option value="">—</option><option v-for="mod in modifiers" :key="mod" :value="mod">{{ mod }}</option></select></label>
      <label>{{ t('settings.secondKey') }}<select :value="trigger" :disabled="recording" @change="choose(modifier, ($event.target as HTMLSelectElement).value)"><option v-for="key in keys" :key="key" :value="key">{{ key }}</option></select></label>
    </div>
    <button v-if="!recording" @click="record">{{ t('settings.recordPair') }}</button>
    <div v-else ref="capture" class="key-pair-capture" tabindex="0" @keydown="down" @keyup.prevent.stop @blur="recording = false">{{ t('settings.pressShortcut') }}</div>
  </div>
</template>
<style scoped>
.hotkey-input > .row { margin-bottom: 6px; }
</style>
