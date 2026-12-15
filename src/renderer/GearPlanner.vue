<script setup lang="ts">
import MechanicHelp from './MechanicHelp.vue';
import {computed,ref,watch,onBeforeUnmount} from 'vue';
import {useCompanion} from './use-companion';
import {useItemCapture} from './use-item-capture';
import {gearSlots,defaultGearBonusIds,gearBonusCatalog,gearBonusTotals,itemGearBonusIds,upgradeSearch} from '../core/features/gear-planner';
import {parseItemString} from '../core/features/price-check/item-parser';
import {validItemText,type GearTarget} from '../core/features/companion';
import {statKindLabel} from './stat-kind-label';
import currencies from '../../data/currencies.json';
import ItemToolActions from './ItemToolActions.vue';
const props=defineProps<{t:(key:string,vars?:Record<string,string|number>)=>string;language:'ru'|'en'}>();const emit=defineEmits<{search:[]}>();
const {state,error,busy,save,loaded}=useCompanion();const {busy:reading,remaining,notice,read,cancel}=useItemCapture();const slot=ref('helmet');
const draftTargets=ref<GearTarget[]>([]),draftBudget=ref({amount:10,currency:'exalted'}),visible=ref<string[]>([...defaultGearBonusIds]);
const manual=ref<string[]>([]),autoLimited=ref(0);
const bonusSearch=ref(''),newBonus=ref(''),raw=ref(''),savedSlot=ref('');let active=true;onBeforeUnmount(()=>{active=false;});
const catalog=computed(()=>gearBonusCatalog(props.language));
const available=computed(()=>catalog.value.filter(e=>!visible.value.includes(e.id)&&(!bonusSearch.value.trim()||e.text.toLowerCase().includes(bonusSearch.value.trim().toLowerCase()))));
const choices=computed(()=>available.value.slice(0,60));
const total=computed(()=>gearBonusTotals(state.value.gear,visible.value));
const rows=computed(()=>visible.value.map(id=>({id,entry:catalog.value.find(e=>e.id===id),label:id.startsWith('gear.')?props.t(id):catalog.value.find(e=>e.id===id)?.text??draftTargets.value.find(t=>t.id===id)?.label??id})));
const kind=(type:string)=>type==='total'?props.t('gear.flat'):type==='property'?props.t('gear.itemProperty'):statKindLabel(type,props.t);
const fmt=(n:number|null|undefined)=>n==null?'—':new Intl.NumberFormat(props.language,{maximumFractionDigits:2}).format(n);
watch(loaded,ready=>{if(ready){draftTargets.value=JSON.parse(JSON.stringify(state.value.targets));draftBudget.value={...state.value.budget};visible.value=[...new Set([...(state.value.gearBonusIds??defaultGearBonusIds),...state.value.targets.map(t=>t.id)])];
 manual.value=[...new Set(state.value.gearManualBonusIds??visible.value.filter(id=>!defaultGearBonusIds.includes(id)))];
 if(state.value.gear[slot.value])applyItemBonuses(state.value.gear[slot.value]!);
}});
function applyItemBonuses(text:string){const automatic=itemGearBonusIds(text).filter(id=>!manual.value.includes(id));const room=Math.max(0,20-manual.value.length);autoLimited.value=Math.max(0,automatic.length-room);visible.value=[...automatic.slice(0,room),...manual.value];}
watch(()=>state.value.gear[slot.value],(text,old)=>{if(loaded.value&&(text||old))applyItemBonuses(text??'');});
watch(bonusSearch,()=>{newBonus.value='';});
watch(slot,()=>{savedSlot.value='';});
function title(text:string){const item=parseItemString(text);return[item.name,item.baseType].filter(Boolean).join(' · ');}
async function saveItem(text:string,target:string){if(!validItemText(text)){notice.value='tools.invalidItem';return;}const ok=await save({type:'gear',slot:target,text});if(active&&ok){savedSlot.value=target;if(slot.value===target)applyItemBonuses(text);raw.value='';notice.value='';}}
async function pasteItem(event:ClipboardEvent){const text=event.clipboardData?.getData('text/plain');if(!text||!loaded.value||busy.value||reading.value||!validItemText(text))return;event.preventDefault();raw.value=text;await saveItem(text,slot.value);}
async function capture(){if(reading.value||busy.value||!loaded.value)return;const target=slot.value;savedSlot.value='';const result=await read();if(active&&result)await saveItem(result.text,target);}
async function saveGoals(){return save({type:'targets',targets:draftTargets.value.filter(t=>visible.value.includes(t.id)),budget:draftBudget.value,visible:visible.value,manual:manual.value});}
function addBonus(){if(!newBonus.value||!available.value.some(e=>e.id===newBonus.value)||visible.value.length>=20)return;visible.value.push(newBonus.value);manual.value.push(newBonus.value);newBonus.value='';bonusSearch.value='';}
function removeBonus(id:string){manual.value=manual.value.filter(v=>v!==id);visible.value=visible.value.filter(v=>v!==id);draftTargets.value=draftTargets.value.filter(t=>t.id!==id);}
function setTarget(id:string,value:string){const index=draftTargets.value.findIndex(t=>t.id===id);if(!value){if(index>=0)draftTargets.value.splice(index,1);return;}const target={id,label:rows.value.find(row=>row.id===id)?.label??id,value:Number(value)};if(index>=0)draftTargets.value[index]=target;else draftTargets.value.push(target);}
async function search(){try{const draft=upgradeSearch({...state.value,targets:draftTargets.value.filter(t=>visible.value.includes(t.id)),budget:draftBudget.value},slot.value,props.language);if(!await saveGoals())return;await window.marketRitual.openModule?.('market');const result=await window.marketRitual.runMarketSearch(draft);if(!result.ok)error.value='companion.searchFailed';else emit('search');}catch(e){const code=e instanceof Error?e.message:'';error.value=['gear.unknownBonus','gear.filterLimit'].includes(code)?code:'companion.searchFailed';}}
</script>
<template><div class="companion-tool tool-form gear-planner"><p class="tool-description">{{t('gear.help')}} <MechanicHelp topic="gear" :t="t"/></p>
<label>{{t('gear.slot')}}<select v-model="slot" :disabled="reading||busy"><option v-for="id in gearSlots" :key="id" :value="id">{{t('gear.slot.'+id)}}</option></select></label>
<div class="companion-actions"><button :disabled="!loaded||reading||busy" @click="capture">{{t('tools.capture')}}</button><button v-if="reading" @click="cancel">{{t('capture.cancel')}}</button></div>
<p v-if="reading" role="status">{{remaining?t('tools.captureCountdown',{seconds:remaining}):t('tools.capturing')}}</p><p v-else-if="notice" role="status">{{t(notice)}}</p><p v-if="savedSlot" class="gear-saved" role="status">{{t('gear.captured',{slot:t('gear.slot.'+savedSlot)})}}</p>
<details class="settings-group"><summary>{{t('tools.paste')}}</summary><div class="settings-group-body"><textarea v-model="raw" @paste="pasteItem" maxlength="24000" rows="3" :aria-label="t('tools.paste')"/><button :disabled="!loaded||busy||reading||!raw.trim()" @click="saveItem(raw,slot)">{{t('gear.saveItem')}}</button></div></details>
<article v-if="state.gear[slot]" class="companion-entry"><header><strong>{{title(state.gear[slot]!)}}</strong><button :disabled="busy||reading" :title="t('history.remove')" @click="save({type:'gear',slot,text:null});savedSlot=''">×</button></header><ItemToolActions :text="state.gear[slot]!" :t="t"/></article>
<p>{{Object.keys(state.gear).length}} / {{gearSlots.length}} {{t('gear.saved')}}</p>
<details class="settings-group gear-bonus-picker"><summary>{{t('gear.addBonus')}}</summary><div class="settings-group-body"><input v-model="bonusSearch" type="search" :placeholder="t('gear.findBonus')"/><select v-model="newBonus" :aria-label="t('gear.addBonus')"><option value="">{{t('gear.chooseBonus')}}</option><option v-for="entry in choices" :key="entry.id" :value="entry.id">{{kind(entry.type)}} · {{entry.text}}</option></select><small>{{t('gear.bonusCount',{shown:choices.length,total:available.length})}}</small><button :disabled="!newBonus||visible.length>=20" @click="addBonus">{{t('stashSearch.add')}}</button><p class="muted">{{t('gear.extraHelp')}}</p></div></details>
<div class="gear-table-scroll"><table class="gear-goals"><thead><tr><th>{{t('gear.stat')}}</th><th>{{t('gear.total')}}</th><th>{{t('gear.target')}}</th><th>{{t('gear.missing')}}</th><th/></tr></thead><tbody><tr v-for="row in rows" :key="row.id"><th><span :title="t(manual.includes(row.id)?'gear.manualBonus':'gear.autoBonus')">{{row.label}}</span><small v-if="row.entry&&!row.id.startsWith('gear.')">{{kind(row.entry.type)}}</small></th><td :title="total[row.id]===null?t('gear.unknownBonus'):undefined">{{fmt(total[row.id])}}</td><td><input type="number" min="0" max="1000000" :aria-label="row.label+' · '+t('gear.target')" :value="draftTargets.find(t=>t.id===row.id)?.value??''" @input="setTarget(row.id,($event.target as HTMLInputElement).value)"/></td><td>{{total[row.id]==null?'—':fmt(Math.max(0,(draftTargets.find(t=>t.id===row.id)?.value??0)-total[row.id]!))}}</td><td><button class="gear-remove-bonus" :title="t('gear.removeBonus')+' · '+row.label" :aria-label="t('gear.removeBonus')+' · '+row.label" @click="removeBonus(row.id)">×</button></td></tr></tbody></table></div>
<p v-if="autoLimited" class="warn">{{t('gear.autoLimit',{count:autoLimited})}}</p>
<p v-if="!rows.length" class="muted">{{t('gear.noBonuses')}}</p>
<label>{{t('gear.budget')}}<div class="companion-actions"><input v-model.number="draftBudget.amount" type="number" min="0"/><select v-model="draftBudget.currency"><option v-for="c in currencies.entries" :key="c.id" :value="c.id">{{c[language]}}</option></select></div></label>
<div class="companion-actions"><button :disabled="!loaded||busy||reading" @click="saveGoals">{{t('settings.save')}}</button><button :disabled="!loaded||busy||reading||!draftTargets.some(target=>visible.includes(target.id))" @click="search">{{t('gear.search')}}</button></div><p v-if="error" class="warn" role="status">{{t(error)}}</p></div></template>
<style scoped>.gear-saved{color:var(--ok)}.gear-table-scroll{overflow:auto}.gear-goals{table-layout:auto}.gear-goals th:first-child{min-width:100px;font-weight:400}.gear-goals th small{display:block;color:var(--muted);font-size:10px}.gear-goals input{width:64px;min-height:23px;padding:2px 4px}.gear-goals td,.gear-goals th{padding:3px}.gear-goals th:first-child{width:100%}.gear-goals td:last-child{padding-right:0}.gear-remove-bonus{padding:1px 5px;font-size:12px}.gear-planner textarea{width:100%}.gear-bonus-picker select{width:100%}</style>
