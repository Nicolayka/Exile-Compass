<script setup lang="ts">
import RelicSets from './RelicSets.vue';
import SekhemaRelics from './SekhemaRelics.vue';
import TrialFloorScanner from './TrialFloorScanner.vue';
import { computed, ref } from 'vue';
import { predecessors, trialRoute, type EndgameSettings, type TrialRoom } from '../core/features/endgame';

defineProps<{ t: (key: string, vars?: Record<string, string | number>) => string }>();
const windowApi = window.marketRitual;
const model = defineModel<EndgameSettings>({ required: true });
const relics = computed({ get: () => model.value.relics ?? [], set: value => { model.value.relics = value; } });
const sets = computed({ get: () => model.value.relicSets ?? [], set: value => { model.value.relicSets = value; } });
const destination = ref<number>();
const target = computed(() => model.value.trialRooms.some(room => room.id === destination.value)
  ? destination.value! : model.value.trialRooms.at(-1)?.id);
const plan = computed(() => target.value === undefined ? null : trialRoute(model.value.trialRooms, target.value));

function addRoom() {
  const rooms = model.value.trialRooms;
  const previous = rooms.at(-1)?.id ?? 0;
  rooms.push({ id: previous + 1, from: String(previous), name: '', risk: 0, reward: 0, blocked: false });
}

function removeRoom(room: TrialRoom) {
  model.value.trialRooms = model.value.trialRooms.filter(entry => entry.id !== room.id);
  for (const entry of model.value.trialRooms) {
    const links = predecessors(entry);
    if (links.includes(room.id)) {
      entry.from = links.filter(id => id !== room.id).join(', ') || '?';
    }
  }
}
</script>

<template>
  <details class="settings-group">
    <summary data-module-section="waystone">{{ t('endgame.waystone.title') }}</summary>
    <div class="campaign-settings-body waystone-settings">
      <p class="muted">{{ t('endgame.waystone.help') }}</p>
      <textarea v-model="model.waystoneRules" :aria-label="t('endgame.waystone.rules')" maxlength="4000" rows="4" :placeholder="t('endgame.waystone.example')" />
    </div>
  </details>
  <details class="settings-group">
    <summary>{{ t('atlas.title') }}</summary>
    <div class="campaign-settings-body">
      <label class="check"><input v-model="model.atlasEnabled" type="checkbox" />{{ t('atlas.enable') }}</label>
      <p class="muted">{{ t('atlas.help') }}</p>
    </div>
  </details>
  <details class="sekhema-group settings-group">
    <summary>{{ t('endgame.sekhema') }}</summary>
    <div class="campaign-settings-body">
      <details class="settings-group">
        <summary>{{ t('endgame.trial.title') }}</summary>
        <div class="campaign-settings-body">
          <TrialFloorScanner v-model:calibration="model.trialCalibration" :t="t" :has-plan="model.trialRooms.length > 0"
            @apply="model.trialRooms = $event; destination = undefined" />
          <button :disabled="!model.trialRooms.length || plan?.invalidRoom !== undefined" @click="windowApi.showTrialPlan?.(JSON.parse(JSON.stringify(model.trialRooms)))">{{ t('trialLive.open') }}</button>
          <p class="muted">{{ t('endgame.trial.help') }}</p>
          <fieldset v-for="room in model.trialRooms" :key="room.id" class="trial-room">
            <legend>{{ t('endgame.trial.room', { id: room.id }) }}</legend>
            <label>{{ t('endgame.trial.name') }}<input v-model="room.name" maxlength="80" /></label>
            <label>{{ t('endgame.trial.from') }}<input v-model="room.from" maxlength="120" placeholder="0" /></label>
            <label>{{ t('endgame.trial.risk') }}<select v-model="room.risk"><option v-for="score in 6" :key="score" :value="score - 1">{{ score - 1 }}</option></select></label>
            <label>{{ t('endgame.trial.reward') }}<select v-model="room.reward"><option v-for="score in 6" :key="score" :value="score - 1">{{ score - 1 }}</option></select></label>
            <label class="trial-blocked"><input v-model="room.blocked" type="checkbox" />{{ t('endgame.trial.blocked') }}</label>
            <button type="button" class="trial-remove" :aria-label="t('endgame.trial.remove', { id: room.id })" @click="removeRoom(room)">×</button>
          </fieldset>
          <div class="trial-toolbar">
            <button type="button" :disabled="model.trialRooms.length >= 40" @click="addRoom">{{ t('endgame.trial.add') }}</button>
            <label v-if="model.trialRooms.length">{{ t('endgame.trial.target') }}
              <select :value="target" @change="destination = Number(($event.target as HTMLSelectElement).value)">
                <option v-for="room in model.trialRooms" :key="room.id" :value="room.id">{{ room.id }}{{ room.name ? ' · ' + room.name : '' }}</option>
              </select>
            </label>
          </div>
          <p v-if="plan?.invalidRoom !== undefined" class="status warning" role="status">{{ t('endgame.trial.invalid', { id: plan.invalidRoom }) }}</p>
          <div v-else-if="plan?.route" class="trial-result" role="status">
            <strong>{{ t('endgame.trial.route') }}</strong>
            <p>{{ plan.route.ids.map(id => { const name = model.trialRooms.find(room => room.id === id)?.name; return name ? id + ' · ' + name : id; }).join(' → ') }}</p>
            <span class="muted">{{ t('endgame.trial.totals', { risk: plan.route.risk, reward: plan.route.reward }) }}</span>
          </div>
          <p v-else-if="plan" class="status warning" role="status">{{ t('endgame.trial.unreachable') }}</p>
        </div>
      </details>
      <details class="settings-group">
        <summary>{{ t('relics.title') }}</summary>
        <div data-module-section="relics"><SekhemaRelics v-model="relics" :t="t" /></div>
        <div class="campaign-settings-body"><RelicSets v-model="sets" :relics="relics" :t="t" /></div>
      </details>
    </div>
  </details>
  <details class="settings-group">
    <summary>{{ t('chaos.title') }}</summary>
    <div class="campaign-settings-body">
      <p>{{ t('chaos.rulesHelp') }}</p>
      <textarea v-model="model.chaosRules" rows="3" maxlength="4000" :aria-label="t('chaos.rulesHelp')" />
      <button @click="windowApi.showChaos?.()">{{ t('chaos.open') }}</button>
    </div>
  </details>
  <details class="settings-group">
    <summary>{{t('ritual.title')}}</summary><div class="campaign-settings-body"><p class="tool-description">{{t('ritual.help')}}</p><button class="tool-launch-button" @click="windowApi.showUtility?.('ritual')">{{t('tools.openCraft')}}</button></div>
  </details>
</template>

<style scoped>
.waystone-settings textarea { width: 100%; resize: vertical; font: inherit; color: inherit; background: #10151b; border: 1px solid #394554; padding: 6px; border-radius: 4px; }
.trial-room { display: flex; flex-wrap: wrap; gap: 6px; align-items: end; border: 1px solid #394554; margin: 0 0 6px; }
.trial-room label { flex: 1 1 64px; margin: 0; }
.trial-room label:first-of-type { flex-basis: 135px; }
.trial-room input:not([type=checkbox]), .trial-room select { width: 100%; }
.trial-room .trial-blocked { flex: 0 0 auto; align-self: center; display: flex; align-items: center; gap: 4px; }
.trial-toolbar { display: flex; align-items: end; flex-wrap: wrap; gap: 8px; }
.trial-toolbar label { margin: 0; }
.trial-result { margin-top: 8px; border-left: 2px solid #c6a674; padding: 5px 8px; overflow-wrap: anywhere; }
.trial-result p { margin: 4px 0; }
</style>
