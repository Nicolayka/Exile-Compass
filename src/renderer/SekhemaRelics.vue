<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { matchesRelic, readRelic, type SavedRelic } from '../core/features/sekhema-relics';

defineProps<{ t: (key: string) => string }>();
const relics = defineModel<SavedRelic[]>({ required: true });
const search = ref('');
const raw = ref('');
const status = ref('');
const busy = ref(false);
const matches = computed(() => relics.value.map((relic, index) => ({ relic, index }))
  .filter(({ relic }) => matchesRelic(relic, search.value)));
const capture = window.marketRitual.captureRelic;
let active = true;
onBeforeUnmount(() => { active = false; });

function add(text: string) {
  const relic = readRelic(text);
  if (!relic) { status.value = 'relics.invalid'; return; }
  if (relics.value.length >= 100) return;
  if (relics.value.some(entry => entry.title === relic.title && entry.mods.join('\n') === relic.mods.join('\n'))) {
    status.value = 'relics.duplicate';
    return;
  }
  relics.value = [...relics.value, relic];
  raw.value = '';
  search.value = '';
  status.value = '';
}

async function fromGame() {
  if (!capture || busy.value) return;
  busy.value = true;
  status.value = 'relics.wait';
  try {
    const text = await capture();
    if (active) add(text ?? '');
  } catch {
    if (active) status.value = 'relics.invalid';
  } finally { busy.value = false; }
}
</script>

<template>
  <div class="campaign-settings-body relics">
    <p class="tool-description">{{t('relics.help')}}</p>
    <label>{{ t('relics.search') }}<input v-model="search" type="search" /></label>
    <ul v-if="matches.length" class="relic-list">
      <li v-for="{ relic, index } in matches" :key="index">
        <header><strong>{{ relic.title }}</strong><button type="button" :aria-label="t('relics.remove') + ' ' + relic.title" @click="relics = relics.filter((_, position) => position !== index)">×</button></header>
        <div v-for="mod in relic.mods" :key="mod">{{ mod }}</div>
      </li>
    </ul>
    <p v-else class="muted">{{ t(relics.length ? 'relics.noMatches' : 'relics.empty') }}</p>
    <div v-if="relics.length < 100">
      <button v-if="capture" type="button" :disabled="busy" @click="fromGame">{{ t('relics.capture') }}</button>
      <details class="relic-paste"><summary>{{ t('relics.paste') }}</summary>
        <div class="campaign-settings-body">
          <textarea v-model="raw" :aria-label="t('relics.paste')" rows="3" maxlength="24000" />
          <button type="button" :disabled="!raw.trim() || busy" @click="add(raw)">{{ t('relics.add') }}</button>
        </div>
      </details>
    </div>
    <p v-if="status" role="status" class="muted">{{ t(status) }}</p>
  </div>
</template>

<style scoped>
.relic-list { padding: 0; margin: 0; list-style: none; }
.relic-list li { padding: 5px 0; border-top: 1px solid var(--panel-border); }
.relic-list header { display: flex; justify-content: space-between; gap: 6px; }
.relics textarea { width: 100%; color: inherit; background: #10151b; }
.relic-paste { margin-top: 6px; }
</style>
