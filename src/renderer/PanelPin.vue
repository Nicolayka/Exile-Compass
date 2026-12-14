<script setup lang="ts">
import { useId } from 'vue';

defineProps<{ pinned: boolean; label: string }>();
defineEmits<{ toggle: [] }>();
const tooltipId = useId();
</script>

<template>
  <button
    type="button" class="panel-pin" :aria-pressed="pinned" :aria-label="label"
    :aria-describedby="tooltipId" @pointerdown.stop @click="$emit('toggle')"
  >
    <span class="pin-icon" aria-hidden="true"></span>
    <span :id="tooltipId" class="pin-tooltip" role="tooltip">{{ label }}</span>
  </button>
</template>

<style scoped>
.panel-pin {
  position: relative;
  display: inline-grid;
  place-items: center;
  min-width: 24px;
  min-height: 22px;
  color: #a4b2bd;
}
.panel-pin[aria-pressed="true"] { color: #e2c998; border-color: currentColor; }
.pin-icon {
  width: 14px;
  height: 14px;
  background: currentColor;
  clip-path: polygon(25% 7%, 75% 7%, 75% 20%, 63% 20%, 63% 47%, 82% 61%, 82% 72%, 56% 72%, 50% 100%, 44% 72%, 18% 72%, 18% 61%, 37% 47%, 37% 20%, 25% 20%);
  transform: rotate(38deg);
}
.panel-pin[aria-pressed="true"] .pin-icon { transform: none; }
.pin-tooltip {
  position: absolute;
  z-index: 1;
  top: calc(100% + 4px);
  right: 0;
  padding: 3px 6px;
  color: #e5e9ef;
  background: #10151d;
  border: 1px solid #53616a;
  border-radius: 3px;
  white-space: nowrap;
  pointer-events: none;
  visibility: hidden;
}
.panel-pin:hover .pin-tooltip, .panel-pin:focus-visible .pin-tooltip { visibility: visible; }
</style>
