<script setup lang="ts">
import MechanicHelp from './MechanicHelp.vue';
import { ref,watch } from 'vue';
import {useItemCapture} from './use-item-capture';
import UtilityWindow from './UtilityWindow.vue';
import ItemComparison from './ItemComparison.vue';
import { parseItemString } from '../core/features/price-check/item-parser';
import { copiedComparison } from '../core/features/price-check/comparison-snapshots';
import { matchItemStats } from '../core/features/market-api/stat-catalog';
import type { ComparisonEntry } from '../core/features/price-check/comparison';
import type { Point, PanelPlacement } from '../shared/types';
defineOptions({inheritAttrs:false});
const props = defineProps<{ t: (key:string, vars?:Record<string,string|number>)=>string; language:'ru'|'en'; position?:PanelPlacement;initialText?:string;seedId?:number }>();
const emit = defineEmits<{ close:[]; move:[position:Point];resize:[placement:PanelPlacement] }>();
const entries = ref<ComparisonEntry[]>([]), type = ref('');
const {busy,remaining:seconds,notice:error,read,cancel}=useItemCapture();
function addText(text:string){
 if(entries.value.length>=5){error.value='price.compare.limit';return;}
 const parsed=parseItemString(text);
 if(!parsed.itemClass||!parsed.baseType||!parsed.rarity){error.value='tools.invalidItem';return;}
 if(type.value&&type.value!==parsed.itemClass){error.value='inventory.typeMismatch';return;}
 type.value=parsed.itemClass;error.value='';entries.value.push({id:crypto.randomUUID(),item:copiedComparison(parsed,matchItemStats(parsed)),seller:props.t('inventory.item',{count:entries.value.length+1})});
}
watch(()=>[props.initialText,props.seedId] as const,([text])=>{if(text)addText(text);},{immediate:true});
async function capture(){if(entries.value.length>=5)return;const result=await read();if(result)addText(result.text);}
function remove(id:string) {entries.value=entries.value.filter(item=>item.id!==id);if(!entries.value.length) type.value='';}
</script>
<template>
  <ItemComparison layout-name="inventory" v-bind="$attrs" v-if="entries.length" :own="entries[0]!.item" :base-id="entries[0]!.id" :base-label="entries[0]!.seller ?? undefined" :found="entries[1]?.item" :primary-id="entries[1]?.id" :seller="entries[1]?.seller" :additional="entries.slice(2)" :local-only="true" :selected="[]" :language="language" :position="position" :t="t" @close="emit('close')" @move="emit('move',$event)" @resize="emit('resize',$event)" @remove="remove">
    <template #actions><button :disabled="busy || entries.length>=5" @click="capture">{{t('inventory.add')}} · {{entries.length}}/5</button><button v-if="busy" @click="cancel">{{t('capture.cancel')}}</button><span v-if="busy" role="status">{{seconds ? t('tools.captureCountdown',{seconds}) : t('tools.capturing')}}</span><span v-if="error && !busy" class="warn" role="status">{{t(error)}}</span></template>
  </ItemComparison>
  <UtilityWindow v-else v-bind="$attrs" name="inventory" :title="t('inventory.title')" :t="t" :position="position" @close="emit('close')">
    <p class="tool-description">{{t('inventory.help')}} <MechanicHelp topic="compare" :t="t"/></p><button :disabled="busy" @click="capture">{{t('inventory.add')}}</button>
    <p v-if="busy" role="status">{{seconds ? t('tools.captureCountdown',{seconds}) : t('tools.capturing')}}</p><p v-if="error && !busy" class="warn" role="status">{{t(error)}}</p>
  </UtilityWindow>
</template>
<style scoped>.inventory-empty{width:340px;padding:12px;font-size:12px;}.inventory-empty header{display:flex;justify-content:space-between;align-items:center}.inventory-empty p{margin:6px 0}.inventory-empty button{font-size:12px;padding:3px 7px}</style>
