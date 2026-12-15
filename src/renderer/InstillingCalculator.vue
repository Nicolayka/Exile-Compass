<script setup lang="ts">
import MechanicHelp from './MechanicHelp.vue';
import { computed,ref } from 'vue';
import { instillingCatalog as catalog,emotionRequirements } from '../core/features/instilling';
const props=defineProps<{t:(key:string,vars?:Record<string,string|number>)=>string;language:'ru'|'en'}>();
const owned=defineModel<Record<string,number>>({default:()=>({})});
const query=ref(''),selected=ref(''),onlyAvailable=ref(false),limit=ref(30);
const matches=computed(()=>catalog.entries.filter(e=>(!query.value.trim()||[e.ru,e.en,...e.stats.ru,...e.stats.en].join(' ').toLowerCase().includes(query.value.trim().toLowerCase()))&&(!onlyAvailable.value||emotionRequirements(e.ingredients,owned.value).every(r=>!r.missing))));
const recipe=computed(()=>catalog.entries.find(e=>e.id===selected.value));
const requirements=computed(()=>recipe.value?emotionRequirements(recipe.value.ingredients,owned.value):[]);
function count(id:string,value:string){const n=Number(value);owned.value={...owned.value,[id]:Number.isFinite(n)?Math.min(100000,Math.max(0,Math.floor(n))):0};}
</script>
<template><div class="instilling-tool">
 <p class="tool-description">{{t('instilling.help')}} <MechanicHelp topic="instilling" :t="t"/></p>
 <div v-if="$slots.actions" class="instilling-actions"><slot name="actions" /></div>
 <input v-model="query" type="search" :placeholder="t('instilling.search')" @input="limit=30" />
 <label class="check instilling-available" :title="t('instilling.availableHelp')"><input v-model="onlyAvailable" type="checkbox" /><span>{{t('instilling.available')}}</span></label>
 <details class="settings-group"><summary>{{t('instilling.owned')}}</summary><div class="emotion-stock"><label v-for="emotion in catalog.emotions" :key="emotion.id">{{emotion[language]}}<input type="number" min="0" max="100000" :value="owned[emotion.id]??0" @input="count(emotion.id,($event.target as HTMLInputElement).value)" /></label></div></details>
 <div class="instilling-results"><button v-for="entry in matches.slice(0,limit)" :key="entry.id" :aria-pressed="selected===entry.id" @click="selected=entry.id">{{entry[language]}}</button></div>
 <p v-if="!matches.length">{{t('instilling.empty')}}</p><button v-if="matches.length>limit" @click="limit+=30">{{t('filter.moreBases')}} · {{Math.min(limit,matches.length)}}/{{matches.length}}</button>
 <section v-if="recipe" class="recipe"><strong>{{recipe[language]}}</strong><p v-for="stat in recipe.stats[language]" :key="stat">{{stat}}</p><ol><li v-for="(id,index) in recipe.ingredients" :key="index">{{catalog.emotions.find(e=>e.id===id)?.[language]}}</li></ol><div v-for="entry in requirements" :key="entry.id" :class="{warn:entry.missing}">{{catalog.emotions.find(e=>e.id===entry.id)?.[language]}}: {{t('instilling.required')}} {{entry.required}} · {{t('instilling.have')}} {{entry.have}} · {{t('instilling.missing')}} {{entry.missing}}</div></section>
 <small class="muted">{{t('instilling.catalog')}} · {{catalog.retrievedOn}} · {{catalog.entries.length}}</small>
</div></template>
<style scoped>.instilling-tool{display:grid;gap:6px;font-size:12px;min-width:0}.instilling-tool input:not([type=checkbox]){min-width:0;width:100%;box-sizing:border-box}.emotion-stock{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:5px;padding:8px}.emotion-stock label{display:flex;justify-content:space-between;align-items:center;gap:5px}.emotion-stock input{width:64px}.instilling-results{display:flex;gap:4px;flex-wrap:wrap;max-height:160px;overflow:auto}.instilling-results button{padding:3px 6px;font-size:12px}.instilling-results [aria-pressed=true]{background:#645333}.recipe{border:1px solid #625840;padding:8px}.recipe p{margin:3px 0}.recipe ol{margin:5px 0}.instilling-tool .instilling-available{display:flex;flex-direction:row;align-items:center;justify-content:flex-start;gap:6px;margin:2px 0;cursor:pointer}.instilling-tool .instilling-available input[type=checkbox]{flex:0 0 14px;width:14px;height:14px;min-height:14px;margin:0;padding:0}.instilling-available span{flex:0 1 auto;text-align:left}.instilling-actions{display:flex;align-items:center;gap:6px}</style>
