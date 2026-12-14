<script setup lang="ts">
withDefaults(defineProps<{ variant?: string }>(), { variant: 'rare' });
</script>
<template>
  <svg class="item-frame-ornament" :viewBox="variant === 'rare' || variant === 'unique' ? '0 0 64 58' : variant === 'gem' ? '0 5 64 48' : '0 11 64 36'"
    preserveAspectRatio="none" fill="none" aria-hidden="true" focusable="false">
    <g v-if="variant === 'rare'">
    <path d="M56 2H27C12 2 2 12 2 29s10 27 25 27h29M57 5H28C15 5 5 14 5 29s10 24 23 24h29" stroke="currentColor" stroke-width="1" />
    <path d="M43 7C26 4 11 13 10 27c-1 12 9 23 21 22M40 11c-8-4-20 1-22 8-2 6 3 12 8 10 6-3 3-10-2-8M30 46c-12 0-17-12-10-18 5-4 12 2 8 7-3 4-8 0-5-3" stroke="currentColor" stroke-width="1.1" />
    <path d="M6 29h49M30 4c-8 7-9 13-5 20M35 54c-8-7-10-13-6-20M13 14l14 9-9-15M12 43l15-9-8 16" stroke="currentColor" stroke-width="0.7" opacity=".8" />
    <path d="m33 21 7 8-7 8-7-8 7-8Zm0 4 3 4-3 4-3-4 3-4Z" stroke="currentColor" stroke-width="1" />
    <path d="m12 27 2 2-2 2-2-2 2-2Zm34 0 2 2-2 2-2-2 2-2Z" fill="currentColor" />
    <circle cx="33" cy="29" r="1.4" fill="currentColor" />
    <path d="M38 9c5 1 7 4 7 8m-7 32c5-1 7-4 7-8" stroke="currentColor" stroke-width=".7" />
    </g>
    <g v-else-if="variant === 'unique'" stroke="currentColor" stroke-width="1.3">
      <path d="M58 3H21L5 15 2 29l8 17 13 9h35M56 8H23L10 19 7 30l8 13 10 7h31" />
      <path d="m4 8 15 8-7 12L2 25l9 15 14-7 5 15 13-7-10-12 8-14-17 4-5-17-7 11Z" />
      <path d="m16 21 9 2 4 9-9 5-7-7Zm9 2 10-13m-6 22 17 10M12 30 3 49" />
    </g>
    <g v-else-if="variant === 'magic'" stroke="currentColor" stroke-width="1.2">
      <path d="M60 14H20C7 14 2 21 2 29s5 15 18 15h40M57 18H20C9 18 6 24 6 29s3 11 14 11h37" />
      <path d="M21 15C7 12 4 24 12 28c6 3 12-4 5-7M21 43C7 46 4 34 12 30c6-3 12 4 5 7" />
    </g>
    <g v-else-if="variant === 'gem'" stroke="currentColor" stroke-width="1.2"><path d="M60 7H19L3 22v14l16 15h41M57 12H21L8 24v10l13 12h36" /><path d="m18 19 10 10-10 10L8 29Z" /></g>
    <g v-else stroke="currentColor" stroke-width="1.2"><path d="M60 14H20C7 14 2 21 2 29s5 15 18 15h40M58 18H21C9 18 6 24 6 29s3 11 15 11h37" /><path d="M20 20c-10-3-15 9-7 13 6 3 12-4 5-7" /></g>
  </svg>
</template>
