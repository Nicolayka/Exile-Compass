<script setup lang="ts">
import { ref,computed,onBeforeUnmount,onMounted,nextTick,watch,type CSSProperties } from 'vue';
import {activeLayout,livePins} from './layout-state';
import PanelPin from './PanelPin.vue';
import { clampPanelPosition } from '../core/platform/window/panels';
import type { Point } from '../shared/types';
const props=defineProps<{name:string;title:string;t:(key:string)=>string;position?:Point&{size?:{width:number;height:number}}}>();
const emit=defineEmits<{close:[]}>();
const api=window.marketRitual;
const root=ref<HTMLElement>(), pinned=ref(false),point=ref<Point>(props.position??{x:60,y:90});
const size=ref(props.position?.size??{width:420,height:0});
const style=computed<CSSProperties>(()=>({left:point.value.x+'px',top:point.value.y+'px',width:size.value.width+'px',height:size.value.height?size.value.height+'px':undefined,resize:pinned.value?'none':'both'}));
watch(pinned,value=>{livePins[props.name]=value;},{immediate:true});
watch(()=>props.position,p=>{if(p){point.value={x:p.x,y:p.y};if(p.size)size.value={...p.size};}});
watch(activeLayout,l=>{if(l){pinned.value=!!l.pins[props.name];const p=l.panels[props.name];if(p){point.value={x:p.x,y:p.y};if(p.size)size.value={...p.size};}}},{immediate:true});
// Restore enough height for the initial content, even with an old undersized profile.
onMounted(async()=>{
 await nextTick();
 if(!root.value)return;
 const body=root.value.querySelector<HTMLElement>('.utility-body');
 if(!body)return;
 const chrome=root.value.offsetHeight-body.clientHeight;
 const height=Math.min(Math.max(root.value.offsetHeight,body.scrollHeight+chrome),innerHeight*.9);
 size.value={...size.value,height};
 point.value=clampPanelPosition(point.value,{width:root.value.offsetWidth,height},{x:0,y:0,width:innerWidth,height:innerHeight});
});
let beforeResize:{width:number;height:number}|null=null;
function beginResize(){if(root.value)beforeResize={width:root.value.offsetWidth,height:root.value.offsetHeight};}
function finishResize(){
 if(root.value&&beforeResize&&!pinned.value&&(root.value.offsetWidth!==beforeResize.width||root.value.offsetHeight!==beforeResize.height))save();
 beforeResize=null;
}
let drag:{x:number;y:number;origin:Point}|null=null;
function move(e:PointerEvent){if(!drag||!root.value)return;point.value=clampPanelPosition({x:drag.origin.x+e.clientX-drag.x,y:drag.origin.y+e.clientY-drag.y},{width:root.value.offsetWidth,height:root.value.offsetHeight},{x:0,y:0,width:innerWidth,height:innerHeight});}
function save(){if(!root.value)return;size.value={width:root.value.offsetWidth,height:root.value.offsetHeight};void window.marketRitual.setPanelPosition(props.name,point.value.x,point.value.y,{width:Math.round(root.value.offsetWidth),height:Math.round(root.value.offsetHeight)});}
function end(){if(drag){drag=null;save();}window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('blur',end);}
function start(e:PointerEvent){if(pinned.value||e.button!==0||(e.target as HTMLElement).closest('button'))return;drag={x:e.clientX,y:e.clientY,origin:{...point.value}};window.addEventListener('pointermove',move);window.addEventListener('pointerup',end);window.addEventListener('blur',end);e.preventDefault();}
function focus(e:FocusEvent){if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||e.target instanceof HTMLTextAreaElement)void window.marketRitual.setMarketInputFocus(true);}
onBeforeUnmount(()=>{end();void window.marketRitual.setMarketInputFocus(false);});
</script>
<template><section ref="root" class="card floating ornate-panel utility-window" :style="style" @keydown.esc.stop="emit('close')" @mouseenter="api.setInteractive(true)" @mouseleave="api.setInteractive(false)" @focusin="focus" @focusout="api.setMarketInputFocus(false)" @pointerdown="beginResize" @pointerup="finishResize">
 <header @pointerdown="start"><strong>⠿ {{title}}</strong><div><PanelPin :pinned="pinned" :label="t(pinned?'areaGuide.unpin':'areaGuide.pin')" @toggle="pinned=!pinned"/><button class="close" :title="t('price.compare.close')" :aria-label="t('price.compare.close')" @click="emit('close')">×</button></div></header><div class="utility-body"><slot/></div>
</section></template>
<style scoped>.utility-window{min-width:300px;min-height:180px;max-width:95vw;max-height:90vh;padding:8px;display:flex;flex-direction:column;overflow:hidden;box-sizing:border-box;font-size:12px;user-select:none}.utility-window>header{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;cursor:move}.utility-window>header>div{display:flex;gap:4px}.utility-window>header button{min-height:22px;padding:2px 6px}.utility-body{flex:1 1 auto;min-width:0;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable}</style>
