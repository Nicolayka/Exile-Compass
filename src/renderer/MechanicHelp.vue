<script setup lang="ts">
import {computed} from 'vue';
import InfoTip from './InfoTip.vue';
import {tutorialClips,type TutorialTopic} from './tutorials';
const props=defineProps<{topic:TutorialTopic;t:(key:string)=>string}>();
const clip=computed(()=>tutorialClips[props.topic]?.[props.t('tutorial.locale')==='ru'?'ru':'en']);
</script>
<template><InfoTip v-if="clip" :text="t('tutorial.'+topic+'.title')" :label="t('tutorial.open')+' · '+t('tutorial.'+topic+'.title')"><div class="recorded-tutorial"><strong>{{t('tutorial.'+topic+'.title')}}</strong><video :key="clip.src" :src="clip.src" :poster="clip.poster" autoplay loop muted playsinline preload="metadata" :aria-label="t('tutorial.'+topic+'.title')"/></div></InfoTip></template>
<style scoped>.recorded-tutorial{display:grid;gap:6px;user-select:none}.recorded-tutorial video{display:block;width:100%;max-height:60vh;object-fit:contain;border:1px solid var(--control-border);border-radius:4px;background:var(--panel)}</style>
