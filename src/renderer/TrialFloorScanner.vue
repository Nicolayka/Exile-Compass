<script setup lang="ts">
import {trialAreaFromPoints,type TrialCaptureArea} from '../core/features/trial-capture-area';
import {adjustStashFrame} from '../core/features/stash/frame-editor';
import type {Rect} from '../shared/types';
import MechanicHelp from './MechanicHelp.vue';
import {editTrialLink,nearestTrialRoom,trialLink,type TrialLink} from '../core/features/trial-links';
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue';
import { calibrateFloor, floorPlan, scanTrialFloor, scanTrialFloorAuto, type FloorCalibration, type ScanPoint } from '../core/features/trial-scan';
import type { TrialRoom } from '../core/features/endgame';

const props = defineProps<{ t: (key: string, vars?: Record<string, string | number>) => string; hasPlan: boolean }>();
const emit = defineEmits<{ apply: [rooms: TrialRoom[]] }>();
const calibration = defineModel<FloorCalibration | undefined>('calibration');
const captureArea=defineModel<TrialCaptureArea|undefined>('captureArea');
const selectingArea=ref(false);
const draftArea=ref<Rect|null>(null),areaStep=ref(5);
let areaDrag:{x:number;y:number;rect:Rect;mode:'position'|'size';id:number;handle:Element}|null=null;
const api = window.marketRitual;
const image = ref('');
const pixels = shallowRef<ImageData>();
const points = ref<ScanPoint[]>([]);
const calibrating = ref(false);
const pending = ref(false);
const screen = ref<SVGSVGElement>();
const status = ref('');
const nodes = shallowRef<ReturnType<typeof scanTrialFloor>>([]);
const editingLinks=ref(false),firstRoom=ref<number>(),selectedLink=ref<TrialLink>();
const linkHistory=shallowRef<(typeof nodes.value)[]>([]);
const linkDrag=ref<{fixed:number;x:number;y:number;pointerId:number;snap?:number;previous?:TrialLink}>();
const draftConnection=computed(()=>{
 const draft=linkDrag.value;if(!draft)return;
 const from=nodes.value.find(n=>n.id===draft.fixed),to=nodes.value.find(n=>n.id===draft.snap);
 return from?{from,to:to??{x:draft.x,y:draft.y}}:undefined;
});
const selectedEndpoints=computed(()=>selectedLink.value?nodes.value.filter(n=>n.id===selectedLink.value!.from||n.id===selectedLink.value!.to):[]);
const direction = ref<FloorCalibration['direction']>(calibration.value?.direction ?? 'right');
const directions = ['right', 'down', 'left', 'up'] as const;
const steps = ['center', 'edge', 'path'] as const;
const connections = computed(() => nodes.value.flatMap(room => room.parents.flatMap(id => {
  const parent = nodes.value.find(point => point.id === id);
  return parent ? [{ room, parent }] : [];
})));
let active = true;
onBeforeUnmount(() => { active = false; stopAreaDrag(); stopLinkDrag(); });
function clearLinkEditor(){stopLinkDrag();firstRoom.value=undefined;selectedLink.value=undefined;linkHistory.value=[];editingLinks.value=false;}
function toggleLinkEditor(){stopLinkDrag();editingLinks.value=!editingLinks.value;firstRoom.value=undefined;selectedLink.value=undefined;}
function changeLink(link:TrialLink,action:'add'|'remove'|'toggle',previous?:TrialLink){
 const next=editTrialLink(nodes.value,link,action,previous);
 if(JSON.stringify(next)===JSON.stringify(nodes.value))return;
 linkHistory.value=[...linkHistory.value.slice(-29),nodes.value];nodes.value=next;status.value='endgame.scan.linksChanged';
 firstRoom.value=undefined;selectedLink.value=undefined;
}
function undoLink(){const last=linkHistory.value.at(-1);if(last){nodes.value=last;linkHistory.value=linkHistory.value.slice(0,-1);status.value='endgame.scan.linksChanged';firstRoom.value=undefined;selectedLink.value=undefined;}}
function linkPoint(event:PointerEvent){
 if(!screen.value||!pixels.value)return;
 const rect=screen.value.getBoundingClientRect();if(!rect.width||!rect.height)return;
 const x=(event.clientX-rect.x)*pixels.value.width/rect.width,y=(event.clientY-rect.y)*pixels.value.height/rect.height;
 const tolerance=Math.max(14*pixels.value.width/rect.width,(nodes.value[0]?.radius??10)*0.7);
 return {x,y,snap:nearestTrialRoom(nodes.value,x,y,tolerance)?.id};
}
function startLinkDrag(event:PointerEvent,fixed:number,previous?:TrialLink){
 if(!editingLinks.value||pending.value||event.button!==0)return;
 const point=linkPoint(event);if(!point)return;
 stopLinkDrag();linkDrag.value={fixed,...point,previous,pointerId:event.pointerId};event.preventDefault();
 window.addEventListener('pointermove',moveLinkDrag);window.addEventListener('pointerup',finishLinkDrag);window.addEventListener('pointercancel',stopLinkDrag);window.addEventListener('blur',stopLinkDrag);
}
function moveLinkDrag(event:PointerEvent){if(event.pointerId!==linkDrag.value?.pointerId)return;const point=linkPoint(event);if(point&&linkDrag.value)linkDrag.value={...linkDrag.value,...point};}
function finishLinkDrag(event:PointerEvent){
 if(event.pointerId!==linkDrag.value?.pointerId)return;
 const draft=linkDrag.value,point=linkPoint(event);stopLinkDrag();if(!draft||!point)return;
 if(point.snap!==undefined&&point.snap!==draft.fixed){const link=trialLink(draft.fixed,point.snap)!;changeLink(link,draft.previous?'add':'toggle',draft.previous);}
 else if(point.snap===draft.fixed&&!draft.previous){
  if(firstRoom.value!==undefined&&firstRoom.value!==draft.fixed)changeLink(trialLink(firstRoom.value,draft.fixed)!,'toggle');
  else firstRoom.value=firstRoom.value===draft.fixed?undefined:draft.fixed;
 }
}
function stopLinkDrag(){linkDrag.value=undefined;window.removeEventListener('pointermove',moveLinkDrag);window.removeEventListener('pointerup',finishLinkDrag);window.removeEventListener('pointercancel',stopLinkDrag);window.removeEventListener('blur',stopLinkDrag);}
function selectConnection(from:number,to:number){if(editingLinks.value){selectedLink.value={from,to};firstRoom.value=undefined;}}

function detect(settings?:FloorCalibration) {
  clearLinkEditor();
  const frame = pixels.value;
  if (!frame) return;
  nodes.value = settings && settings.width === frame.width && settings.height === frame.height
    ? scanTrialFloor(frame, { ...settings, direction: direction.value })
    : scanTrialFloorAuto(frame, direction.value);
  status.value = nodes.value.length ? 'endgame.scan.detected' : 'endgame.scan.noRooms';
}

function beginCalibration() {
  clearLinkEditor();
  calibrating.value = true;
  points.value = [];
  nodes.value = [];
  status.value = '';
}

async function capture(forceFull=false,confirmedArea?:TrialCaptureArea) {
  if (pending.value || !api.captureTrialScreen) return;
  pending.value = true;
  status.value = 'endgame.scan.wait';
  const requestedArea=forceFull?undefined:confirmedArea??captureArea.value;
  try {
    const source = await api.captureTrialScreen(requestedArea?{...requestedArea}:undefined);
    if (!active) return;
    if (source==='') {status.value='endgame.scan.progress.cancelled';return;}
    if (!source) throw new Error('No image');
    const bitmap = new Image();
    bitmap.src = source;
    await bitmap.decode();
    if (!active) return;
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.naturalWidth;
    canvas.height = bitmap.naturalHeight;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    context.drawImage(bitmap, 0, 0);
    pixels.value = context.getImageData(0, 0, canvas.width, canvas.height);
    image.value = source;
    calibrating.value = false;
    points.value = [];
    draftArea.value=null;
    selectingArea.value=!requestedArea;
    if(selectingArea.value){status.value='endgame.scan.selectArea';return;}
    detect();
  } catch {
    if (active) status.value = 'endgame.scan.captureError';
  } finally { pending.value = false; }
}

async function collect(event: MouseEvent) {
  if ((!calibrating.value&&!selectingArea.value) || !screen.value || !pixels.value || pending.value || draftArea.value) return;
  const frame = pixels.value;
  const rect = screen.value.getBoundingClientRect();
  const x = Math.max(0, Math.min(frame.width - 1, (event.clientX - rect.x) * frame.width / rect.width));
  const y = Math.max(0, Math.min(frame.height - 1, (event.clientY - rect.y) * frame.height / rect.height));
  points.value.push({ x, y });
  if(selectingArea.value){
    if(points.value.length<2)return;
    const area=trialAreaFromPoints(frame.width,frame.height,points.value[0]!,points.value[1]!);
    if(!area){points.value=[];status.value='endgame.scan.areaError';return;}
    draftArea.value={x:area.left*frame.width,y:area.top*frame.height,width:area.width*frame.width,height:area.height*frame.height};
    selectingArea.value=false;points.value=[];status.value='endgame.scan.adjustArea';return;
  }
  if (points.value.length !== steps.length) return;
  const result = calibrateFloor(frame, [{x:0,y:0},{x:frame.width-1,y:frame.height-1},...points.value], direction.value);
  if (!result) {
    points.value = [];
    status.value = 'endgame.scan.calibrationError';
    return;
  }
  calibration.value = result;
  calibrating.value = false;
  detect(result);
}

async function changeArea(){await capture(true);}
function startAreaDrag(event:PointerEvent,mode:'position'|'size'){
 if(event.button!==0||!draftArea.value||pending.value)return;
 const handle=event.currentTarget as Element;
 areaDrag={x:event.clientX,y:event.clientY,rect:{...draftArea.value},mode,id:event.pointerId,handle};
 try{handle.setPointerCapture?.(event.pointerId);}catch{}
 window.addEventListener('pointermove',moveAreaDrag);window.addEventListener('pointerup',stopAreaDrag);window.addEventListener('pointercancel',stopAreaDrag);window.addEventListener('blur',stopAreaDrag);event.preventDefault();
}
function moveAreaDrag(event:PointerEvent){
 if(!areaDrag||event.pointerId!==areaDrag.id||!pixels.value||!screen.value)return;
 const bounds=screen.value.getBoundingClientRect();if(!bounds.width||!bounds.height)return;
 draftArea.value=adjustStashFrame(areaDrag.rect,areaDrag.mode,(event.clientX-areaDrag.x)*pixels.value.width/bounds.width,(event.clientY-areaDrag.y)*pixels.value.height/bounds.height,areaStep.value,pixels.value,'normal');
}
function stopAreaDrag(event?:Event){
 if(event&&'pointerId'in event&&areaDrag&&event.pointerId!==areaDrag.id)return;
 if(areaDrag){try{areaDrag.handle.releasePointerCapture?.(areaDrag.id);}catch{}}
 areaDrag=null;window.removeEventListener('pointermove',moveAreaDrag);window.removeEventListener('pointerup',stopAreaDrag);window.removeEventListener('pointercancel',stopAreaDrag);window.removeEventListener('blur',stopAreaDrag);
}
function cleanArea(){
 if(!draftArea.value||!pixels.value)return;
 const d=draftArea.value,f=pixels.value;
 const finite=(v:number,fallback:number)=>Number.isFinite(Number(v))?Math.round(Number(v)):fallback;
 d.width=Math.max(50,Math.min(f.width,finite(d.width,50)));d.height=Math.max(50,Math.min(f.height,finite(d.height,50)));
 d.x=Math.max(0,Math.min(f.width-d.width,finite(d.x,0)));d.y=Math.max(0,Math.min(f.height-d.height,finite(d.y,0)));
}
async function applyArea(){
 if(!draftArea.value||!pixels.value||pending.value)return;cleanArea();
 const d=draftArea.value,f=pixels.value,area=trialAreaFromPoints(f.width,f.height,{x:d.x,y:d.y},{x:d.x+d.width,y:d.y+d.height});
 if(!area){status.value='endgame.scan.areaError';return;}
 captureArea.value=area;calibration.value=undefined;draftArea.value=null;await capture(false,area);
}
function cancelArea(){stopAreaDrag();clearLinkEditor();draftArea.value=null;selectingArea.value=false;calibrating.value=false;image.value='';pixels.value=undefined;points.value=[];nodes.value=[];status.value='';}

function setDirection() {
  if (calibration.value) calibration.value = { ...calibration.value, direction: direction.value };
  if (!calibrating.value) detect();
}

function applyScan() {
  stopLinkDrag();
  const frame = pixels.value;
  if (!frame) return;
  const area = captureArea.value;
  emit('apply', floorPlan(nodes.value).map(room => ({ ...room, projection: {
    x: (area?.left ?? 0) + room.position!.x / frame.width * (area?.width ?? 1),
    y: (area?.top ?? 0) + room.position!.y / frame.height * (area?.height ?? 1),
    aspect: area?.aspect ?? frame.width / frame.height,
    radius: (nodes.value.find(node => node.id === room.id)?.radius ?? 19) / frame.width * (area?.width ?? 1),
  } })));
  // Keep the captured map and room numbers available for checking the imported plan.
  status.value = 'endgame.scan.applied';
}
</script>

<template>
  <div v-if="api.captureTrialScreen" class="trial-scanner">
    <p class="tool-description">{{t('endgame.scan.help')}} <MechanicHelp topic="sekhema" :t="t"/></p>
    <div class="scan-actions">
      <button type="button" :disabled="pending" @click="capture()">{{ t(pending?'endgame.scan.wait':'endgame.scan.capture') }}</button>
      <button v-if="pending" type="button" @click="api.cancelToolCapture?.()">{{t('capture.cancel')}}</button>
      <button v-if="captureArea" type="button" :disabled="pending" @click="changeArea">{{t('endgame.scan.changeArea')}}</button>
      <button v-if="image&&!selectingArea&&!draftArea" type="button" :disabled="pending" @click="beginCalibration">{{ t('endgame.scan.calibrate') }}</button>
      <label v-if="image">{{ t('endgame.scan.direction') }}
        <select v-model="direction" :disabled="pending" @change="setDirection">
          <option v-for="option in directions" :key="option" :value="option">{{ t('endgame.scan.' + option) }}</option>
        </select>
      </label>
    </div>
    <p v-if="status" class="muted" role="status">{{ props.t(status,{count:nodes.length}) }}</p>
    <p v-if="selectingArea&&!pending" class="scan-step">{{t(points.length?'endgame.scan.areaBottomRight':'endgame.scan.areaTopLeft')}}</p>
    <p v-if="calibrating && !pending" class="scan-step">{{ t('endgame.scan.' + steps[points.length]) }}</p>
    <div v-if="nodes.length" class="scan-actions">
      <button type="button" :aria-pressed="editingLinks" :disabled="pending" @click="toggleLinkEditor">{{t(editingLinks?'endgame.scan.linksDone':'endgame.scan.editLinks')}}</button>
      <button v-if="editingLinks" type="button" :disabled="pending||!linkHistory.length" @click="undoLink">{{t('endgame.scan.undoLink')}}</button>
      <button v-if="editingLinks&&selectedLink" type="button" :disabled="pending" @click="changeLink(selectedLink,'remove')">{{t('endgame.scan.removeLink')}}</button>
    </div>
    <p v-if="editingLinks" class="tool-description">{{t('endgame.scan.linksHelp')}}</p>
    <button v-if="nodes.length" type="button" :disabled="pending || status === 'endgame.scan.applied'" @click="applyScan">
      {{ t(hasPlan ? 'endgame.scan.replace' : 'endgame.scan.apply') }}
    </button>
    <svg v-if="image && pixels" ref="screen" class="scan-preview" :class="{ calibrating:calibrating||selectingArea }" :style="{ aspectRatio: pixels.width + ' / ' + pixels.height }"
      :viewBox="'0 0 ' + pixels.width + ' ' + pixels.height" :aria-label="t('endgame.scan.preview')" @click="collect">
      <image :href="image" :width="pixels.width" :height="pixels.height" />
      <line v-for="{ room, parent } in connections" :key="parent.id + '-' + room.id"
        :x1="parent.x" :y1="parent.y" :x2="room.x" :y2="room.y" :stroke="selectedLink?.from===parent.id&&selectedLink?.to===room.id?'#f3c161':'#77e0ae'" stroke-width="2" pointer-events="none" />
      <template v-if="editingLinks">
        <line v-for="{room,parent} in connections" :key="'hit-'+parent.id+'-'+room.id" class="trial-link-hit" :data-link="parent.id+'-'+room.id" :x1="parent.x" :y1="parent.y" :x2="room.x" :y2="room.y" stroke="transparent" stroke-width="12" role="button" tabindex="0" :aria-label="t('endgame.scan.selectLink',{from:parent.id,to:room.id})" @click.stop="selectConnection(parent.id,room.id)" @keydown.enter.prevent="selectConnection(parent.id,room.id)" />
        <line v-if="draftConnection" :x1="draftConnection.from.x" :y1="draftConnection.from.y" :x2="draftConnection.to.x" :y2="draftConnection.to.y" stroke="#f3c161" stroke-width="2" stroke-dasharray="4 3" pointer-events="none" />
      </template>
      <g v-for="room in nodes" :key="room.id" :data-room="room.id" :class="{'trial-link-room':editingLinks}" :transform="'translate(' + room.x + ' ' + room.y + ')'" @pointerdown.stop="startLinkDrag($event,room.id)">
        <circle :fill="room.entry || room.parents.length ? '#1b5546' : '#9a392c'" r="10" :stroke="firstRoom===room.id||linkDrag?.snap===room.id?'#f3c161':'#f4e3b4'" :stroke-width="firstRoom===room.id||linkDrag?.snap===room.id?3:1" />
        <text fill="white" text-anchor="middle" dominant-baseline="central">{{ room.id }}</text>
      </g>
      <circle v-for="endpoint in selectedEndpoints" :key="'end-'+endpoint.id" class="trial-link-endpoint" :cx="endpoint.x" :cy="endpoint.y" r="13" fill="transparent" stroke="#f3c161" stroke-width="2" @pointerdown.stop="startLinkDrag($event,endpoint.id===selectedLink!.from?selectedLink!.to:selectedLink!.from,selectedLink)" />
      <g v-if="draftArea" class="trial-area-frame" @click.stop>
        <rect class="trial-area-position" :x="draftArea.x" :y="draftArea.y" :width="draftArea.width" :height="draftArea.height" @pointerdown.stop="startAreaDrag($event,'position')"><title>{{t('stashFrame.position')}}</title></rect>
        <rect class="trial-area-size" :x="draftArea.x+draftArea.width-10" :y="draftArea.y+draftArea.height-10" width="20" height="20" @pointerdown.stop="startAreaDrag($event,'size')"><title>{{t('stashFrame.size')}}</title></rect>
      </g>
      <circle v-for="(point, index) in points" :key="index" :cx="point.x" :cy="point.y" r="4" fill="#f3c161" stroke="#19130b" />
    </svg>
    <div v-if="draftArea" class="trial-area-controls">
      <div class="trial-area-fields"><label v-for="field in (['x','y','width','height'] as const)" :key="field">{{t('endgame.scan.areaField.'+field)}}<input v-model.number="draftArea[field]" :data-area-field="field" type="number" step="1" @change="cleanArea" /></label></div>
      <label>{{t('stashFrame.step')}} <select v-model.number="areaStep"><option :value="1">1 px</option><option :value="5">5 px</option><option :value="10">10 px</option></select></label>
      <div class="scan-actions"><button class="trial-area-apply" :disabled="pending" @click="applyArea">{{t('endgame.scan.applyArea')}}</button><button :disabled="pending" @click="cancelArea">{{t('stashFrame.cancel')}}</button></div>
    </div>
    <p v-if="nodes.length" class="muted">{{ t('endgame.scan.review', { count: nodes.length }) }}</p>

  </div>
</template>

<style scoped>
.trial-link-hit,.trial-link-room,.trial-link-endpoint {cursor:pointer;}
.trial-link-endpoint {cursor:grab;}
.trial-scanner { display: grid; gap: 8px; padding: 8px; border: 1px solid #394554; border-radius: 4px; }
.scan-actions { display: flex; flex-wrap: wrap; align-items: end; gap: 6px; }
.scan-actions label { margin: 0; }
.scan-preview { display: block; width: 100%; background: #10151b; }
.scan-preview.calibrating { cursor: crosshair; }
.scan-preview text { font-size: 13px; font-family: sans-serif; font-weight: bold; }
.scan-step { color: #ebcf96; }
.trial-area-position { fill:#b69a621f;stroke:var(--control-gold);stroke-width:2;vector-effect:non-scaling-stroke;cursor:move;touch-action:none; }
.trial-area-size { fill:var(--control-gold);stroke:#10151b;stroke-width:2;cursor:nwse-resize;touch-action:none; }
.trial-area-controls { display:grid;gap:6px; }
.trial-area-fields { display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px; }
.trial-area-fields input { min-width:0;width:100%; }
.trial-area-fields label { min-width:0;display:grid;gap:3px; }

</style>
