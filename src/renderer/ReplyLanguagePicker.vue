<script setup lang="ts">
import {computed} from 'vue';
import type {ReplyLanguageMode} from '../core/features/offers/reply-language';
import type {TradeLanguage} from '../core/platform/client-log/trade-languages';
const props=defineProps<{value?:ReplyLanguageMode;detected?:TradeLanguage;known?:TradeLanguage;disabled?:boolean;t:(key:string,vars?:Record<string,string|number>)=>string}>();
const emit=defineEmits<{change:[ReplyLanguageMode]}>();
const automatic=computed(()=>props.detected??props.known??'en');
const label=computed(()=>props.detected?props.t('offers.reply.autoConversation',{language:props.t('offers.reply.'+automatic.value)}):props.known?props.t('offers.reply.autoKnown',{language:props.t('offers.reply.'+automatic.value)}):props.t('offers.reply.autoFallback'));
</script>
<template><div class="offer-reply-language" role="group" :aria-label="t('offers.reply.language')"><button v-for="mode in (['auto','ru','en'] as const)" :key="mode" type="button" :data-language-mode="mode" :aria-pressed="(value??'auto')===mode" :disabled="disabled" :title="mode==='auto'?label:t('offers.reply.'+mode)" @click="emit('change',mode)">{{mode==='auto'?'↻ '+automatic.toUpperCase():mode.toUpperCase()}}</button></div></template>
<style scoped>.offer-reply-language{display:inline-flex;gap:3px;flex-shrink:0}.offer-reply-language button{font-size:10px;min-height:20px;padding:1px 4px;line-height:1.2}.offer-reply-language button[aria-pressed=true]{border-color:var(--control-gold);background:var(--control-selected)!important}</style>
