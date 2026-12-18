<script setup lang="ts">
import CampaignContribution from './CampaignContribution.vue';
import {automaticCampaignArea} from '../core/features/campaign-minimap-area';
import {computed,onBeforeUnmount,onMounted,ref,watch} from 'vue';
import {campaignGuide} from '../core/features/area-guide';
import {trialAreaFromPoints,validTrialCaptureArea,type TrialCaptureArea} from '../core/features/trial-capture-area';
import {moveJoinedMarkers} from '../core/features/campaign-markers';
import {campaignMapDocument,documentMosaic,validCampaignMapDocument,type FragmentOffsets} from '../core/features/campaign-map-document';
import CampaignMosaicPreview from './CampaignMosaicPreview.vue';
import {CampaignMosaicBuilder,type CampaignMosaic} from '../core/features/campaign-mosaic';
import type {OverlayApi} from '../shared/ipc';
import type {Lang} from '../shared/types';
import type {Rect} from '../shared/types';
import {adjustStashFrame} from '../core/features/stash/frame-editor';
const props=defineProps<{language:Lang;t:(key:string,vars?:Record<string,string|number>)=>string}>();
const api=window.marketRitual;
const areaId=ref(''),note=ref(''),image=ref(''),imageSize=ref({width:0,height:0}),region=ref<TrialCaptureArea>(automaticCampaignArea()),selecting=ref(false),points=ref<{x:number;y:number}[]>([]),busy=ref(false),status=ref(''),folder=ref(''),count=ref(0),savedFile=ref('');
const builder=new CampaignMosaicBuilder(),mosaic=ref<CampaignMosaic|null>(null),mosaicError=ref(''),lineColor=ref('#b8b2ef'),frontierColor=ref('#6cb0e0'),lastSampleId=ref(''),colorPick=ref<'boundary'|'frontier'|null>(null),mosaicReason=ref('');
const importedId=ref(''),importInput=ref<HTMLInputElement|null>(null),layoutList=ref<{id:string;areaId:string}[]>([]),chosenLayout=ref(''),offsets=ref<FragmentOffsets>({});
async function saveImported(){if(!mosaic.value||!importedId.value||!api.saveCampaignLayout)return;await api.saveCampaignLayout(campaignMapDocument(mosaic.value),importedId.value);}
async function saveOffsets(next:FragmentOffsets){if(!mosaic.value)return;try{offsets.value=importedId.value?next:await api.saveCampaignOffsets?.(lastSampleId.value,next)??next;mosaic.value={...mosaic.value,offsets:offsets.value};if(importedId.value)await saveImported();}catch{status.value='campaignMarkers.saveError';}}
async function exportLayout(){if(!mosaic.value||!api.exportCampaignLayout)return;try{const file=await api.exportCampaignLayout(campaignMapDocument(mosaic.value));if(file){savedFile.value=file;status.value='campaignMosaic.exported';}}catch{status.value='campaignMosaic.documentError';}}
async function openLayout(id:string){if(busy.value||collecting.value||!api.readCampaignLayout)return;try{const document=await api.readCampaignLayout(id);importedId.value=id;restoredIdentity='';builder.reset();mosaic.value=documentMosaic(document,id);markers.value=document.markers;offsets.value=document.offsets;mosaicError.value='';}catch{status.value='campaignMosaic.documentError';}}
async function importLayout(event:Event){const input=event.target as HTMLInputElement,file=input.files?.[0];input.value='';if(!file||!api.saveCampaignLayout)return;try{if(file.size>8000000)throw Error('Large file');const document=JSON.parse(await file.text());if(!validCampaignMapDocument(document))throw Error('Invalid map');const result=await api.saveCampaignLayout(document);layoutList.value=await api.listCampaignLayouts?.()??[];chosenLayout.value=result.id;await openLayout(result.id);}catch{status.value='campaignMosaic.documentError';}}
const markers=ref<import('../core/features/campaign-markers').CampaignMarker[]>([]);
async function saveMarkers(next:import('../core/features/campaign-markers').CampaignMarker[]){if(!mosaic.value||(!importedId.value&&!lastSampleId.value))return;try{markers.value=importedId.value?next:await api.saveCampaignMarkers?.(lastSampleId.value,next)??next;if(mosaic.value)mosaic.value={...mosaic.value,markers:markers.value};if(importedId.value)await saveImported();}catch{status.value='campaignMarkers.saveError';}}
async function showMosaic(){if(!mosaic.value)return;try{if(importedId.value)await api.showCampaignLayout?.(importedId.value);else if(lastSampleId.value)await api.showCampaignMosaic?.(lastSampleId.value);}catch{status.value='campaignMosaic.showError';}}
const collecting=ref(false),collectInterval=ref(5),chapter=ref('');
watch(chapter,()=>{areaId.value='';});
const draftArea=ref<Rect|null>(null),areaStep=ref(5);
let areaDrag:{x:number;y:number;rect:Rect;mode:'position'|'size';scale:number}|null=null;
function stopAreaDrag(){areaDrag=null;window.removeEventListener('pointermove',moveAreaDrag);window.removeEventListener('pointerup',stopAreaDrag);window.removeEventListener('pointercancel',stopAreaDrag);window.removeEventListener('blur',stopAreaDrag);}
function startAreaDrag(event:PointerEvent,mode:'position'|'size'){
 if(!draftArea.value||busy.value)return;event.preventDefault();event.stopPropagation();
 const box=(event.currentTarget as Element).closest('svg')!.getBoundingClientRect();
 areaDrag={x:event.clientX,y:event.clientY,rect:{...draftArea.value},mode,scale:Math.min(box.width/imageSize.value.width,box.height/imageSize.value.height)};
 window.addEventListener('pointermove',moveAreaDrag);window.addEventListener('pointerup',stopAreaDrag);window.addEventListener('pointercancel',stopAreaDrag);window.addEventListener('blur',stopAreaDrag);
}
function moveAreaDrag(event:PointerEvent){if(!areaDrag||areaDrag.scale<=0)return;draftArea.value=adjustStashFrame(areaDrag.rect,areaDrag.mode,(event.clientX-areaDrag.x)/areaDrag.scale,(event.clientY-areaDrag.y)/areaDrag.scale,areaStep.value,imageSize.value,'normal');}
function cancelArea(){stopAreaDrag();draftArea.value=null;points.value=[];selecting.value=false;status.value='';}
function applyArea(){const r=draftArea.value;if(!r)return;const area=trialAreaFromPoints(imageSize.value.width,imageSize.value.height,{x:r.x,y:r.y},{x:r.x+r.width,y:r.y+r.height});if(!area){status.value='campaignSamples.tooSmall';return;}region.value=area;cancelArea();builder.reset();mosaic.value=null;status.value='campaignSamples.ready';}
function setDraftField(field:keyof Rect,event:Event){const value=(event.target as HTMLInputElement).valueAsNumber;if(draftArea.value&&Number.isFinite(value))draftArea.value={...draftArea.value,[field]:value};}
let restoredIdentity='';
async function changeDirectory(reset:boolean){if(busy.value||collecting.value||!api.chooseCampaignSampleDirectory)return;busy.value=true;try{const info=await api.chooseCampaignSampleDirectory(reset);if(info){folder.value=info.folder;count.value=info.count;lastSampleId.value=info.latest??'';savedFile.value='';builder.reset();mosaic.value=null;restoredIdentity='';}}catch{status.value='campaignSamples.loadError';}finally{busy.value=false;}}
let collectionTimer:ReturnType<typeof setTimeout>|undefined,collectionEpoch=0;
function stopCollection(){collecting.value=false;collectionEpoch++;clearTimeout(collectionTimer);void api.stopCampaignCollection?.().catch(()=>{});}
async function collectionTick(epoch:number){
 if(!active||!collecting.value||epoch!==collectionEpoch)return;
 busy.value=true;
 try{const result=await api.collectCampaignFrame?.();if(!active||!collecting.value||epoch!==collectionEpoch)return;
  if(result&&'error' in result&&['minimap-hidden','focus','no-game','target','busy','area-mismatch'].includes(result.error)){status.value='campaignSamples.collect.paused';}
  else{await applyResult(result??null,true);if(result&&'error' in result){stopCollection();}else status.value='campaignSamples.collect.running';}
 }catch{if(active){status.value='campaignSamples.captureError';stopCollection();}}
 finally{if(active)busy.value=false;if(active&&collecting.value&&epoch===collectionEpoch)collectionTimer=setTimeout(()=>{void collectionTick(epoch);},Math.max(2,collectInterval.value)*1000);}
}
async function startCollection(){
 if(busy.value||!areaId.value||!validRegion.value||!api.startCampaignCollection)return;
 const rgb=(value:string)=>[1,3,5].map(i=>parseInt(value.slice(i,i+2),16));
 try{const ok=await api.startCampaignCollection({areaId:areaId.value,area:{...region.value!},save:true,note:note.value.trim(),colors:{boundary:rgb(lineColor.value),frontier:rgb(frontierColor.value)}});if(!active)return;if(!ok){status.value='campaignSamples.collect.selectMinimap';return;}collecting.value=true;status.value='campaignSamples.collect.running';const epoch=++collectionEpoch;collectionTimer=setTimeout(()=>{void collectionTick(epoch);},1000);}catch{status.value='campaignSamples.captureError';}
}
let active=true;
const languageIndex=computed(()=>props.language==='ru'?0:1);
const areas=computed(()=>Object.entries(campaignGuide).filter(([id])=>chapter.value&&id.startsWith('g'+chapter.value+'_')).sort((a,b)=>a[1].title[languageIndex.value].localeCompare(b[1].title[languageIndex.value],props.language)));
const draftFields=['x','y','width','height'] as const;
const validRegion=computed(()=>region.value&&validTrialCaptureArea(region.value));
const rectangle=computed(()=>region.value?{x:region.value.left*imageSize.value.width,y:region.value.top*imageSize.value.height,width:region.value.width*imageSize.value.width,height:region.value.height*imageSize.value.height}:null);
async function refresh(){try{const info=await api.campaignSampleInfo?.();if(active&&info){folder.value=info.folder;count.value=info.count;if(!lastSampleId.value&&info.latest)lastSampleId.value=info.latest;if(info.area&&!selecting.value)region.value=info.area;}}catch{if(active)status.value='campaignSamples.loadError';}}
let stopShortcut:(()=>void)|undefined;
function arm(){if(api.armCampaignSample)void api.armCampaignSample(!busy.value&&!selecting.value&&areaId.value&&validRegion.value?{areaId:areaId.value,area:{...region.value!},save:true,note:note.value.trim()}:null).catch(()=>{});}
watch([areaId,region,note,busy,selecting],arm,{deep:true});
onMounted(()=>{void api.listCampaignLayouts?.().then(list=>{layoutList.value=list;});void refresh().then(()=>{if(active&&lastSampleId.value&&api.restoreCampaignMosaic&&api.readCampaignSample)void rebuild();});stopShortcut=api.onCampaignSampleResult?.(async result=>{if(!active||busy.value)return;busy.value=true;try{await applyResult(result,true);}catch{if(active)status.value='campaignSamples.captureError';}finally{if(active)busy.value=false;}});});
onBeforeUnmount(()=>{active=false;stopAreaDrag();stopCollection();stopShortcut?.();void api.armCampaignSample?.(null);if(busy.value)void api.cancelToolCapture?.();});
async function capture(save:boolean){
 if(busy.value||!areaId.value||!api.captureCampaignSample||(save&&!validRegion.value))return;
 const selectedArea=areaId.value,requestedRegion=region.value?{...region.value}:undefined;
 busy.value=true;status.value='campaignSamples.wait';savedFile.value='';
 try{
  const result=await api.captureCampaignSample({areaId:selectedArea,area:save?requestedRegion:undefined,save,note:note.value.trim()});
  await applyResult(result,save);
 }catch{if(active)status.value='campaignSamples.captureError';}
 finally{if(active)busy.value=false;}
}
async function applyResult(result:Awaited<ReturnType<NonNullable<OverlayApi['captureCampaignSample']>>>,save:boolean){
  if(!active)return;
  if(result&&'error' in result){status.value='campaignSamples.error.'+result.error;return;}
  if(!result||(save&&!result.sample))throw Error('Capture failed');
  const bitmap=new Image();bitmap.src=result.image;await bitmap.decode();if(!active)return;
  image.value=result.image;imageSize.value={width:bitmap.naturalWidth,height:bitmap.naturalHeight};
  points.value=[];selecting.value=!save;const editingArea=region.value?.automatic?automaticCampaignArea(imageSize.value.width,imageSize.value.height):region.value;draftArea.value=!save&&editingArea&&Math.abs(editingArea.aspect-imageSize.value.width/imageSize.value.height)<.02?{x:editingArea.left*imageSize.value.width,y:editingArea.top*imageSize.value.height,width:editingArea.width*imageSize.value.width,height:editingArea.height*imageSize.value.height}:null;
  if(save){savedFile.value=result.sample?.file??'';lastSampleId.value=result.sample?.meta.id??'';status.value='campaignSamples.saved';
   try{const canvas=document.createElement('canvas');canvas.width=bitmap.naturalWidth;canvas.height=bitmap.naturalHeight;const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)throw Error('Canvas unavailable');context.drawImage(bitmap,0,0);const pixels=context.getImageData(0,0,canvas.width,canvas.height);const color=[1,3,5].map(i=>parseInt(lineColor.value.slice(i,i+2),16));const meta=result.sample!.meta;importedId.value='';const colors={boundary:color,frontier:[1,3,5].map(i=>parseInt(frontierColor.value.slice(i,i+2),16))};const identity=JSON.stringify([meta.areaId,meta.instanceKey??meta.id,meta.captureArea,meta.image,colors]);let alreadyIncluded=false;if(restoredIdentity!==identity&&api.restoreCampaignMosaic){status.value='campaignSamples.restoring';const state=await api.restoreCampaignMosaic(meta.id,colors);if(!active)return;if(state){builder.restore(state);alreadyIncluded=state.sourceSampleId===meta.id;}else builder.reset();markers.value=await api.getCampaignMarkers?.(meta.id)??[];offsets.value=await api.getCampaignOffsets?.(meta.id)??{};if(state?.markerRebase?.length){const mapping=state.markerRebase,previousOffsets={...offsets.value};markers.value=markers.value.map(m=>{const join=mapping.find(j=>j.from===m.fragmentId);return join?{...m,fragmentId:join.to,x:m.x+join.dx,y:m.y+join.dy}:m;});offsets.value={};for(const join of mapping){const before=previousOffsets[join.from];if(before&&!offsets.value[join.to])offsets.value[join.to]={x:before.x-join.dx,y:before.y-join.dy};}await api.saveCampaignMarkers?.(meta.id,markers.value);await api.saveCampaignOffsets?.(meta.id,offsets.value);}if(state?.joins?.length){markers.value=moveJoinedMarkers(markers.value,state.joins);for(const join of state.joins)delete offsets.value[join.from];await api.saveCampaignMarkers?.(meta.id,markers.value);await api.saveCampaignOffsets?.(meta.id,offsets.value);}restoredIdentity=identity;status.value='campaignSamples.saved';}const next=alreadyIncluded?builder.view(colors):builder.add(pixels,meta.areaId,meta.instanceKey??meta.id,color,[1,3,5].map(i=>parseInt(frontierColor.value.slice(i,i+2),16)));if(next.joins?.length){markers.value=moveJoinedMarkers(markers.value,next.joins);for(const join of next.joins)delete offsets.value[join.from];await api.saveCampaignMarkers?.(meta.id,markers.value);await api.saveCampaignOffsets?.(meta.id,offsets.value);}next.offsets=offsets.value;next.markers=markers.value;next.sourceSampleId=meta.id;mosaic.value=next;mosaicError.value='';if(api.saveCampaignMosaic)await api.saveCampaignMosaic(meta.id,JSON.parse(JSON.stringify(next)));}catch(error){mosaicError.value='campaignMosaic.error';mosaicReason.value=error instanceof Error?error.message:String(error);}
   await refresh();}else status.value='campaignSamples.select';

}
async function rebuild(){if(busy.value||!lastSampleId.value||!api.readCampaignSample)return;busy.value=true;builder.reset();restoredIdentity='';mosaic.value=null;try{const result=await api.readCampaignSample(lastSampleId.value);if(result&&'sample' in result&&result.sample){chapter.value=/^g([1-6])_/u.exec(result.sample.meta.areaId)?.[1]??'';await Promise.resolve();areaId.value=result.sample.meta.areaId;}await applyResult(result,true);}catch(error){mosaicError.value='campaignMosaic.error';mosaicReason.value=error instanceof Error?error.message:String(error);}finally{if(active)busy.value=false;}}
async function pick(event:MouseEvent){
 if((!selecting.value&&!colorPick.value)||busy.value||(!colorPick.value&&draftArea.value))return;
 const svg=event.currentTarget as SVGSVGElement,box=svg.getBoundingClientRect();
 const scale=Math.min(box.width/imageSize.value.width,box.height/imageSize.value.height),ox=(box.width-imageSize.value.width*scale)/2,oy=(box.height-imageSize.value.height*scale)/2;
 const point={x:(event.clientX-box.left-ox)/scale,y:(event.clientY-box.top-oy)/scale};if(point.x<0||point.y<0||point.x>=imageSize.value.width||point.y>=imageSize.value.height)return;
 if(colorPick.value){const target=colorPick.value;const bitmap=new Image();bitmap.src=image.value;await bitmap.decode();if(!active)return;const canvas=document.createElement('canvas');canvas.width=bitmap.naturalWidth;canvas.height=bitmap.naturalHeight;const context=canvas.getContext('2d');if(!context)return;context.drawImage(bitmap,0,0);const rgb=context.getImageData(Math.floor(point.x),Math.floor(point.y),1,1).data;const value='#'+[rgb[0]!,rgb[1]!,rgb[2]!].map(n=>n.toString(16).padStart(2,'0')).join('');if(target==='boundary')lineColor.value=value;else frontierColor.value=value;colorPick.value=null;builder.reset();mosaic.value=null;return;}
 points.value.push(point);
 if(points.value.length===2){const area=trialAreaFromPoints(imageSize.value.width,imageSize.value.height,points.value[0]!,points.value[1]!);if(area){draftArea.value={x:area.left*imageSize.value.width,y:area.top*imageSize.value.height,width:area.width*imageSize.value.width,height:area.height*imageSize.value.height};points.value=[];status.value='campaignSamples.edit.help';}else{points.value=[];status.value='campaignSamples.tooSmall';}}
}
</script>
<template>
 <div class="campaign-samples">
  <p class="tool-description">{{t('campaignSamples.help')}}</p><CampaignContribution :t="t"/>
  <div class="sample-actions"><button :disabled="busy||collecting" @click="changeDirectory(false)">{{t('campaignSamples.storage.choose')}}</button><button :disabled="busy||collecting" @click="changeDirectory(true)">{{t('campaignSamples.storage.default')}}</button></div><p class="sample-path">{{folder}}</p>
  <details class="description-spoiler"><summary>{{t('descriptionSpoiler.title')}}</summary><div class="description-spoiler-body">
   <p class="tool-description">{{t('campaignSamples.storage.warning')}}</p>
   <p class="tool-description">{{t('campaignSamples.manualHelp')}}</p><p class="tool-description">{{t('campaignSamples.autoHelp')}}</p>
   <p class="tool-description">{{t('campaignSamples.areaHelp')}} {{t('campaignSamples.folders')}}</p>
   <ol class="sample-steps"><li>{{t('campaignSamples.step1')}}</li><li>{{t('campaignSamples.step2')}}</li><li>{{t('campaignSamples.step3')}}</li></ol>
   <p class="muted">{{t('campaignMosaic.shortcut')}}</p>
  </div></details>
  <div class="sample-location"><label>{{t('campaignSamples.chapter')}}<select v-model="chapter" :disabled="busy||collecting"><option value="">{{t('campaignSamples.chooseChapter')}}</option><option v-for="act in [1,2,3,4,5,6]" :key="act" :value="String(act)">{{t('campaignRewards.act',{act})}}</option></select></label>
  <label>{{t('campaignSamples.locations')}}<select v-model="areaId" :disabled="busy||collecting||!chapter"><option value="">{{t('campaignSamples.choose')}}</option><option v-for="[id,entry] in areas" :key="id" :value="id">{{entry.title[languageIndex]}}</option></select></label></div>
  <label>{{t('campaignSamples.note')}}<input v-model="note" maxlength="300" :disabled="busy||collecting" :placeholder="t('campaignSamples.noteHint')"/></label>
  <div class="sample-colors">
   <div v-for="kind in ['boundary','frontier'] as const" :key="kind" class="line-color" role="group" :aria-label="t(kind==='boundary'?'campaignMosaic.color':'campaignMosaic.frontierColor')">
    <span>{{t(kind==='boundary'?'campaignMosaic.color':'campaignMosaic.frontierColor')}}</span>
    <input type="color" :value="kind==='boundary'?lineColor:frontierColor" :aria-label="t(kind==='boundary'?'campaignMosaic.color':'campaignMosaic.frontierColor')" :disabled="busy||collecting" @input="kind==='boundary'?lineColor=($event.target as HTMLInputElement).value:frontierColor=($event.target as HTMLInputElement).value" @change="builder.reset();mosaic=null"/>
    <button v-if="image" class="color-picker" :disabled="busy||collecting" :title="t('campaignMosaic.pick')" :aria-label="t('campaignMosaic.pick')+' — '+t(kind==='boundary'?'campaignMosaic.color':'campaignMosaic.frontierColor')" :class="{selected:colorPick===kind}" @click="colorPick=kind"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12 3 5 5M11 5l4 4-8 8H3v-4zM13 3l2-2 4 4-2 2"/></svg></button>
   </div>
  </div>
  <div class="sample-actions"><button :disabled="busy||collecting||!areaId" @click="capture(false)">{{t('campaignSamples.calibrate')}}</button><button :disabled="busy||collecting||selecting" @click="region=automaticCampaignArea();builder.reset();mosaic=null">{{t('campaignSamples.automaticArea')}}</button><button :disabled="busy||collecting||selecting||!areaId||!validRegion" @click="capture(true)">{{t('campaignSamples.capture')}}</button><button v-if="busy" @click="api.cancelToolCapture?.()">{{t('capture.cancel')}}</button></div>
<button v-if="lastSampleId" :disabled="busy||collecting" @click="rebuild">{{t('campaignMosaic.rebuild')}}</button>
  <p v-if="colorPick" class="muted">{{t('campaignMosaic.pickHelp')}}</p>
  <div class="sample-actions"><button v-if="!collecting" :disabled="busy||selecting||!areaId||!validRegion" @click="startCollection">{{t('campaignSamples.collect.start')}}</button><button v-else @click="stopCollection">{{t('campaignSamples.collect.stop')}}</button><label>{{t('campaignSamples.collect.interval')}}<select v-model.number="collectInterval" :disabled="collecting"><option :value="2">2</option><option :value="5">5</option><option :value="10">10</option></select></label></div>
  <p v-if="status" :class="status==='campaignSamples.saved'?'success':'muted'" role="status">{{t(status)}}</p>
  <div v-if="selecting" class="area-editor">
   <p class="muted">{{t('campaignSamples.edit.help')}}</p>
   <div v-if="draftArea" class="region-fields"><label v-for="field in draftFields" :key="field">{{t('campaignSamples.edit.'+field)}}<input type="number" :step="areaStep" :value="Math.round(draftArea[field])" @input="setDraftField(field,$event)"/></label></div>
   <div class="sample-actions"><label>{{t('campaignSamples.edit.step')}}<select v-model.number="areaStep"><option :value="1">1</option><option :value="5">5</option><option :value="10">10</option></select></label><button v-if="draftArea" @click="draftArea=null;points=[]">{{t('campaignSamples.edit.corners')}}</button><button :disabled="!draftArea" @click="applyArea">{{t('campaignSamples.edit.apply')}}</button><button @click="cancelArea">{{t('campaignSamples.edit.cancel')}}</button></div>
  </div>
  <svg v-if="image" class="sample-preview" :class="{selecting:selecting||!!colorPick}" :viewBox="`0 0 ${imageSize.width} ${imageSize.height}`" :style="{aspectRatio:`${imageSize.width}/${imageSize.height}`}" :aria-label="t('campaignSamples.preview')" @click="pick"><image :href="image" :width="imageSize.width" :height="imageSize.height"/><g v-if="selecting&&draftArea"><rect class="area-move" v-bind="draftArea" @pointerdown="startAreaDrag($event,'position')"/><rect class="area-resize" :x="draftArea.x+draftArea.width-10" :y="draftArea.y+draftArea.height-10" width="20" height="20" @pointerdown="startAreaDrag($event,'size')"/></g><circle v-for="(point,index) in points" :key="index" :cx="point.x" :cy="point.y" r="4"/></svg>
  <div class="sample-actions"><button :disabled="busy||collecting" @click="importInput?.click()">{{t('campaignMosaic.import')}}</button><button :disabled="busy||!mosaic?.fragments.length" @click="exportLayout">{{t('campaignMosaic.export')}}</button><input ref="importInput" type="file" accept=".json,application/json" hidden @change="importLayout"/><select v-if="layoutList.length" v-model="chosenLayout" :disabled="busy||collecting" :aria-label="t('campaignMosaic.library')" @change="openLayout(chosenLayout)"><option value="">{{t('campaignMosaic.library')}}</option><option v-for="entry in layoutList" :key="entry.id" :value="entry.id">{{campaignGuide[entry.areaId]?.title[languageIndex]}} · {{entry.id.slice(0,8)}}</option></select></div>
  <CampaignMosaicPreview v-if="mosaic" :mosaic="mosaic" :t="t" :line-color="lineColor" :frontier-color="frontierColor" editable @markers="saveMarkers" @offsets="saveOffsets"/>
<button v-if="mosaic?.fragments.length&&!mosaicError" :disabled="busy" @click="showMosaic">{{t('campaignMosaic.show')}}</button>
  <p v-if="mosaicError" class="warn">{{t(mosaicError)}} <span v-if="mosaicReason">{{t('campaignMosaic.reason',{reason:mosaicReason.slice(0,160)})}}</span></p>
  <p v-if="!validRegion&&region" class="warn">{{t('campaignSamples.invalidArea')}}</p>
  <p class="muted">{{t('campaignSamples.count',{count})}}</p><p v-if="savedFile" class="sample-path">{{savedFile}}</p><p v-else-if="folder" class="sample-path">{{folder}}</p>
 </div>
</template>
<style scoped>
.campaign-samples{display:grid;gap:8px;font-size:12px}.campaign-samples p{margin:0}.sample-steps{margin:0;padding-left:22px;color:var(--muted);line-height:1.6}.sample-colors{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center}.line-color{display:flex;align-items:center;gap:6px;min-width:0}.line-color input[type=color]{width:38px;height:26px;min-height:26px;padding:3px;flex-shrink:0}.color-picker{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;min-height:26px;padding:4px;flex-shrink:0}.color-picker svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.5}.color-picker.selected{border-color:var(--control-gold);background:var(--control-selected)}.sample-location{display:grid;grid-template-columns:minmax(90px,1fr) minmax(0,3fr);gap:8px}.campaign-samples label{display:grid;gap:4px;min-width:0}.sample-actions{display:flex;flex-wrap:wrap;gap:6px}.sample-actions button{min-height:26px;padding:3px 7px}.region-fields{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.region-fields input{width:100%;min-width:0}.sample-preview{display:block;width:100%;max-height:440px;background:#0b0e11}.sample-preview.selecting{cursor:crosshair}.sample-preview rect{fill:#cfb56c1a;stroke:#cfb56c;stroke-width:2;pointer-events:none}.sample-preview rect.area-move{pointer-events:all;cursor:move;touch-action:none}.sample-preview rect.area-resize{pointer-events:all;cursor:nwse-resize;touch-action:none;fill:#cfb56c}.area-editor{display:grid;gap:8px;padding:8px;border:1px solid var(--control-border);border-radius:4px}.sample-preview circle{fill:#cfb56c;pointer-events:none}.sample-path{overflow-wrap:anywhere;color:var(--muted);font-size:11px}.success{color:var(--ok)}
</style>
