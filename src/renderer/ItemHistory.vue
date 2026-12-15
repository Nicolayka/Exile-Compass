<script setup lang="ts">
import {computed,ref} from 'vue';
import {useCompanion} from './use-companion';
import {useItemCapture} from './use-item-capture';
import {parseItemString} from '../core/features/price-check/item-parser';
import ItemToolActions from './ItemToolActions.vue';
const props=defineProps<{t:(key:string,vars?:Record<string,string|number>)=>string;language:'ru'|'en'}>();
const {state,error,busy,save,refresh}=useCompanion();const {busy:reading,remaining,notice,read,cancel}=useItemCapture();const query=ref('');
const items=computed(()=>state.value.history.filter(i=>i.text.toLowerCase().includes(query.value.toLowerCase())));
function title(text:string){const i=parseItemString(text);return [i.name,i.baseType].filter(Boolean).join(' · ');}
async function capture(){await read();await refresh();}
</script>
<template><div class="companion-tool"><p class="tool-description">{{t('history.help')}}</p><div class="companion-actions"><button :disabled="reading" @click="capture">{{t('tools.capture')}}</button><button v-if="reading" @click="cancel">{{t('capture.cancel')}}</button><button :disabled="busy||!state.history.length" @click="save({type:'history-clear'})">{{t('history.clear')}}</button></div><p v-if="reading" role="status">{{remaining?t('tools.captureCountdown',{seconds:remaining}):t('tools.capturing')}}</p><p v-else-if="notice" role="status">{{t(notice)}}</p><input v-model="query" type="search" :placeholder="t('history.search')"/><p v-if="error" class="warn">{{t(error)}}</p><article v-for="item in items" :key="item.id" class="companion-entry"><header><strong>{{title(item.text)}}</strong><button :title="t('history.remove')" @click="save({type:'history-remove',id:item.id})">×</button></header><small>{{new Date(item.at).toLocaleString(language)}}</small><ItemToolActions :text="item.text" :t="t"/></article><p v-if="!items.length">{{t('history.empty')}}</p></div></template>
