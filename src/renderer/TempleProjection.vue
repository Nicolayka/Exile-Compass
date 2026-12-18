<script setup lang="ts">
import {computed,ref,onBeforeUnmount} from 'vue';
import PanelPin from './PanelPin.vue';
import {templeScanPoint} from '../core/features/temple-scan';
import {templeRooms,templeRoute,templeRelations,adjacentTemple,type TemplePlan,type TempleRoomId} from '../core/features/temple';
const props=defineProps<{plan:TemplePlan;candidate?:TempleRoomId;language:string;t:(key:string)=>string;viewport:{width:number;height:number};position?:{x:number;y:number}}>();
const emit=defineEmits<{close:[]}>();
const api=window.marketRitual,pinned=ref(false),opacity=ref(70),labels=ref(true),hints=ref(true),point=ref(props.position??{x:16,y:70});
const name=(id:TempleRoomId)=>templeRooms[id][props.language==='en'?'en':'ru'];
const xy=(id:number)=>props.plan.scan?templeScanPoint(props.plan.scan.axes,id):{x:0,y:0};
const labelWidth=computed(()=>{const a=props.plan.scan?.axes;if(!a)return 100;return Math.min(130,Math.hypot((a.right.x-a.origin.x)*props.viewport.width,(a.right.y-a.origin.y)*props.viewport.height)/8*.9);});
const route=computed(()=>props.plan.goal===null?[]:templeRoute(props.plan,76,props.plan.goal)??[]);
const candidates=computed(()=>!props.candidate?[]:Array.from({length:81},(_,id)=>id).filter(id=>!props.plan.cells.some(c=>c.id===id)&&props.plan.cells.some(c=>adjacentTemple(id,c.id)&&(templeRelations(props.candidate!,c.room).length||templeRelations(c.room,props.candidate!).length))));
let drag:{x:number;y:number;origin:{x:number;y:number}}|null=null;
function move(e:PointerEvent){if(drag)point.value={x:Math.min(Math.max(0,drag.origin.x+e.clientX-drag.x),Math.max(0,props.viewport.width-250)),y:Math.min(Math.max(0,drag.origin.y+e.clientY-drag.y),Math.max(0,props.viewport.height-80))};}
function end(){if(drag){drag=null;void api.setPanelPosition('templeProjection',point.value.x,point.value.y);}window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('blur',end);}
function start(e:PointerEvent){if(pinned.value||e.button!==0||(e.target as HTMLElement).closest('button'))return;drag={x:e.clientX,y:e.clientY,origin:{...point.value}};window.addEventListener('pointermove',move);window.addEventListener('pointerup',end);window.addEventListener('blur',end);e.preventDefault();}
onBeforeUnmount(()=>{end();void api.setInteractive(false);});
</script>
<template><div class="temple-projection" data-overlay-panel="templeProjection">
 <svg v-if="plan.scan" class="temple-projection-drawing" :viewBox="`0 0 ${viewport.width} ${viewport.height}`" preserveAspectRatio="none" :style="{opacity:opacity/100}" aria-hidden="true">
 <line v-for="([a,b],i) in plan.links" :key="i" :x1="xy(a).x*viewport.width" :y1="xy(a).y*viewport.height" :x2="xy(b).x*viewport.width" :y2="xy(b).y*viewport.height" :class="{route:route.includes(a)&&route.includes(b)}"/>
 <circle v-for="c in plan.cells" :key="c.id" :cx="xy(c.id).x*viewport.width" :cy="xy(c.id).y*viewport.height" r="10" :class="[c.mark??'neutral',{goal:plan.goal===c.id}]"/>
 <template v-if="hints"><circle v-for="id in candidates" :key="id" :cx="xy(id).x*viewport.width" :cy="xy(id).y*viewport.height" r="6" class="good hint"/></template>
 </svg>
 <div v-if="labels" class="temple-projection-labels" :style="{opacity:opacity/100}"><span v-for="c in plan.cells" :key="c.id" :style="{left:xy(c.id).x*100+'%',top:xy(c.id).y*100+'%',maxWidth:labelWidth+'px'}" :class="c.mark">{{name(c.room)}} T{{c.tier}}</span></div>
 <section class="card floating ornate-panel temple-projection-controls" :style="{left:point.x+'px',top:point.y+'px'}" @mouseenter="api.setInteractive(true)" @mouseleave="api.setInteractive(false)"><header @pointerdown="start"><strong>⠿ {{t('temple.projection')}}</strong><PanelPin :pinned="pinned" :label="t(pinned?'areaGuide.unpin':'areaGuide.pin')" @toggle="pinned=!pinned"/><button :title="t('price.compare.close')" @click="emit('close')">×</button></header><div v-if="!pinned" class="projection-options"><label>{{t('temple.projectionOpacity')}}<input v-model.number="opacity" type="range" min="20" max="100"/></label><label class="check"><input v-model="labels" type="checkbox"/>{{t('temple.projectionLabels')}}</label><label class="check"><input v-model="hints" type="checkbox"/>{{t('temple.projectionHints')}}</label><p class="muted">{{t('temple.projectionHelp')}}</p></div></section>
</div></template>
<style scoped>
.temple-projection{position:absolute;inset:0;pointer-events:none;user-select:none}.temple-projection-drawing,.temple-projection-labels{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.temple-projection-drawing line{stroke:#b7c3ca;stroke-width:2;vector-effect:non-scaling-stroke}.temple-projection-drawing line.route{stroke:#58c98a;stroke-width:3}.temple-projection-drawing circle{stroke:#cbd2d8;stroke-width:2;fill:transparent;vector-effect:non-scaling-stroke}.temple-projection-drawing circle.good{stroke:#58c98a}.temple-projection-drawing circle.danger{stroke:#f17f77}.temple-projection-drawing circle.avoid{stroke:#e6a94a;stroke-dasharray:3 2}.temple-projection-drawing circle.goal{stroke:#6ea8ff;stroke-width:4}.temple-projection-labels span{position:absolute;transform:translate(-50%,14px);max-width:130px;overflow-wrap:anywhere;text-align:center;font-size:10px;line-height:1.15;color:#e8ecf4;text-shadow:0 1px 2px #000,1px 0 2px #000}.temple-projection-labels span.good{color:#58c98a}.temple-projection-labels span.danger{color:#f17f77}.temple-projection-labels span.avoid{color:#e6a94a}.temple-projection-controls{width:280px;max-width:95vw;margin:0;padding:6px;pointer-events:auto;font-size:11px}.temple-projection-controls header{display:flex;align-items:center;gap:4px;cursor:move}.temple-projection-controls header strong{flex:1}.temple-projection-controls button{padding:1px 4px;min-height:20px}.projection-options{display:grid;gap:5px}.projection-options label{display:flex;gap:5px;align-items:center}.projection-options input[type=range]{min-width:0;flex:1}.projection-options p{margin:0}
</style>
