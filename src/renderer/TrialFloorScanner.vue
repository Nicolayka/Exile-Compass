<script setup lang="ts">
import MechanicHelp from './MechanicHelp.vue';
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue';
import { calibrateFloor, floorPlan, scanTrialFloor, type FloorCalibration, type ScanPoint } from '../core/features/trial-scan';
import type { TrialRoom } from '../core/features/endgame';

const props = defineProps<{ t: (key: string, vars?: Record<string, string | number>) => string; hasPlan: boolean }>();
const emit = defineEmits<{ apply: [rooms: TrialRoom[]] }>();
const calibration = defineModel<FloorCalibration | undefined>('calibration');
const api = window.marketRitual;
const image = ref('');
const pixels = shallowRef<ImageData>();
const points = ref<ScanPoint[]>([]);
const calibrating = ref(false);
const pending = ref(false);
const screen = ref<SVGSVGElement>();
const status = ref('');
const nodes = shallowRef<ReturnType<typeof scanTrialFloor>>([]);
const direction = ref<FloorCalibration['direction']>(calibration.value?.direction ?? 'right');
const directions = ['right', 'down', 'left', 'up'] as const;
const steps = ['topLeft', 'bottomRight', 'center', 'edge', 'path'] as const;
const connections = computed(() => nodes.value.flatMap(room => room.parents.flatMap(id => {
  const parent = nodes.value.find(point => point.id === id);
  return parent ? [{ room, parent }] : [];
})));
let active = true;
onBeforeUnmount(() => { active = false; });

function detect() {
  const frame = pixels.value;
  const settings = calibration.value;
  if (!frame || !settings) return;
  nodes.value = scanTrialFloor(frame, { ...settings, direction: direction.value });
  status.value = nodes.value.length ? '' : 'endgame.scan.noRooms';
}

function beginCalibration() {
  calibrating.value = true;
  points.value = [];
  nodes.value = [];
  status.value = '';
}

async function capture() {
  if (pending.value || !api.captureTrialScreen) return;
  pending.value = true;
  status.value = 'endgame.scan.wait';
  try {
    const source = await api.captureTrialScreen();
    if (!active) return;
    if (!source) throw new Error('No image');
    const bitmap = new Image();
    bitmap.src = source;
    await bitmap.decode();
    if (!active) return;
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.naturalWidth;
    canvas.height = bitmap.naturalHeight;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    context.drawImage(bitmap, 0, 0);
    pixels.value = context.getImageData(0, 0, canvas.width, canvas.height);
    image.value = source;
    calibrating.value = false;
    points.value = [];
    if (!calibration.value || calibration.value.width !== canvas.width || calibration.value.height !== canvas.height) beginCalibration();
    else detect();
  } catch {
    if (active) status.value = 'endgame.scan.captureError';
  } finally { pending.value = false; }
}

function collect(event: MouseEvent) {
  if (!calibrating.value || !screen.value || !pixels.value || pending.value) return;
  const frame = pixels.value;
  const rect = screen.value.getBoundingClientRect();
  const x = Math.max(0, Math.min(frame.width - 1, (event.clientX - rect.x) * frame.width / rect.width));
  const y = Math.max(0, Math.min(frame.height - 1, (event.clientY - rect.y) * frame.height / rect.height));
  points.value.push({ x, y });
  if (points.value.length !== steps.length) return;
  const result = calibrateFloor(frame, points.value, direction.value);
  if (!result) {
    points.value = [];
    status.value = 'endgame.scan.calibrationError';
    return;
  }
  calibration.value = result;
  calibrating.value = false;
  detect();
}

function setDirection() {
  if (calibration.value) calibration.value = { ...calibration.value, direction: direction.value };
  if (!calibrating.value) detect();
}

function applyScan() {
  emit('apply', floorPlan(nodes.value));
  // Keep the captured map and room numbers available for checking the imported plan.
  status.value = 'endgame.scan.applied';
}
</script>

<template>
  <div v-if="api.captureTrialScreen" class="trial-scanner">
    <p class="tool-description">{{t('endgame.scan.help')}} <MechanicHelp topic="sekhema" :t="t"/></p>
    <div class="scan-actions">
      <button type="button" :disabled="pending" @click="capture">{{ t('endgame.scan.capture') }}</button>
      <button v-if="image" type="button" :disabled="pending" @click="beginCalibration">{{ t('endgame.scan.calibrate') }}</button>
      <label v-if="image">{{ t('endgame.scan.direction') }}
        <select v-model="direction" :disabled="pending" @change="setDirection">
          <option v-for="option in directions" :key="option" :value="option">{{ t('endgame.scan.' + option) }}</option>
        </select>
      </label>
    </div>
    <p v-if="status" class="muted" role="status">{{ props.t(status) }}</p>
    <p v-if="calibrating && !pending" class="scan-step">{{ t('endgame.scan.' + steps[points.length]) }}</p>
    <svg v-if="image && pixels" ref="screen" class="scan-preview" :class="{ calibrating }" :style="{ aspectRatio: pixels.width + ' / ' + pixels.height }"
      :viewBox="'0 0 ' + pixels.width + ' ' + pixels.height" :aria-label="t('endgame.scan.preview')" @click="collect">
      <image :href="image" :width="pixels.width" :height="pixels.height" />
      <line v-for="{ room, parent } in connections" :key="parent.id + '-' + room.id"
        :x1="parent.x" :y1="parent.y" :x2="room.x" :y2="room.y" stroke="#77e0ae" stroke-width="2" />
      <g v-for="room in nodes" :key="room.id" :transform="'translate(' + room.x + ' ' + room.y + ')'">
        <circle :fill="room.entry || room.parents.length ? '#1b5546' : '#9a392c'" r="10" stroke="#f4e3b4" />
        <text fill="white" text-anchor="middle" dominant-baseline="central">{{ room.id }}</text>
      </g>
      <circle v-for="(point, index) in points" :key="index" :cx="point.x" :cy="point.y" r="4" fill="#f3c161" stroke="#19130b" />
    </svg>
    <p v-if="nodes.length" class="muted">{{ t('endgame.scan.review', { count: nodes.length }) }}</p>
    <button v-if="nodes.length" type="button" :disabled="pending || status === 'endgame.scan.applied'" @click="applyScan">
      {{ t(hasPlan ? 'endgame.scan.replace' : 'endgame.scan.apply') }}
    </button>
  </div>
</template>

<style scoped>
.trial-scanner { display: grid; gap: 8px; padding: 8px; border: 1px solid #394554; border-radius: 4px; }
.scan-actions { display: flex; flex-wrap: wrap; align-items: end; gap: 6px; }
.scan-actions label { margin: 0; }
.scan-preview { display: block; width: 100%; background: #10151b; }
.scan-preview.calibrating { cursor: crosshair; }
.scan-preview text { font-size: 13px; font-family: sans-serif; font-weight: bold; }
.scan-step { color: #ebcf96; }
</style>
