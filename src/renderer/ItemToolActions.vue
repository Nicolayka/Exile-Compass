<script setup lang="ts">
import {ref} from 'vue';
const props=defineProps<{text:string;t:(key:string)=>string}>();
const busy=ref(false),error=ref(false);
async function send(target:'price'|'inventory'|'crafting'|'filter'){busy.value=true;error.value=false;try{await window.marketRitual.transferItem?.(target,props.text);}catch{error.value=true;}finally{busy.value=false;}}
</script>
<template><div class="item-tool-actions"><button v-for="target in ['price','inventory','crafting','filter'] as const" :key="target" :disabled="busy" @click="send(target)">{{t('handoff.'+target)}}</button><span v-if="error" class="warn" role="status">{{t('handoff.failed')}}</span></div></template>
<style scoped>.item-tool-actions{display:flex;justify-content:center;flex-wrap:wrap;gap:4px;margin:6px 0}.item-tool-actions button{font-size:11px;padding:3px 6px}</style>
