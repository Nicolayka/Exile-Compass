<script setup lang="ts">
import {pathOfFilterLicense,pathOfFilterRepository} from '../core/features/filter-preset-notice';
defineProps<{t:(key:string)=>string}>();
const openSource=()=>window.marketRitual.openFilterSource?.('path-of-filter');
</script>
<template><details class="settings-group"><summary>Path of Filter · MIT</summary><div class="settings-group-body"><p>{{t('thirdParty.pathOfFilter')}}</p><a :href="pathOfFilterRepository" @click.prevent="openSource">Path of Filter · GitHub</a><pre>{{pathOfFilterLicense}}</pre></div></details></template>
<style scoped>pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:150px;overflow:auto;font-size:11px;line-height:1.4}</style>
