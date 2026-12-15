<script setup lang="ts">
import {minimapShapePaths,type MinimapIcon} from '../core/features/filter-minimap-icon';
defineProps<{icon:MinimapIcon;label:string}>();
</script>
<template><svg class="minimap-icon-preview" viewBox="0 0 32 32" role="img" :aria-label="label" :style="{color:icon.color.toLowerCase(),width:[28,22,16][icon.size]+'px',height:[28,22,16][icon.size]+'px'}"><path :d="minimapShapePaths[icon.shape]" fill="currentColor" stroke="var(--panel)" stroke-width="1.5"/></svg></template>
<style scoped>.minimap-icon-preview{flex:0 0 auto;filter:drop-shadow(0 1px 2px #000);vertical-align:middle}</style>
