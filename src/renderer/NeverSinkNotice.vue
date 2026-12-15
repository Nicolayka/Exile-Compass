<script setup lang="ts">
import { neverSinkLicense, neverSinkRepository } from '../core/features/neversink-notice';
defineProps<{t:(key:string)=>string}>();
const openSource=()=>window.marketRitual.openFilterSource?.();
</script>
<template><details class="settings-group neversink-notice"><summary>NeverSink · MIT</summary><div class="settings-group-body"><p>{{t('thirdParty.neverSink')}}</p><a :href="neverSinkRepository" @click.prevent="openSource">NeverSink-Filter-for-PoE2 · GitHub</a><pre>{{neverSinkLicense}}</pre></div></details></template>
<style scoped>.neversink-notice p{margin:0 0 6px;font-size:12px;line-height:1.4}.neversink-notice pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:150px;overflow:auto;font-size:11px;line-height:1.4}</style>
