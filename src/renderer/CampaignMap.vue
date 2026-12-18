<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { campaignGuide } from '../core/features/area-guide';
import { campaignSketches, sketchTransform } from '../core/features/campaign-layouts';
import { clampPanelPosition } from '../core/platform/window/panels';
import type { Lang, PanelPlacement, Point, Rect } from '../shared/types';
import PanelPin from './PanelPin.vue';
import CampaignMosaicPreview from './CampaignMosaicPreview.vue';

const props = defineProps<{ choices?:{id:string;areaId:string;kind:'sample'|'layout'}[];selectedChoice?:string;error?:string;mosaic?:import('../core/features/campaign-mosaic').CampaignMosaic;area?: string; language: Lang; viewport: Rect; position?: PanelPlacement; t:(key:string,vars?:Record<string,string|number>)=>string }>();
const emit = defineEmits<{ close:[];choose:[id:string] }>();
const api = window.marketRitual;
const root = ref<HTMLElement>();
const area = ref(props.mosaic?.areaId??props.area ?? '');
const choice = ref(0), rotation = ref(0), mirrored = ref(false), scale = ref(1), opacity = ref(40), pinned = ref(!!props.mosaic);
defineExpose({showControls:()=>{pinned.value=false;}});
const desired = ref<Point>(props.position ?? {x:90,y:100});
const size = ref(props.position?.size ?? {width:620,height:540});
const position = computed(()=>clampPanelPosition(desired.value,size.value,props.viewport));
const variants = computed(()=>campaignSketches.filter(sketch=>sketch.area===area.value));
const sketch = computed(()=>variants.value[choice.value]);
const available = [...new Set(campaignSketches.map(sketch=>sketch.area))];
const languageIndex = computed(()=>props.language==='ru'?0:1);
const mosaicTransform=computed(()=>({transform:`rotate(${rotation.value}deg) scale(${mirrored.value?-scale.value:scale.value},${scale.value})`,transformOrigin:'center center'}));
const transform = computed(()=>sketchTransform(rotation.value,mirrored.value,scale.value));
watch(()=>props.area,value=>{if(!props.mosaic)area.value=value??'';});
watch(()=>props.mosaic,value=>{if(value){area.value=value.areaId;pinned.value=true;}});
watch(area,()=>{choice.value=0;rotation.value=0;mirrored.value=false;scale.value=1;});
watch(pinned,()=>{void api.setInteractive(false);});
function save(){void api.setPanelPosition('campaignMap',position.value.x,position.value.y,size.value);}
let drag:{origin:Point;pointer:Point}|null=null;
function move(event:PointerEvent){if(drag)desired.value={x:drag.origin.x+event.clientX-drag.pointer.x,y:drag.origin.y+event.clientY-drag.pointer.y};}
function end(){if(drag){drag=null;save();}window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('blur',end);}
function start(event:PointerEvent){if(pinned.value||event.button!==0||(event.target as HTMLElement).closest('button,input,select'))return;drag={origin:{...position.value},pointer:{x:event.clientX,y:event.clientY}};window.addEventListener('pointermove',move);window.addEventListener('pointerup',end);window.addEventListener('blur',end);event.preventDefault();}
let resizeStart:{width:number;height:number}|undefined;
function beginResize(){if(root.value&&!pinned.value)resizeStart={width:root.value.offsetWidth,height:root.value.offsetHeight};}
function finishResize(){if(root.value&&resizeStart&&!pinned.value&&(root.value.offsetWidth!==resizeStart.width||root.value.offsetHeight!==resizeStart.height)){size.value={width:root.value.offsetWidth,height:root.value.offsetHeight};save();}resizeStart=undefined;}
function close(){void api.setInteractive(false);emit('close');}
onBeforeUnmount(()=>{end();void api.setInteractive(false);});
</script>

<template>
 <section ref="root" class="campaign-map" :class="{pinned}" :data-interactive-region="!pinned?'true':undefined" @mouseenter="!pinned&&api.setInteractive(true)" @mouseleave="api.setInteractive(false)" :style="{left:position.x+'px',top:position.y+'px',width:Math.min(size.width,viewport.width)+'px',height:Math.min(size.height,viewport.height)+'px'}" @pointerdown="beginResize" @pointerup="finishResize">
  <header class="ornate-panel" @pointerdown="start">
   <strong>⠿ {{t('campaignMap.title')}}</strong><span>{{campaignGuide[area]?.title[languageIndex] ?? t('campaignMap.unknown')}}</span>
   <PanelPin :pinned="pinned" :label="t(pinned?'areaGuide.unpin':'areaGuide.pin')" @toggle="pinned=!pinned"/><button :aria-label="t('areaGuide.close')" @click="close">×</button>
  </header>
  <div class="map-controls">
   <p class="tool-description">{{t('campaignMap.help')}}</p>
   <label v-if="choices?.length">{{t('campaignMap.area')}}<select :value="selectedChoice" @change="emit('choose',($event.target as HTMLSelectElement).value)"><option v-if="!selectedChoice" value="">{{t('campaignSamples.choose')}}</option><option v-for="(entry,index) in choices" :key="entry.id" :value="entry.id">{{campaignGuide[entry.areaId]?.title[languageIndex]??entry.areaId}} · {{index+1}}</option></select></label>
   <label v-else>{{t('campaignMap.area')}}<select v-model="area" :disabled="!available.length"><option v-if="!available.includes(area)" :value="area">{{campaignGuide[area]?.title[languageIndex]??t('campaignMap.unknown')}}</option><option v-for="id in available" :key="id" :value="id">{{campaignGuide[id]?.title[languageIndex]}}</option></select></label>
   <div class="variant-buttons"><button v-for="(variant,index) in variants" :key="variant.id" :class="{selected:index===choice}" :title="t(variant.clue)" @click="choice=index">{{t('campaignMap.variant',{n:index+1})}}</button></div>
   <div class="map-actions"><button :disabled="!mosaic&&!sketch" :title="t('campaignMap.rotate')" @click="rotation=(rotation+90)%360">↻</button><button :disabled="!mosaic&&!sketch" :class="{selected:mirrored}" @click="mirrored=!mirrored">{{t('campaignMap.mirror')}}</button><label>{{t('campaignMap.scale')}}<input v-model.number="scale" type="range" min="0.5" max="1.5" step="0.05"/></label><label>{{t('campaignMap.opacity')}}<input v-model.number="opacity" type="range" min="20" max="100" step="5"/></label></div>
  </div>
  <p v-if="error" class="sketch-warning">{{t(error)}}</p>
  <p v-if="!mosaic" class="sketch-warning">{{t(sketch?'campaignMap.unverified':'campaignMap.empty')}}</p>
  <CampaignMosaicPreview v-if="mosaic" class="live-mosaic" :style="mosaicTransform" :mosaic="mosaic" :t="t" quiet :opacity="opacity/100" :line-color="mosaic.colors?'#'+mosaic.colors.boundary.map(n=>n.toString(16).padStart(2,'0')).join(''):undefined" :frontier-color="mosaic.colors?'#'+mosaic.colors.frontier.map(n=>n.toString(16).padStart(2,'0')).join(''):undefined"/>
  <svg v-else-if="sketch" class="map-drawing" viewBox="0 0 500 420" :style="{opacity:opacity/100}" role="img" :aria-label="t('campaignMap.unverified')">
   <g :transform="transform"><path class="boundary" :d="sketch.outline"/><path v-for="(path,index) in sketch.paths" :key="index" class="route" :d="path"/>
    <g v-for="marker in sketch.markers" :key="marker.label" :class="['marker',marker.kind]" :transform="`translate(${marker.at.x} ${marker.at.y})`"><circle r="8"/><g :transform="`scale(${mirrored?-1:1} 1) rotate(${-rotation})`"><text y="-15" text-anchor="middle">{{t(marker.label)}}</text></g></g>
   </g>
  </svg>
 </section>
</template>

<style scoped>
.campaign-map{position:absolute;display:flex;flex-direction:column;min-width:320px;min-height:320px;max-width:100%;max-height:100%;resize:both;overflow:hidden;user-select:none;pointer-events:auto;font-size:12px;box-sizing:border-box}
.campaign-map.pinned{resize:none;pointer-events:none}.pinned header,.pinned .map-controls,.pinned .sketch-warning{visibility:hidden;pointer-events:none}.campaign-map header{position:relative;display:flex;align-items:center;gap:6px;flex-shrink:0;padding:7px 10px;background:var(--control-surface,#151b1e);pointer-events:auto;cursor:move}.pinned header{cursor:default}.campaign-map header strong{white-space:nowrap}.campaign-map header span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--control-gold)}
.campaign-map button{padding:3px 7px;min-height:24px}.map-controls{background:var(--control-surface,#151b1e);padding:8px;display:grid;gap:6px;flex-shrink:0}.tool-description{margin:0}.map-controls label{display:flex;align-items:center;gap:6px}.map-controls select{flex:1;min-width:0}.variant-buttons,.map-actions{display:flex;flex-wrap:wrap;gap:5px;align-items:center}.map-actions input{width:80px}.selected{border-color:var(--control-gold);background:var(--control-selected)}
.sketch-warning{flex-shrink:0;margin:3px 8px;padding:3px 6px;font-size:11px;background:#141a1ee6;color:#e3c78d;pointer-events:none}.live-mosaic{flex:1;min-height:0}.map-drawing{width:100%;flex:1;min-height:0;pointer-events:none;filter:drop-shadow(0 1px 2px #000)}.boundary{fill:none;stroke:#d9dee2;stroke-width:2}.route{fill:none;stroke:#c3a566;stroke-width:3;stroke-dasharray:6 5}.marker circle{fill:#151b1e;stroke:#d9dee2;stroke-width:2}.marker.boss circle{stroke:#e69a9a}.marker.exit circle{stroke:#8bbceb}.marker.clue circle{stroke:#d8ba73}.marker text{fill:#eee7db;font-size:12px;paint-order:stroke;stroke:#101719;stroke-width:4px;stroke-linejoin:round}
</style>
