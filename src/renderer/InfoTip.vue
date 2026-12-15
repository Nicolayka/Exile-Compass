<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
const props = defineProps<{ text: string; label: string; warning?: boolean }>();
const id = useId();
const trigger = ref<HTMLButtonElement | null>(null), popup = ref<HTMLElement | null>(null);
const open = ref(false), pinned = ref(false), ready = ref(false);
const position = ref({ left: '0px', top: '0px', width: '320px' });
let closeTimer: ReturnType<typeof setTimeout> | undefined;
function cancelClose(): void { if (closeTimer) clearTimeout(closeTimer); closeTimer = undefined; }
function close(): void { cancelClose(); open.value = false; pinned.value = false; ready.value = false; }
async function place(): Promise<void> {
  await nextTick();
  if (!open.value || !trigger.value || !popup.value) return;
  const anchor = trigger.value.getBoundingClientRect();
  const width = Math.min(320, Math.max(1, window.innerWidth - 16));
  popup.value.style.width = width + 'px';
  const height = popup.value.getBoundingClientRect().height;
  const top = anchor.top - height - 6 >= 8 ? anchor.top - height - 6 : anchor.bottom + 6;
  position.value = { left: Math.max(8, Math.min(anchor.right - width, window.innerWidth - width - 8)) + 'px', top: Math.max(8, Math.min(top, window.innerHeight - height - 8)) + 'px', width: width + 'px' };
  ready.value = true;
}
function show(): void { cancelClose(); open.value = true; }
function leave(): void { cancelClose(); if (!pinned.value) closeTimer = setTimeout(close, 150); }
function toggle(): void { if (pinned.value) close(); else { show(); pinned.value = true; } }
function outside(event: Event): void {
  if (open.value && event.target instanceof Node && !trigger.value?.contains(event.target) && !popup.value?.contains(event.target)) close();
}
function keydown(event: KeyboardEvent): void { if (open.value && event.key === 'Escape') { close(); event.stopPropagation(); } }
watch([open, () => props.text], () => { if (open.value) void place(); });
onMounted(() => { document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', keydown); window.addEventListener('resize', place); document.addEventListener('scroll', place, true); });
onBeforeUnmount(() => { cancelClose(); document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', keydown); window.removeEventListener('resize', place); document.removeEventListener('scroll', place, true); });
</script>

<template>
  <span class="info-tip">
    <button ref="trigger" type="button" class="info-tip-button" :class="{ 'info-tip-warning': warning }" :aria-label="label" :aria-expanded="open" :aria-describedby="open ? id : undefined" @mouseenter="show" @mouseleave="leave" @focus="show" @blur="leave" @click.stop="toggle">i</button>
    <Teleport to="body">
      <div v-if="open" :id="id" ref="popup" role="tooltip" class="info-popover ornate-panel" :style="{ ...position, visibility: ready ? 'visible' : 'hidden' }" @mouseenter="cancelClose" @mouseleave="leave"><slot>{{ text }}</slot></div>
    </Teleport>
  </span>
</template>
