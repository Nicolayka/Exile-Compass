<script setup lang="ts">
import { computed } from 'vue';
import type { GameSnapshot } from '../shared/ipc';
const props = defineProps<{ snapshot: GameSnapshot | null; t: (key: string, vars?: Record<string, string | number>) => string }>();
const rows = computed(() => {
  const rows: Array<[string, string]> = [];
  const snapshot = props.snapshot;
  if (!snapshot) return rows;
  const bounds = snapshot.gameWindow;
  if (bounds) {
    rows.push([props.t('settings.gameClientArea'), `${bounds.width} × ${bounds.height}`]);
    rows.push([props.t('settings.gamePosition'), `${bounds.x}, ${bounds.y}`]);
  }
  rows.push([props.t('settings.windowSource'), props.t('window.' + snapshot.windowState.source)]);
  const config = snapshot.config;
  if (config?.resolution) rows.push([props.t('row.resolution'), `${config.resolution.width} × ${config.resolution.height}`]);
  if (config?.windowMode) rows.push([props.t('row.windowMode'), props.t('mode.' + config.windowMode)]);
  if (config?.rendererType) rows.push([props.t('row.renderer'), config.rendererType]);
  if (config) {
    rows.push([props.t('row.language'), config.language]);
    rows.push([props.t('row.chatLanguage'), config.chatLanguage]);
    rows.push([props.t('row.itemNames'), config.englishItemNames ? props.t('itemNames.english') : props.t('itemNames.game', { language: config.language })]);
    if (config.framerateLimit !== null) rows.push([props.t('row.framerateLimit'), String(config.framerateLimit)]);
    rows.push([props.t('row.stashZoom'), `${config.stashZoom.divination ?? '—'} / ${config.stashZoom.unique ?? '—'}`]);
  }
  return rows;
});
</script>

<template>
  <div class="game-info">
    <p v-if="!snapshot" class="status">{{ t('settings.loading') }}</p>
    <template v-else>
      <p class="status" :class="snapshot.gameFound ? 'ok' : 'warn'">{{ snapshot.gameFound ? t('status.gameFound', { path: snapshot.installDir ?? '' }) : t('status.gameMissing') }}</p>
      <dl class="game-info-rows"><template v-for="[label, value] in rows" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></template></dl>
      <p v-if="!snapshot.gameFiles.readConfig" class="status">{{ t('settings.gameConfigOff') }}</p>
      <p class="status">{{ t('settings.configPath') }}: {{ snapshot.configPath ?? '—' }}</p>
      <p class="status">{{ t('settings.clientLog') }}: {{ snapshot.clientLogName ?? '—' }}</p>
      <p v-if="snapshot.profileDir" class="status" :class="{ warn: !snapshot.profileInGame }">{{ t('settings.profileDir') }} · {{ snapshot.profileDir }}</p>
      <ul v-if="snapshot.problems.length" class="settings-problems"><li v-for="problem in snapshot.problems" :key="problem">{{ problem }}</li></ul>
    </template>
  </div>
</template>
