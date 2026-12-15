<script setup lang="ts">
import { onMounted,ref } from 'vue';
import InstillingCalculator from './InstillingCalculator.vue';
const props=defineProps<{t:(key:string)=>string;language:'ru'|'en'}>();
const owned=ref<Record<string,number>>({}),notice=ref(''),loaded=ref(false),busy=ref(false);
onMounted(async()=>{try{owned.value=(await window.marketRitual.settings()).endgame?.instillingOwned??{};loaded.value=true;}catch{notice.value='settings.loadError';}});
async function save(){busy.value=true;try{await window.marketRitual.saveEmotions?.(owned.value);notice.value='settings.saved';}catch{notice.value='settings.saveError';}finally{busy.value=false;}}
</script>
<template><InstillingCalculator v-if="loaded" v-model="owned" :t="t" :language="language"/><button v-if="loaded" :disabled="busy" @click="save">{{t('settings.save')}}</button><p v-if="notice" role="status">{{t(notice)}}</p></template>
