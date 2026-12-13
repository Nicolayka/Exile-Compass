<script setup lang="ts">
const props = defineProps<{ count: number; label: string }>();
</script>
<template><span class="gem-sockets" :aria-label="label + ': ' + props.count" :title="label + ': ' + props.count"><span v-for="index in count" :key="index" class="gem-socket" aria-hidden="true"></span><span class="gem-socket-count">{{ count }}</span></span></template>
