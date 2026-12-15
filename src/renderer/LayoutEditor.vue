<script setup lang="ts">
import {ref,onMounted,onBeforeUnmount} from 'vue';
import PanelPin from './PanelPin.vue';
import {useCompanion} from './use-companion';
import type {PanelPlacement} from '../shared/types';
import {activeLayout,livePins} from './layout-state';
const props=defineProps<{t:(key:string)=>string}>();
const {state,error,busy,refresh,save}=useCompanion();const editing=ref(false),name=ref(''),selected=ref(['price','market','offers','areaGuide','farmJournal','atlas']);
const names=['price','market','comparison','offers','areaGuide','farmJournal','atlas','trial','chaos','crafting','inventory','favorites','history','gear','ritual','instilling','sales'];
const panels=ref<Record<string,PanelPlacement>>({}),pins=ref<Record<string,boolean>>({});
let drag:{name:string;x:number;y:number;origin:{x:number;y:number}}|null=null;
async function begin(){try{const settings=await window.marketRitual.settings();panels.value=structuredClone(settings.panels);pins.value={...livePins};for(const [i,key] of names.entries())panels.value[key]??={x:24+(i%4)*120,y:60+Math.floor(i/4)*75,size:{width:300,height:180}};editing.value=true;}catch{error.value='companion.loadFailed';}}
function start(e:PointerEvent,key:string){if(pins.value[key]||e.button!==0||(e.target as HTMLElement).closest('button'))return;drag={name:key,x:e.clientX,y:e.clientY,origin:{...panels.value[key]!}};window.addEventListener('pointermove',move);window.addEventListener('pointerup',end);e.preventDefault();}
function move(e:PointerEvent){if(!drag)return;const p=panels.value[drag.name]!;p.x=Math.max(0,Math.min(innerWidth-80,Math.round((drag.origin.x+e.clientX-drag.x)/8)*8));p.y=Math.max(0,Math.min(innerHeight-50,Math.round((drag.origin.y+e.clientY-drag.y)/8)*8));}
function end(){drag=null;window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);}
function resize(e:PointerEvent,key:string){if(pins.value[key])return;const el=e.currentTarget as HTMLElement;panels.value[key]!.size={width:Math.max(80,Math.round(el.offsetWidth/8)*8),height:Math.max(50,Math.round(el.offsetHeight/8)*8)};}
async function saveLayout(){if(!name.value.trim())return;await save({type:'layout-save',name:name.value.trim(),panels:JSON.parse(JSON.stringify(panels.value)),pins:{...pins.value}});}
async function apply(id:string){try{await window.marketRitual.applyLayout?.(id);editing.value=false;await refresh();}catch{error.value='companion.saveFailed';}}
onBeforeUnmount(end);
</script>
<template><div class="companion-tool"><p class="tool-description">{{t('layouts.help')}}</p><button @click="editing?editing=false:begin()">{{t(editing?'layouts.finish':'layouts.edit')}}</button><template v-if="editing"><input v-model="name" maxlength="80" :placeholder="t('layouts.name')"/><div class="layout-list"><label v-for="key in names" :key="key" class="check"><input v-model="selected" :value="key" type="checkbox"/>{{t('layouts.panel.'+key)}}</label></div><button :disabled="busy||!name.trim()" @click="saveLayout">{{t('layouts.save')}}</button></template><article v-for="layout in state.layouts" :key="layout.id" class="companion-entry"><header><strong>{{layout.name}}</strong><div><button @click="apply(layout.id)">{{t('layouts.apply')}}</button><button :title="t('history.remove')" @click="save({type:'layout-remove',id:layout.id})">×</button></div></header></article><p v-if="error" class="warn">{{t(error)}}</p>
<Teleport to="body"><template v-if="editing"><div v-for="key in selected" :key="key" class="card floating layout-ghost" :style="{left:panels[key]?.x+'px',top:panels[key]?.y+'px',width:(panels[key]?.size?.width??300)+'px',height:(panels[key]?.size?.height??180)+'px',resize:pins[key]?'none':'both'}" @pointerup="resize($event,key)"><header @pointerdown="start($event,key)"><strong>⠿ {{t('layouts.panel.'+key)}}</strong><PanelPin :pinned="!!pins[key]" :label="t(pins[key]?'areaGuide.unpin':'areaGuide.pin')" @toggle="pins[key]=!pins[key]"/></header><small>{{panels[key]?.x}}, {{panels[key]?.y}} · {{panels[key]?.size?.width}} × {{panels[key]?.size?.height}}</small></div></template></Teleport>
</div></template>
<style scoped>.layout-list{display:flex;gap:5px;flex-wrap:wrap}.layout-ghost{z-index:1900!important;min-width:80px;min-height:50px;max-width:95vw;max-height:90vh;overflow:auto;border:1px dashed #d1b573;background:#24241bcc;box-sizing:border-box;padding:8px;margin:0}.layout-ghost header{display:flex;justify-content:space-between;gap:6px;cursor:move}.layout-ghost header button{font-size:11px;padding:2px 6px}.layout-ghost small{color:#c6bda8}</style>
