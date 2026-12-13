<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { availableKeys, parseKeyPair, keyboardKeyId, formatKeyPair } from '../core/platform/hotkeys/key-pair';
const props = defineProps<{ modelValue: string; disabled?: boolean; t: (key: string) => string }>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
const pair = computed(() => parseKeyPair(props.modelValue) ?? ['Shift', 'E'] as const);
const recording = ref(false);
const pressed = ref<string[]>([]);
const error = ref('');
const capture = ref<HTMLElement | null>(null);
async function record(): Promise<void> {
  error.value = ''; pressed.value = []; recording.value = true;
  await nextTick(); capture.value?.focus();
}
function accept(keys: readonly string[]): boolean {
  const parsed = parseKeyPair(keys.join('+'));
  if (!parsed) { error.value = props.t('settings.pairExactlyTwo'); return false; }
  error.value = ''; emit('update:modelValue', parsed.join('+')); return true;
}
function keyDown(event: KeyboardEvent): void {
  event.preventDefault(); event.stopPropagation();
  if (event.repeat) return;
  const key = keyboardKeyId(event.code);
  if (!key) { error.value = props.t('settings.pairUnknown'); return; }
  if (!pressed.value.includes(key)) pressed.value.push(key);
  if (pressed.value.length === 2 && accept(pressed.value)) { recording.value = false; pressed.value = []; }
  else if (pressed.value.length > 2) error.value = props.t('settings.pairExactlyTwo');
}
function keyUp(event: KeyboardEvent): void { pressed.value = pressed.value.filter(key => key !== keyboardKeyId(event.code)); }
function changeKey(event: Event, index: number): void {
  const select = event.target as HTMLSelectElement;
  const keys = [...pair.value]; keys[index] = select.value;
  if (!accept(keys)) select.value = pair.value[index]!;
}
function cancel(): void { recording.value = false; pressed.value = []; }
</script>

<template>
  <div class="key-pair-input">
    <output class="key-pair-value">{{ formatKeyPair(pair) }}</output>
    <div class="row">
      <label>{{ t('settings.firstKey') }}<select :value="pair[0]" :disabled="disabled || recording" @change="changeKey($event, 0)"><option v-for="key in availableKeys" :key="key" :value="key">{{ key }}</option></select></label>
      <span class="key-pair-plus">+</span>
      <label>{{ t('settings.secondKey') }}<select :value="pair[1]" :disabled="disabled || recording" @change="changeKey($event, 1)"><option v-for="key in availableKeys" :key="key" :value="key">{{ key }}</option></select></label>
    </div>
    <button v-if="!recording" :disabled="disabled" @click="record">{{ t('settings.recordPair') }}</button>
    <div v-else ref="capture" class="key-pair-capture" tabindex="0" @keydown="keyDown" @keyup="keyUp" @blur="cancel">
      {{ t('settings.pressTwoKeys') }} <span v-if="pressed.length">{{ pressed.join(' + ') }}</span>
    </div>
    <button v-if="recording" @click="cancel">{{ t('settings.cancelRecording') }}</button>
    <p v-if="error" class="status warn" role="alert">{{ error }}</p>
  </div>
</template>
