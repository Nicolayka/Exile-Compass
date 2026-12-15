<script setup lang="ts">
import {bundledStats} from '../core/features/market-api/stat-catalog';
import {computed,ref,onBeforeUnmount} from 'vue';
import {compileStashSearch,testStashSearch,type SearchClause} from '../core/features/stash-search';
import {useCompanion} from './use-companion';
import {useItemCapture} from './use-item-capture';
const props=defineProps<{t:(key:string)=>string;language:'ru'|'en';restoreSettings?:boolean}>();
let active=true;onBeforeUnmount(()=>{active=false;});
const gameLanguage=ref(props.language);
const suggestions=computed(()=>terms.value.length>=2?[...new Set(bundledStats(gameLanguage.value).entries.filter(e=>e.text.toLowerCase().includes(terms.value.toLowerCase())&&e.text.length<=120&&!/[\r\n"]/u.test(e.text)).map(e=>e.text))].slice(0,30):[]);
const {state,save,error,busy:saveBusy,loaded}=useCompanion();
const min=ref<number|string>(''),max=ref<number|string>('');
const clauses=ref<SearchClause[]>([]),terms=ref(''),exclude=ref(false),name=ref(''),sample=ref(''),notice=ref('');
const {read,busy,remaining,notice:captureError,cancel}=useItemCapture();
const built=computed(()=>{try{return compileStashSearch(clauses.value);}catch{return null;}});
const results=computed(()=>sample.value&&built.value?testStashSearch(clauses.value,sample.value):[]);
function add(){notice.value='';const next=[...clauses.value,{terms:terms.value.split('|').map(s=>s.trim()).filter(Boolean),exclude:exclude.value,...(min.value!==''?{min:Number(min.value)}:{}),...(max.value!==''?{max:Number(max.value)}:{})}];try{compileStashSearch(next);clauses.value=next;terms.value='';}catch{notice.value='stashSearch.invalid';}}
async function copy(){if(!built.value||built.value.tooLong||!clauses.value.length)return;try{await navigator.clipboard.writeText(built.value.query);notice.value='stashSearch.copied';}catch{notice.value='stashSearch.copyFailed';}}
async function capture(){const result=await read();if(!active)return;if(result)sample.value=result.text;if(props.restoreSettings)await window.marketRitual.openSettingsWindow();}
async function store(){if(!loaded.value||!built.value||built.value.tooLong||!name.value.trim()||!clauses.value.length)return;await save({type:'search-presets',presets:[...(state.value.searchPresets??[]).filter(p=>p.name!==name.value.trim()),{name:name.value.trim(),language:gameLanguage.value,clauses:JSON.parse(JSON.stringify(clauses.value))}]});}
</script>
<template><div class="search-builder companion-tool tool-form">
 <p class="tool-description">{{t('stashSearch.help')}}</p>
 <label>{{t('stashSearch.language')}}<select v-model="gameLanguage"><option value="ru">Русский</option><option value="en">English</option></select></label>
 <label>{{t('stashSearch.terms')}}<input list="stash-search-mods" v-model="terms" maxlength="1200" @keydown.enter="add" /></label><datalist id="stash-search-mods"><option v-for="entry in suggestions" :key="entry" :value="entry"/></datalist>
 <div class="row"><label>{{t('price.filters.from')}}<input v-model="min" type="number" min="0" max="9999"/></label><label>{{t('price.filters.to')}}<input v-model="max" type="number" min="0" max="9999"/></label></div>
 <div class="row"><label class="check"><input v-model="exclude" type="checkbox"/>{{t('stashSearch.exclude')}}</label><button :disabled="!terms.trim()||clauses.length>=20" @click="add">{{t('stashSearch.add')}}</button></div>
 <div v-for="(clause,index) in clauses" :key="index" class="row"><span>{{t(clause.exclude?'stashSearch.exclude':'stashSearch.require')}}: {{clause.terms.join(' / ')}}<small v-if="clause.min!==undefined||clause.max!==undefined">{{clause.min??0}} – {{clause.max??9999}}</small></span><button :aria-label="t('history.remove')" @click="clauses.splice(index,1)">×</button></div>
 <label>{{t('stashSearch.query')}}<textarea :value="built?.query??''" readonly rows="2"/></label><div class="row"><span :class="{warn:built?.tooLong}">{{built?.length??0}} / 250</span><button :disabled="!built||built.tooLong||!clauses.length" @click="copy">{{t('stashSearch.copy')}}</button></div>
 <p v-if="built?.tooLong" class="warn">{{t('stashSearch.tooLong')}}</p>
 <details class="settings-group"><summary>{{t('stashSearch.test')}}</summary><div class="settings-group-body"><button :disabled="busy" @click="capture">{{t('tools.capture')}}</button><button v-if="busy" @click="cancel">{{t('capture.cancel')}}</button><p v-if="busy">{{remaining}} · {{t('tools.capturing')}}</p><textarea v-model="sample" rows="3" maxlength="24000" :aria-label="t('tools.paste')"/><p v-if="sample&&clauses.length" :class="results.every(r=>r.pass)?'success':'warn'">{{t(results.every(r=>r.pass)?'stashSearch.match':'stashSearch.noMatch')}}</p><div v-for="(result,index) in results" :key="index">{{result.pass?'✓':'×'}} {{clauses[index]?.terms.join(' / ')}}<small v-for="line in result.matches" :key="line">{{line}}</small></div></div></details>
 <div class="row"><input v-model="name" maxlength="80" :placeholder="t('stashSearch.name')"/><button :disabled="!loaded||saveBusy||!name.trim()||!clauses.length||built?.tooLong||(state.searchPresets?.length??0)>=30&&!state.searchPresets?.some(p=>p.name===name.trim())" @click="store">{{t('settings.save')}}</button></div>
 <div v-for="(preset,index) in state.searchPresets??[]" :key="preset.name" class="row"><button @click="clauses=JSON.parse(JSON.stringify(preset.clauses));name=preset.name;gameLanguage=preset.language">{{preset.name}} · {{preset.language.toUpperCase()}}</button><button :aria-label="t('history.remove')" :disabled="saveBusy" @click="save({type:'search-presets',presets:state.searchPresets!.filter((_,i)=>i!==index)})">×</button></div>
 <p v-if="notice||captureError||error" role="status">{{t(notice||captureError||error)}}</p>
</div></template>
<style scoped>.search-builder{display:grid;gap:6px}.row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.row>span{flex:1}small{display:block;color:var(--muted)}textarea{width:100%;box-sizing:border-box}.success{color:#8acb9e}p{margin:2px 0}</style>
