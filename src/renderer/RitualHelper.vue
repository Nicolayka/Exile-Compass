<script setup lang="ts">
import MechanicHelp from './MechanicHelp.vue';
import { ref,computed,onBeforeUnmount } from 'vue';
import {useItemCapture} from './use-item-capture';
import { parseItemString } from '../core/features/price-check/item-parser';
import { sourceItemView } from '../core/features/price-check/source-item-view';
import { normalizeRarity } from '../core/features/price-check/item-parser';
import type { RitualQuote } from '../core/features/ritual';
import CurrencyIcon from './CurrencyIcon.vue';
const props=defineProps<{t:(key:string,vars?:Record<string,string|number>)=>string;language:'ru'|'en'}>();
type Reward={id:string;text:string;title:string;rarity:string;quantity:number;tribute:number|null;choice:string;quote?:RitualQuote;busy?:boolean};
const {busy,remaining:seconds,notice:error,read,cancel}=useItemCapture();
const rewards=ref<Reward[]>([]),budget=ref<number|null>(null);
const best = computed(()=>{
 const result=new Map<string,{id:string;ratio:number;count:number}>();
 for(const reward of rewards.value){if(!reward.quote?.ok||!reward.tribute)continue;for(const price of reward.quote.prices){const ratio=price.amount*reward.quantity/reward.tribute;const previous=result.get(price.currency);if(!previous)result.set(price.currency,{id:reward.id,ratio,count:1});else result.set(price.currency,{id:ratio>previous.ratio?reward.id:previous.id,ratio:Math.max(ratio,previous.ratio),count:previous.count+1});}}
 return result;
});
const plannedCost=computed(()=>rewards.value.filter(r=>r.choice==='buy').reduce((n,r)=>n+(r.tribute??0),0));
let active=true;
onBeforeUnmount(()=>{active=false;});
async function price(reward:Reward){if(reward.busy)return;reward.busy=true;try{const result=await window.marketRitual.priceRitual?.(reward.text);if(active)reward.quote=result??{ok:false,code:'unavailable'};}catch{if(active)reward.quote={ok:false,code:'unavailable'};}finally{reward.busy=false;}}
async function capture(){if(busy.value||rewards.value.length>=30)return;
 const result=await read(()=>window.marketRitual.captureRitual?.()??Promise.resolve(undefined));if(!active||!result)return;
 const parsed=parseItemString(result.text);if(!parsed.itemClass||!parsed.baseType){error.value='tools.invalidItem';return;}
 const reward:Reward={id:crypto.randomUUID(),text:result.text,title:sourceItemView(parsed).title.join(' · '),rarity:normalizeRarity(parsed.rarity),quantity:parsed.stackSize?.current??1,tribute:result.tribute??null,choice:''};rewards.value.unshift(reward);await price(rewards.value[0]!);
}

</script>
<template><div class="ritual-tool"><p class="tool-description">{{t('ritual.help')}} <MechanicHelp topic="ritual" :t="t"/></p><div class="ritual-toolbar"><button :disabled="busy||rewards.length>=30" @click="capture">{{t('ritual.capture')}}</button><button v-if="busy" @click="cancel">{{t('capture.cancel')}}</button><button :disabled="busy||!rewards.length" @click="rewards=[]">{{t('ritual.clear')}}</button></div>
 <p v-if="busy" role="status">{{seconds?t('tools.captureCountdown',{seconds}):t('tools.capturing')}}</p><p v-if="error && !busy" class="warn" role="status">{{t(error)}}</p>
 <label>{{t('ritual.budget')}}<input v-model.number="budget" type="number" min="0" /></label><p v-if="plannedCost" :class="{warn:budget!==null&&plannedCost>budget}">{{t('ritual.planned')}}: {{plannedCost}}</p>
 <article v-for="reward in rewards" :key="reward.id" :class="'rarity-'+reward.rarity"><header><strong>{{reward.title}}<span v-if="reward.quantity>1"> ×{{reward.quantity}}</span></strong><button :title="t('filter.removeRule')" @click="rewards=rewards.filter(r=>r.id!==reward.id)">×</button></header>
 <div class="reward-cost"><label>{{t('ritual.tribute')}}<input v-model.number="reward.tribute" type="number" min="0" :placeholder="t('ritual.unknownCost')" /></label><span v-if="budget!==null&&reward.tribute!==null&&reward.tribute>budget" class="warn">{{t('ritual.notEnough')}}</span><button :disabled="reward.busy" @click="price(reward)" :title="t('ritual.refresh')">↻</button></div>
 <div v-if="reward.quote?.ok"><div v-for="quote in reward.quote.prices" :key="quote.currency">{{t('ritual.unitPrice')}}: {{quote.amount}} <CurrencyIcon :currency="quote.currency" :language="language"/> · {{quote.count}} {{t('ritual.listings')}}<strong v-if="best.get(quote.currency)?.id===reward.id && (best.get(quote.currency)?.count??0)>1" class="best-ratio"> ★ {{t('ritual.best')}}</strong><span v-if="reward.quantity>1"> · {{t('ritual.total')}} {{Number((quote.amount*reward.quantity).toFixed(2))}} <CurrencyIcon :currency="quote.currency" :language="language"/></span></div><small>{{reward.quote.league}} · {{new Date(reward.quote.checkedAt).toLocaleTimeString()}}</small></div>
 <p v-else-if="reward.quote" class="muted">{{t('ritual.price.'+reward.quote.code)}}</p>
 <div class="reward-choices"><button v-for="choice in ['buy','defer','skip']" :key="choice" :aria-pressed="reward.choice===choice" @click="reward.choice=reward.choice===choice?'':choice">{{t('ritual.'+choice)}}</button></div>
 </article><p v-if="!rewards.length" class="muted">{{t('ritual.empty')}}</p></div></template>
<style scoped>.ritual-tool{display:grid;gap:6px;font-size:12px}.ritual-tool p{margin:2px 0}.ritual-toolbar,.reward-cost,.reward-choices{display:flex;gap:5px;align-items:center;flex-wrap:wrap}.ritual-tool input{width:90px;min-width:0}.ritual-tool label{display:flex;align-items:center;gap:5px}.ritual-tool button{font-size:11px;padding:3px 6px;min-height:24px}.ritual-tool article{border:1px solid #625840;padding:6px;display:grid;gap:5px;background:#10151b80}.ritual-tool article header{display:flex;justify-content:space-between;gap:5px}.rarity-unique strong{color:#af6025}.rarity-rare strong{color:#ffff77}.rarity-magic strong{color:#9999ff}.best-ratio{color:#e6c46e}.reward-choices [aria-pressed=true]{background:#645333;border-color:#bc9b61}</style>
