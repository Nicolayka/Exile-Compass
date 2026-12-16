<script setup lang="ts">
import {onMounted,onBeforeUnmount,ref,computed} from 'vue';
import type {DownloadState} from '../core/features/updates/github-downloads';
const props=defineProps<{t:(key:string,vars?:Record<string,string|number>)=>string;language:'ru'|'en'}>();
const state=ref<DownloadState|null>(null),loading=ref(true);let alive=true;
const label=computed(()=>{
  const total=state.value?.total;
  if(total===null||total===undefined)return props.t(loading.value?'about.downloadsLoading':'about.downloadsUnavailable');
  if(total===0)return '0';
  const below=Math.max(1,total-1),step=10**Math.floor(Math.log10(below));
  const rounded=Math.floor((total-1)/step)*step;
  return props.t('about.downloadsMore',{count:new Intl.NumberFormat(props.language).format(rounded)});
});
onMounted(async()=>{try{const result=await window.marketRitual.releaseDownloads?.();if(alive&&result)state.value=result;}catch{}finally{if(alive)loading.value=false;}});
onBeforeUnmount(()=>{alive=false;});
</script>
<template><span class="download-count" :title="t(state?.status==='error'&&state.total!==null?'about.downloadsStale':'about.downloadsHint')" aria-live="polite">{{label}}</span></template>
