<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { campaignGuide } from '../core/features/area-guide';
import { atlasMaps } from '../core/features/atlas-guide';
import { farmActivities, type FarmAction, type FarmActivity, type FarmView, type FarmVisit } from '../core/features/farm-journal';
import type { Lang } from '../shared/types';
import CurrencyIcon from './CurrencyIcon.vue';
import { useItemCapture } from './use-item-capture';
const props = defineProps<{ view: FarmView; language: Lang; t: (key: string) => string }>();
const api=window.marketRitual,now=ref(Date.now()),tab=ref('current'),kind=ref('all'),query=ref(''),period=ref('all'),note=ref(''),currencyText=ref(''),counterStart=ref<number|null>(null),counterEnd=ref<number|null>(null),counterKind=ref<'kills'|'experience'>('kills'),feedback=ref(''),busy=ref(false);
const capture=useItemCapture();let timer:ReturnType<typeof setInterval>|undefined;
onMounted(()=>{timer=setInterval(()=>{now.value=Date.now();},1000);});onBeforeUnmount(()=>clearInterval(timer));
watch(()=>props.view.current?.id,()=>{note.value=props.view.current?.note??'';currencyText.value='';counterStart.value=null;counterEnd.value=null;feedback.value='';},{immediate:true});
const records=computed(()=>[...(props.view.current?[props.view.current]:[]),...props.view.history]);
function areaName(visit:FarmVisit):string {
 if(visit.atlasId&&atlasMaps[visit.atlasId])return atlasMaps[visit.atlasId].name[props.language==='ru'?0:1];
 return campaignGuide[visit.area]?.title[props.language==='ru'?0:1]??visit.title??visit.area;
}
function ms(visit:FarmVisit):number {return visit.durationMs+(visit===props.view.current&&props.view.runningSince!=null?Math.max(0,now.value-props.view.runningSince):0);}
function duration(value:number):string{const seconds=Math.floor(value/1000);return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;}
const filtered=computed(()=>records.value.filter(visit=>(kind.value==='all'||visit.activity===kind.value)&&(period.value==='all'||visit.startedAt>=now.value-Number(period.value)*86400000)&&areaName(visit).toLocaleLowerCase().includes(query.value.toLocaleLowerCase().trim())));
const summary=computed(()=>({runs:filtered.value.filter(visit=>!visit.parentId).length,time:filtered.value.reduce((sum,visit)=>sum+ms(visit),0),deaths:filtered.value.reduce((sum,visit)=>sum+visit.deaths,0)}));
const mechanics=farmActivities.filter(id=>!['campaign','atlas','other'].includes(id));
const parent=computed(()=>props.view.current?.parentId?records.value.find(visit=>visit.id===props.view.current!.parentId):undefined);
async function act(action:FarmAction){if(busy.value)return;busy.value=true;try{feedback.value=props.t(await api.farmAction?.(action)?'farm.saved':'farm.actionFailed');}catch{feedback.value=props.t('farm.actionFailed');}finally{busy.value=false;}}
async function readCurrency(){const id=props.view.current?.id;const result=await capture.read();if(result&&id===props.view.current?.id)currencyText.value=result.text;}
async function exportCsv(){try{feedback.value=await api.exportFarm?.()?props.t('farm.exported'):'';}catch{feedback.value=props.t('farm.actionFailed');}}
function mechanic(activity:FarmActivity){if(props.view.current?.id)void act({kind:'mechanic',id:props.view.current.id,activity});}
</script>
<template>
 <div class="farm-journal-body farm-tracker">
  <nav class="farm-tabs"><button v-for="value in ['current','history','summary']" :key="value" :class="{active:tab===value}" @click="tab=value">{{t('farm.tab.'+value)}}</button></nav>
  <template v-if="tab==='current'">
   <p v-if="!view.current" class="muted">{{t('farm.waiting')}}</p>
   <template v-else>
    <strong>{{areaName(view.current)}} · {{duration(ms(view.current))}}</strong>
    <p class="muted">{{t('farm.activity.'+(view.current.activity??'other'))}}<span v-if="view.runningSince===null"> · {{t('farm.paused')}}</span></p>
    <p v-if="parent" class="muted">↳ {{t('farm.parent')}}: {{areaName(parent)}}</p>
    <dl class="farm-counts"><dt>{{t('farm.deaths')}}</dt><dd>{{view.current.deaths}}</dd><dt>{{t('farm.bosses')}}</dt><dd>{{view.current.bossConfirmations}}</dd><dt>{{t('farm.levelUps')}}</dt><dd>{{view.current.levelUps}}</dd><dt>{{t('farm.kills')}}</dt><dd>{{view.current.kills?view.current.kills.end-view.current.kills.start:t('farm.noData')}}</dd><dt>{{t('farm.experience')}}</dt><dd>{{view.current.experience?view.current.experience.end-view.current.experience.start:t('farm.noData')}}</dd></dl>
    <div v-if="view.current.currency?.length" class="farm-currency"><span v-for="entry in view.current.currency" :key="entry.id">{{entry.amount}} <CurrencyIcon :currency="entry.id" :language="language"/></span><small>{{t('farm.manual')}}</small></div>
    <p v-else class="muted">{{t('farm.currency')}}: {{t('farm.noData')}}</p>
    <details class="description-spoiler"><summary>{{t('farm.details')}}</summary><div class="description-spoiler-body">
     <p class="tool-description">{{t('farm.manualHelp')}}</p>
     <div class="farm-mechanics"><button v-for="activity in mechanics" :key="activity" :disabled="busy" :aria-pressed="view.current.mechanics?.includes(activity)??false" @click="mechanic(activity)">{{t('farm.activity.'+activity)}}</button></div>
     <label>{{t('farm.note')}}<textarea v-model="note" maxlength="300" rows="2"/></label><button :disabled="busy||!view.current.id" @click="act({kind:'note',id:view.current.id!,text:note})">{{t('farm.saveNote')}}</button>
     <details class="description-spoiler"><summary>{{t('farm.currency')}}</summary><div class="description-spoiler-body"><p>{{t('farm.currencyHelp')}}</p><button :disabled="capture.busy.value" @click="readCurrency">{{t('farm.readCurrency')}}</button><textarea v-model="currencyText" rows="3" :placeholder="t('tools.pasteItem')"/><button :disabled="busy||!currencyText||!view.current.id" @click="act({kind:'currency',id:view.current.id!,text:currencyText});currencyText=''">{{t('farm.addCurrency')}}</button><p v-if="capture.notice.value" class="muted">{{t(capture.notice.value)}}</p></div></details>
     <details class="description-spoiler"><summary>{{t('farm.counters')}}</summary><div class="description-spoiler-body"><p>{{t('farm.counterHelp')}}</p><select v-model="counterKind"><option value="kills">{{t('farm.kills')}}</option><option value="experience">{{t('farm.experience')}}</option></select><div class="farm-counter-inputs"><label>{{t('farm.start')}}<input v-model.number="counterStart" type="number" min="0"/></label><label>{{t('farm.end')}}<input v-model.number="counterEnd" type="number" min="0"/></label></div><button :disabled="busy||counterStart===null||counterEnd===null||!view.current.id" @click="act({kind:counterKind,id:view.current.id!,start:Number(counterStart),end:Number(counterEnd)})">{{t('farm.saveCounter')}}</button></div></details>
    </div></details>
    <button :disabled="busy" @click="act({kind:'finish'})">{{t('farm.finish')}}</button>
   </template>
  </template>
  <template v-else>
   <div class="farm-filters"><input v-model="query" :placeholder="t('farm.search')"/><select v-model="kind"><option value="all">{{t('farm.all')}}</option><option v-for="activity in farmActivities" :key="activity" :value="activity">{{t('farm.activity.'+activity)}}</option></select><select v-model="period"><option value="all">{{t('farm.allTime')}}</option><option value="1">{{t('farm.day')}}</option><option value="7">{{t('farm.week')}}</option></select></div>
   <p class="muted">{{t('farm.runs')}}: {{summary.runs}} · {{duration(summary.time)}} · {{t('farm.deaths')}}: {{summary.deaths}}</p>
   <p v-if="tab==='summary'" class="tool-description">{{t('farm.summaryHelp')}}</p>
   <div class="farm-history-table"><table><thead><tr><th>{{t('farm.area')}}</th><th>{{t('farm.time')}}</th><th>{{t('farm.deaths')}}</th></tr></thead><tbody><tr v-for="visit in filtered" :key="visit.id??visit.area+visit.startedAt"><td><details><summary>{{visit.parentId?'↳ ':''}}{{areaName(visit)}}</summary><small>{{new Date(visit.startedAt).toLocaleString(language)}} · {{t('farm.activity.'+(visit.activity??'other'))}}</small><p v-if="visit.note">{{visit.note}}</p><p v-if="visit.mechanics?.length">{{visit.mechanics.map(id=>t('farm.activity.'+id)).join(' · ')}}</p><p>{{t('farm.kills')}}: {{visit.kills?visit.kills.end-visit.kills.start:t('farm.noData')}} · {{t('farm.experience')}}: {{visit.experience?visit.experience.end-visit.experience.start:t('farm.noData')}}</p><div class="farm-currency"><span v-for="entry in visit.currency??[]" :key="entry.id">{{entry.amount}} <CurrencyIcon :currency="entry.id" :language="language"/></span></div></details></td><td>{{duration(ms(visit))}}</td><td>{{visit.deaths}}</td></tr></tbody></table></div>
   <button @click="exportCsv">{{t('farm.export')}}</button>
  </template>
  <p v-if="feedback" class="status" role="status">{{feedback}}</p>
 </div>
</template>
<style scoped>
.farm-tracker{display:grid;gap:6px;min-width:0;font-size:11px}.farm-tracker p{margin:0;line-height:1.35}.farm-tabs,.farm-mechanics,.farm-currency{display:flex;flex-wrap:wrap;gap:4px;align-items:center}.farm-tabs button{flex:1}.farm-tracker button{font:inherit;padding:3px 6px;min-height:23px}.farm-tracker>button{justify-self:start}.farm-tracker button.active,.farm-mechanics [aria-pressed=true]{background:var(--control-selected);border-color:var(--control-gold)}.farm-tracker label{display:grid;gap:3px;min-width:0}.farm-tracker textarea,.farm-tracker input,.farm-tracker select{width:100%;min-width:0;box-sizing:border-box;font:inherit}.farm-counter-inputs{display:grid;grid-template-columns:1fr 1fr;gap:5px}.farm-filters{display:grid;gap:4px;grid-template-columns:1fr 1fr}.farm-filters>input{grid-column:1/-1}.farm-currency>span{display:inline-flex;align-items:center;gap:3px}.farm-history-table{overflow:auto;max-height:300px}.farm-history-table table{width:100%;border-collapse:collapse;font:inherit}.farm-history-table th,.farm-history-table td{padding:4px;border-bottom:1px solid var(--control-border);text-align:left;vertical-align:top}.farm-history-table td:first-child{width:70%;overflow-wrap:anywhere}.farm-history-table small{color:var(--muted);font-size:10px}.farm-history-table summary{cursor:pointer}
</style>
