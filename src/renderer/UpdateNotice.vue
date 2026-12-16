<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import type { UpdateState } from '../core/features/updates/github-releases';
const props = defineProps<{ compact?: boolean; overlay?: boolean; t: (key: string, vars?: Record<string, string | number>) => string }>();
const emit = defineEmits<{ visibility: [visible: boolean] }>();
const api = window.marketRitual;
const state = ref<UpdateState | null>(null), checking = ref(false), openError = ref(false);
const dismissed = ref(''); let alive = true;
const visible = computed(() => !props.compact || state.value?.status === 'available' && dismissed.value !== state.value.latestVersion);
watch(visible, value => { emit('visibility', value); if (!value && props.overlay) void api.setInteractive(false); }, { immediate: true });
async function check(): Promise<void> {
  if (checking.value || !api.checkUpdates) return;
  checking.value = true;
  try { state.value = await api.checkUpdates(); }
  catch { state.value = { status:'error', currentVersion:state.value?.currentVersion ?? '' }; }
  finally { checking.value = false; }
}
async function download(): Promise<void> { openError.value = false; try { await api.openUpdate(); } catch { openError.value = true; } }
onMounted(async () => {
  if (!api.updates) return;
  api.onUpdateAvailable?.(next => { if (alive) state.value = next; });
  try { const initial = await api.updates(); if (alive && (!state.value || (initial.checkedAt ?? 0) >= (state.value.checkedAt ?? 0))) state.value = initial; } catch { /* Manual check remains available. */ }
});
onBeforeUnmount(() => { alive = false; emit('visibility', false); if (props.overlay) void api.setInteractive(false); });
</script>
<template>
  <section v-if="visible" class="update-notice" :class="overlay ? 'update-notice--overlay' : 'settings-group update-notice--settings'" :aria-label="t('updates.title')" @mouseenter="overlay && api.setInteractive(true)" @mouseleave="overlay && api.setInteractive(false)">
    <header><strong>{{ t(state?.status === 'available' ? 'updates.available' : 'updates.title', { version: state?.latestVersion ?? '' }) }}</strong></header>
    <p v-if="state?.status === 'available'" class="tool-description">{{ t('updates.hint') }}</p>
    <p v-else-if="!compact" class="status">{{ t(checking ? 'updates.checking' : state?.status === 'error' ? 'updates.error' : state?.status === 'unavailable' ? 'updates.unavailable' : state?.status === 'current' ? 'updates.current' : 'updates.idle') }}</p>
    <div class="buttons update-actions">
      <button v-if="state?.status === 'available'" @click="download">{{ t('updates.download') }}</button>
      <button v-if="!compact" :disabled="checking" @click="check">{{ t('updates.check') }}</button>
      <button v-else @click="dismissed = state?.latestVersion ?? ''">{{ t('updates.later') }}</button>
    </div>
    <p v-if="openError" class="status warn">{{ t('updates.openFailed') }}</p>
  </section>
</template>
