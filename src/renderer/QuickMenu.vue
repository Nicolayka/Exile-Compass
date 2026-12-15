<script setup lang="ts">
import { acceleratorLabel } from '../core/platform/hotkeys';
import {computed,ref,onMounted} from 'vue';
import {moduleActions,type ModuleAction} from '../core/platform/hotkeys/modules';
import {useItemCapture} from './use-item-capture';
const props=defineProps<{t:(key:string,vars?:Record<string,string|number>)=>string}>();const emit=defineEmits<{close:[]}>();
const query=ref(''),shortcuts=ref<Record<string,string>>({});const {busy,remaining,notice,read,cancel}=useItemCapture();
const actions=computed(()=>(['price','market',...moduleActions.filter(a=>a!=='quick'),'settings'] as string[]).filter(a=>props.t(a==='price'?'price.title':a==='market'?'marketSearch.title':a==='settings'?'settings.title':'settings.module.'+a).toLowerCase().includes(query.value.toLowerCase())));
const title=(a:string)=>props.t(a==='price'?'price.title':a==='market'?'marketSearch.title':a==='settings'?'settings.title':'settings.module.'+a);
onMounted(async()=>{try{const settings=await window.marketRitual.settings();shortcuts.value={...settings.moduleHotkeys,price:settings.priceCheckHotkey ?? '',market:settings.openMarketHotkey ?? '',settings:settings.openSettingsHotkey ?? ''};}catch{/* Menu remains usable without shortcut labels. */}});
async function open(action:string){try{if(action==='price'){const r=await read();if(r){await window.marketRitual.transferItem?.('price',r.text);emit('close');}return;}await window.marketRitual.openModule?.(action as ModuleAction|'market'|'settings');emit('close');}catch{notice.value='handoff.failed';}}
</script>
<template><div class="companion-tool"><p class="tool-description">{{t('quick.help')}}</p><input v-model="query" type="search" :placeholder="t('quick.search')"/><div class="quick-grid"><button v-for="action in actions" :key="action" :disabled="busy" @click="open(action)"><span>{{title(action)}}</span><small>{{acceleratorLabel(shortcuts[action] ?? '')}}</small></button></div><p v-if="busy" role="status">{{remaining?t('tools.captureCountdown',{seconds:remaining}):t('tools.capturing')}}</p><p v-else-if="notice" class="warn">{{t(notice)}}</p><button v-if="busy" @click="cancel">{{t('capture.cancel')}}</button></div></template>
<style scoped>.quick-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:5px}.quick-grid button{display:flex;justify-content:space-between;align-items:center;text-align:left;gap:6px;min-height:30px;font-size:12px}.quick-grid small{color:var(--muted);font-size:10px}</style>
