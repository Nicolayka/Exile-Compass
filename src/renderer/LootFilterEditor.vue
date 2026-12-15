<script setup lang="ts">
import NeverSinkNotice from './NeverSinkNotice.vue';
import {licensedNeverSinkFilter} from '../core/features/neversink-notice';
import FilterRarityPicker from './FilterRarityPicker.vue';
import {selectedRarities,setRarities,type FilterRarity,type RaritySelection} from '../core/features/filter-rarity';
import {capturedFilterCandidates,capturedFilterGroup,capturedFilterType,addHiddenType,renderHiddenType,readHiddenTypes,serializeHiddenTypes,type HiddenItemType} from '../core/features/loot-filter-hidden-types';
import {useItemCapture} from './use-item-capture';
import { explainFilter, filterFacts } from '../core/features/filter-explain';
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { filterPresetIds, previewFilter, type FilterPreset, type FilterPresetId } from '../core/features/filter-presets';
import { bundledCatalog } from '../core/features/market-api/base-catalog';
import baseNames from '../../data/filter-base-names.json';
import { filterFileName, cloneLootRule, defaultLootRule, lootRuleTemplate, renderLootRule, type LootRule } from '../core/features/loot-filter';
import { lootGroupIds, toggleExcludedGroup, excludedGroupSelected, groupClasses, ruleClassSets, lootTemplateIds, type LootGroupId, type LootTemplateId } from '../core/features/loot-filter-groups';
import { readLootFilter, serializeLootFilter, scanFilterBlocks, editFilterBlock, type FilterBlock } from '../core/features/loot-filter-document';
const props = defineProps<{ t: (key: string) => string; language?: 'ru' | 'en';initialText?:string }>();
function rarityLabel(value:RaritySelection){const selected=selectedRarities(value);return selected.length?selected.map(r=>props.t('filter.rarity.'+r)).join(', '):props.t('filter.any');}
const source = ref('');
const debugText = ref('');
const captureAdded=ref(false);
watch(debugText,()=>{captureAdded.value=false;},{flush:'sync'});
function resetCaptureForm(){debugText.value='';captureScope.value='base';captureShow.value=false;captureMin.value='';captureMax.value='';captureRarity.value=[];debugError.value='';}
const hiddenTypes=ref<HiddenItemType[]>([]),hideUndo=ref<HiddenItemType[][]>([]);
const hiddenEditIndex=ref<number|null>(null),hiddenDraft=ref<HiddenItemType|null>(null),hiddenEditError=ref('');
function cancelHiddenEdit(){hiddenEditIndex.value=null;hiddenDraft.value=null;hiddenEditError.value='';}
function editHidden(index:number){hiddenEditIndex.value=index;hiddenDraft.value=JSON.parse(JSON.stringify(hiddenTypes.value[index]));hiddenDraft.value!.show=!!hiddenDraft.value!.show;hiddenEditError.value='';}
function saveHiddenEdit(){if(hiddenEditIndex.value===null||!hiddenDraft.value)return;try{const draft={...hiddenDraft.value};if(draft.minLevel===undefined)delete draft.minLevel;if(draft.maxLevel===undefined)delete draft.maxLevel;renderHiddenType(draft);const next=hiddenTypes.value.map((entry,index)=>index===hiddenEditIndex.value?draft:entry);serializeHiddenTypes(next,'');changeHidden(next);}catch{hiddenEditError.value='filter.hidden.invalid';}}
function hiddenBound(field:'minLevel'|'maxLevel',event:Event){if(hiddenDraft.value){const value=(event.target as HTMLInputElement).value;if(value==='')delete hiddenDraft.value[field];else hiddenDraft.value[field]=Number(value);}}
const hiddenPanel=ref<HTMLDetailsElement>();
const captureBaseChoice=ref('');
const captureCandidates=computed(()=>capturedFilterCandidates(debugText.value));
watch(debugText,()=>{captureBaseChoice.value='';},{flush:'sync'});
const captureType=computed(()=>capturedFilterType(debugText.value,captureBaseChoice.value));
const captureGroup=computed(()=>capturedFilterGroup(debugText.value));
const captureScope=ref('base'),captureShow=ref(false),captureMin=ref<number|string>(''),captureMax=ref<number|string>('');
const captureRarity=ref<FilterRarity[]>([]);
watch(captureType,value=>{captureRarity.value=value?selectedRarities(value):[];});
function changeHidden(next:HiddenItemType[]){hideUndo.value=[...hideUndo.value.slice(-19),hiddenTypes.value.map(e=>({...e}))];hiddenTypes.value=next;cancelHiddenEdit();}
function hideCaptured(){
 if((captureScope.value==='base'?!captureType.value:!captureGroup.value)||!output.value.trim())return;
 try{const next=addHiddenType(hiddenTypes.value,{base:captureScope.value==='base'?captureType.value!.base:'',rarity:captureRarity.value.length===1?captureRarity.value[0]!:'',...(captureRarity.value.length>1?{rarities:[...captureRarity.value]}:{}),...(captureScope.value==='group'?{group:captureGroup.value!}:{}),...(captureShow.value?{show:true}:{}),...(captureMin.value!==''?{minLevel:Number(captureMin.value)}:{}),...(captureMax.value!==''?{maxLevel:Number(captureMax.value)}:{})});if(JSON.stringify(next)===JSON.stringify(hiddenTypes.value)){status.value=props.t('filter.hidden.exists');return;}changeHidden(next);resetCaptureForm();status.value='';captureAdded.value=true;}
 catch{status.value=props.t('filter.hidden.invalid');}
}
function undoHidden(){const previous=hideUndo.value.pop();if(previous){hiddenTypes.value=previous;cancelHiddenEdit();}}

const {busy:debugBusy,remaining:debugSeconds,notice:debugError,read:readDebug,cancel:cancelDebug}=useItemCapture();
watch(()=>props.initialText,text=>{if(text)debugText.value=text;},{immediate:true});
let debugActive=true;
onBeforeUnmount(()=>{debugActive=false;});
const debugResult = computed(() => debugText.value && output.value.trim() ? explainFilter(output.value,{...filterFacts(debugText.value),...(captureType.value?{BaseType:captureType.value.base}:{})}) : null);
async function debugCapture() {
 if(debugBusy.value)return;debugText.value='';const result=await readDebug();if(!debugActive)return;if(result)debugText.value=result.text;await window.marketRitual.openSettingsWindow();
}

function debugEdit(){
 const raw=debugResult.value?.raw;if(!raw)return;
 const block=sourceBlocks.value.find(b=>b.raw===raw);if(block){editSource(block);return;}
 const index=rules.value.findIndex(r=>renderLootRule(r).includes(raw));if(index>=0){editRule(index);return;}
 const hiddenIndex=hiddenTypes.value.findIndex(e=>renderHiddenType(e)===raw);if(hiddenIndex>=0){editHidden(hiddenIndex);if(hiddenPanel.value){hiddenPanel.value.open=true;hiddenPanel.value.scrollIntoView?.({block:'nearest'});}}
}

const rule = reactive(defaultLootRule());
const rules = ref<LootRule[]>([]);
const editingIndex = ref<number | null>(null);
const templateId = ref('');
const editingSourceStart = ref<number | null>(null);
const sourceBlocks = computed(() => scanFilterBlocks(source.value));
const editingBlock = computed(() => sourceBlocks.value.find(block => block.start === editingSourceStart.value) ?? null);
const loadedSearch = ref('');
const loadedLimit = ref(20);
watch(loadedSearch, () => { loadedLimit.value = 20; });
const baseSearch = ref('');
const status = ref('');
const saving = ref(false);
const fileInput = ref<HTMLInputElement>();
const fileName = ref('');
const filterSuffix=ref('');
const presetId = ref<FilterPresetId>('2-SEMI-STRICT');
const preset = ref<FilterPreset | null>(null);
const presetBusy = ref(false);
const presetSamples = computed(() => preset.value ? previewFilter(preset.value.text) : []);
const previousSource = ref<{ text: string; name: string } | null>(null);
let presetRequest = 0;
watch(presetId, () => { presetRequest++; preset.value = null; presetBusy.value = false; });
onBeforeUnmount(() => { presetRequest++; });
async function showPreset() {
  if (!window.marketRitual.filterPreset || presetBusy.value) return;
  const request = ++presetRequest; presetBusy.value = true; preset.value = null; status.value = '';
  try {
    const result = await window.marketRitual.filterPreset(presetId.value);
    if (request === presetRequest) preset.value = result;
  } catch { if (request === presetRequest) status.value = props.t('filter.presetFailed'); }
  finally { if (request === presetRequest) presetBusy.value = false; }
}
function usePreset() {
  if (!preset.value || preset.value.id !== presetId.value) return;
  previousSource.value = { text: source.value, name: fileName.value };
  source.value = licensedNeverSinkFilter(preset.value.text);
  if (editingSourceStart.value !== null) newRule();
  fileName.value = 'NeverSink ' + preset.value.version + ' · ' + preset.value.id;
  if (editingIndex.value === null && !rule.base) { const first = sourceBlocks.value.find(block => block.bases.length); if (first) editSource(first); }
  status.value = props.t('filter.presetApplied');
}
function undoPreset() {
  if (!previousSource.value) return;
  source.value = previousSource.value.text; fileName.value = previousSource.value.name;
  if (editingSourceStart.value !== null) newRule();
  previousSource.value = null; status.value = '';
}
const soundInput = ref<HTMLInputElement>();
const sounds = ref<Array<{ name: string; label: string; data: string; url: string; size: number }>>([]);
let player: HTMLAudioElement | null = null;
let previewVersion = 0;
onBeforeUnmount(() => { previewVersion++; player?.pause(); for (const sound of sounds.value) URL.revokeObjectURL(sound.url); });
async function previewSound() {
  const version = ++previewVersion;
  player?.pause(); player = null;
  const url = rule.soundFile ? sounds.value.find(sound => sound.name === rule.soundFile)?.url : rule.sound ? 'https://www.filterblade.xyz/assets/sounds/AlertSound' + rule.sound + '.mp3' : null;
  if (!url) { if (rule.soundFile) status.value = props.t('filter.soundFromFileMissing'); return; }
  status.value = '';
  try {
    player = new Audio(url);
    player.volume = (rule.volume ?? 200) / 300;
    await player.play();
  } catch { if (version === previewVersion) status.value = props.t('filter.previewFailed'); }
}
function chooseSound(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  rule.soundFile = value === rule.soundFile || sounds.value.some(sound => sound.name === value) ? value : null;
  rule.sound = rule.soundFile ? 0 : Number(value);
  void previewSound();
}
async function importSound(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  if (soundInput.value) soundInput.value.value = '';
  const extension = /\.(mp3|wav|ogg)$/iu.exec(file.name)?.[1]?.toLowerCase();
  if (!extension || !file.size || file.size > 1_000_000) { status.value = props.t('filter.invalidSound'); return; }
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const name = 'ExileCompass-alert-' + Array.from(digest, byte => byte.toString(16).padStart(2,'0')).join('').slice(0,20) + '.' + extension;
    if (!sounds.value.some(sound => sound.name === name)) {
      if (sounds.value.length >= 32 || sounds.value.reduce((sum,sound) => sum + sound.size, 0) + file.size > 1_000_000) { status.value = props.t('filter.invalidSound'); return; }
      let binary = '';
      for (let at = 0; at < bytes.length; at += 32768) binary += String.fromCharCode(...bytes.subarray(at,at+32768));
      sounds.value.push({ name, label: file.name, data: btoa(binary), url: URL.createObjectURL(file), size: file.size });
    }
    rule.soundFile = name; rule.sound = 0;
    await previewSound();
  } catch { status.value = props.t('filter.invalidSound'); }
}
const catalog = bundledCatalog('en');
const visibleBase = (name: string) => !name.startsWith('[DNT]');
const bases = [...new Set(catalog.types.filter(visibleBase))].sort();
const category = ref('');
const visibleCount = ref(40);
const categories = (catalog.groups ?? []).map(group => ({ id: group.id, types: new Set(group.types.filter(visibleBase)) }));
const names = new Map(baseNames.entries.map(entry => [entry.en, entry.ru]));
const label = (base: string) => props.language === 'ru' ? names.get(base) ?? base : base;
const ruleName = (entry: LootRule) => entry.scope === 'groups' ? (entry.groups ?? []).map(id => props.t('filter.group.' + id)).join(', ') : label(entry.base);
const classSets = computed(() => ruleClassSets(rule.groups ?? [],rule.excludedGroups ?? []));
const availableExceptions = computed(() => {
  const classes = groupClasses(rule.groups ?? []);
  return lootGroupIds.filter(id => id !== 'equipment' && groupClasses([id]).some(name => classes.includes(name)));
});
const groupSummary = computed(() => {
  const parts = [props.t(rule.show ? 'filter.show' : 'filter.hide') + ': ' + ruleName(rule),props.t('filter.rarity') + ': ' + rarityLabel(rule)];
  if (rule.excludedGroups?.length) parts.push(props.t('filter.exclusions') + ': ' + rule.excludedGroups.map(id => props.t('filter.group.' + id)).join(', '));
  if (!rule.show && rule.showExcluded && rule.excludedGroups?.length) parts.push(props.t('filter.forceExceptions'));
  return parts.join(' · ');
});
function toggleSelection(selected: LootGroupId[], id: LootGroupId): LootGroupId[] {
  if (selected.includes(id)) return selected.filter(value => value !== id);
  const classes = groupClasses([id]);
  return [...selected.filter(value => { const other = groupClasses([value]); return !classes.every(name => other.includes(name)) && !other.every(name => classes.includes(name)); }),id];
}
function toggleGroup(id: LootGroupId, exception = false) {
  if (exception) rule.excludedGroups = toggleExcludedGroup(rule.excludedGroups ?? [],id);
  else {
    rule.groups = toggleSelection(rule.groups ?? [],id);
    const classes = groupClasses(rule.groups);
    rule.excludedGroups = (rule.excludedGroups ?? []).filter(value => groupClasses([value]).some(name => classes.includes(name)));
  }
}
function changeScope(scope: 'base' | 'groups') { newRule(); rule.scope = scope; if (scope === 'groups') rule.groups = ['equipment']; }
function applyTemplate(event: Event) {
  const id = (event.target as HTMLSelectElement).value as LootTemplateId;
  if (!(lootTemplateIds as readonly string[]).includes(id)) return;
  newRule(); Object.assign(rule,lootRuleTemplate(id)); templateId.value = id;
}
const loadedMatches = computed(() => {
  const query = loadedSearch.value.toLocaleLowerCase().trim();
  return sourceBlocks.value.filter(block => !query || (block.bases.map(base => base + ' ' + label(base)).join(' ') + ' ' + block.conditions.join(' ')).toLocaleLowerCase().includes(query));
});
function blockTitle(block: FilterBlock) { return block.bases.length ? block.bases.map(label).join(', ') : block.conditions[0] ?? props.t('filter.allItems'); }
function editRule(index: number) { editingIndex.value = index; editingSourceStart.value = null; templateId.value = ''; Object.assign(rule,defaultLootRule(),cloneLootRule(rules.value[index]!)); baseSearch.value = ''; }
function editSource(block: FilterBlock, base = block.bases[0] ?? '') { editingIndex.value = null; editingSourceStart.value = block.start; templateId.value = ''; Object.assign(rule,defaultLootRule(),block.settings,{ base }); baseSearch.value = ''; }
function newRule() { editingIndex.value = null; editingSourceStart.value = null; templateId.value = ''; Object.assign(rule,defaultLootRule()); baseSearch.value = ''; }
function removeRule(index: number) { rules.value.splice(index,1); if (editingIndex.value === index) newRule(); else if (editingIndex.value !== null && editingIndex.value > index) editingIndex.value--; }
function moveRule(index: number, direction: number) {
  const destination = index + direction; if (destination < 0 || destination >= rules.value.length) return;
  [rules.value[index],rules.value[destination]] = [rules.value[destination]!,rules.value[index]!];
  if (editingIndex.value === index) editingIndex.value = destination; else if (editingIndex.value === destination) editingIndex.value = index;
}
const baseList = computed(() => bases.map(base => ({ base, label: label(base) })).sort((a,b) => a.label.localeCompare(b.label, props.language ?? 'en')));
const matchingBases = computed(() => {
  const group = categories.find(group => group.id === category.value);
  const query = baseSearch.value.toLocaleLowerCase().trim();
  return baseList.value.filter(entry => (!group || group.types.has(entry.base)) && (entry.base + ' ' + (names.get(entry.base) ?? '')).toLocaleLowerCase().includes(query));
});
const choices = computed(() => matchingBases.value.slice(0,visibleCount.value));
function selectBase(base: string) {
  const own = rules.value.findIndex(entry => entry.base === base);
  if (own >= 0) { editRule(own); return; }
  const original = sourceBlocks.value.find(block => block.bases.includes(base));
  if (original) { editSource(original,base); return; }
  editingIndex.value = null; editingSourceStart.value = null; rule.base = base; baseSearch.value = '';
}
const rendered = computed(() => {
  try { return editingSourceStart.value !== null ? editingBlock.value ? editFilterBlock(editingBlock.value,rule) : '' : renderLootRule(rule); } catch { return ''; }
});
const output = computed(() => serializeHiddenTypes(hiddenTypes.value,serializeLootFilter(rules.value,source.value)));
async function importFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  if (file.size > 2_000_000 || !/\.filter$/iu.test(file.name)) { status.value = props.t('filter.invalid'); return; }
  try {
    const originalText=await file.text();if(originalText.includes('\0')||!/^[ \t\uFEFF]*(?:Show|Hide|Minimal|Import)\b/mu.test(originalText))throw new Error('Invalid filter');
    const imported=readHiddenTypes(originalText);
    const parsed = readLootFilter(imported.source);hiddenTypes.value=imported.hidden;hideUndo.value=[];cancelHiddenEdit();
    source.value = parsed.source; rules.value = parsed.rules; fileName.value = file.name; const ownName=/^ExileCompass(?:-(.+))?\.filter$/iu.exec(file.name);if(ownName)filterSuffix.value=ownName[1]??''; previousSource.value = null;
    newRule();
    if (rules.value.length) editRule(0); else { const first = sourceBlocks.value.find(block => block.bases.length); if (first) editSource(first); }
    status.value = props.t('filter.loadedRules') + ' ' + (rules.value.length + sourceBlocks.value.length);
  }
  catch { status.value = props.t('filter.invalid'); }
  if (fileInput.value) fileInput.value.value = '';
}
function add() {
  if (!rendered.value) return;
  if (editingBlock.value) {
    const block = editingBlock.value;
    source.value = source.value.slice(0,block.start) + rendered.value + source.value.slice(block.end);
    const updated = sourceBlocks.value.find(entry => entry.start === block.start); if (updated) editSource(updated,rule.base);
  } else if (editingIndex.value !== null) rules.value.splice(editingIndex.value,1,cloneLootRule(rule));
  else { if (rules.value.length >= 100) return; rules.value.unshift(cloneLootRule(rule)); editingIndex.value = 0; }
}
async function save() {
  try{filterFileName(filterSuffix.value);}catch{status.value=props.t('filter.filenameInvalid');return;}
  if (saving.value || (!output.value && !rendered.value)) return;
  if ((rule.scope === 'groups' || rule.base || editingBlock.value) && !rendered.value) { status.value = props.t('filter.invalidRule'); return; }
  if (rendered.value) add();
  saving.value = true; status.value = '';
  try {
    const used = new Set([...rules.value.map(rule => rule.soundFile), ...sourceBlocks.value.map(block => block.settings.soundFile)]);
    const assets = sounds.value.filter(sound => used.has(sound.name)).map(({ name, data }) => ({ name, data }));
    const result = filterSuffix.value.trim() ? await window.marketRitual.saveLootFilter?.(output.value, assets, filterSuffix.value.trim()) : assets.length ? await window.marketRitual.saveLootFilter?.(output.value, assets) : await window.marketRitual.saveLootFilter?.(output.value);
    if (result) status.value = props.t('filter.saved') + ' ' + result.file + (result.backup ? '\n' + props.t('filter.backup') + ' ' + result.backup : '') + (hiddenTypes.value.length || hideUndo.value.length ? '\n'+props.t('filter.hidden.reload') : '');
  } catch(error) { const message=String(error);status.value=props.t(message.includes('Filter imports itself')?'filter.hidden.selfImport':message.includes('Filter dependency missing')?'filter.hidden.missingDependency':'filter.saveFailed'); }
  finally { saving.value = false; }
}
</script>
<template>
  <div class="filter-editor">
    <p class="tool-description">{{t('filter.description')}}</p>
    <details class="settings-group preset-picker" open>
      <summary>{{ t('filter.readyFilters') }}</summary>
      <div class="settings-group-body">
        <NeverSinkNotice :t="t" />
        <div class="preset-controls"><label>{{ t('filter.presetStrictness') }}<select v-model="presetId"><option v-for="id in filterPresetIds" :key="id" :value="id">NeverSink · {{ t('filter.preset.' + id) }}</option></select></label><button :disabled="presetBusy" @click="showPreset">{{ t(presetBusy ? 'filter.presetLoading' : 'filter.presetPreview') }}</button></div>
        <p class="muted">{{ t('filter.presetHint') }}</p>
        <template v-if="preset">
          <div class="preset-version">NeverSink {{ preset.version }} · {{ new Date(preset.publishedAt).toLocaleDateString(language === 'ru' ? 'ru-RU' : 'en-GB') }}</div>
          <div class="preset-samples"><div v-for="sample in presetSamples" :key="sample.en" class="preset-sample"><span class="preset-item" :class="{ 'preset-hidden': !sample.visible }" :style="{ color: sample.color, borderColor: sample.border, background: sample.background, fontSize: Math.round(sample.size * .65) + 'px' }">{{ language === 'ru' ? sample.ru : sample.en }}</span><small v-if="!sample.visible">{{ t('filter.presetHidden') }}</small><small v-if="sample.approximate" :title="t('filter.presetApproximate')">≈</small></div></div>
          <p class="muted">{{ t('filter.presetScene') }}</p>
          <button @click="usePreset">{{ t('filter.usePreset') }}</button>
        </template>
        <button v-if="previousSource" @click="undoPreset">{{ t('filter.undoPreset') }}</button>
      </div>
    </details>
    <details class="settings-group capture-hide-panel" :open="!!initialText"><summary>{{t('filter.hidden.captureTitle')}}</summary><div class="settings-group-body">
      <p class="tool-description">{{t('filter.hidden.help')}}</p>
      <button :disabled="debugBusy" @click="debugCapture">{{t(debugBusy?'tools.captureWait':'tools.capture')}}</button><button v-if="debugBusy" @click="cancelDebug">{{t('capture.cancel')}}</button><span v-if="debugBusy" role="status">{{debugSeconds?t('tools.captureCountdown').replace('{seconds}',String(debugSeconds)):t('tools.capturing')}}</span>

      <textarea v-model="debugText" rows="3" maxlength="24000" :placeholder="t('tools.paste')" />
      <label v-if="captureCandidates.length>1">{{t('filter.hidden.ambiguous')}}<select v-model="captureBaseChoice"><option value="">{{t('filter.hidden.chooseBase')}}</option><option v-for="base in captureCandidates" :key="base" :value="base">{{base}}</option></select></label>
      <div v-if="captureType || captureGroup" class="capture-hide-controls"><strong>{{captureScope==='group'&&captureGroup?t('filter.group.'+captureGroup):captureType?label(captureType.base):''}}</strong>
      <label>{{t('filter.hidden.target')}}<select class="capture-scope" v-model="captureScope" @change="captureRarity=[] "><option value="base" :disabled="!captureType">{{t('filter.hidden.baseOnly')}}</option><option v-if="captureGroup" value="group">{{t('filter.hidden.wholeGroup')}} · {{t('filter.group.'+captureGroup)}}</option></select></label>
      <label>{{t('filter.action')}}<select class="capture-action" v-model="captureShow"><option :value="false">{{t('filter.hide')}}</option><option :value="true">{{t('filter.show')}}</option></select></label>
      <div class="capture-level-range"><label>{{t('filter.hidden.levelFrom')}}<input v-model="captureMin" type="number" min="1" max="100" /></label><label>{{t('filter.hidden.levelTo')}}<input v-model="captureMax" type="number" min="1" max="100" /></label></div><div><span>{{t('filter.rarity')}}</span><FilterRarityPicker class="capture-rarity" v-model="captureRarity" :t="t" /></div><p class="muted">{{t('filter.hidden.ruleScope')}}</p><button class="hide-captured-type" :disabled="saving || debugBusy || !output.trim() || (captureScope==='base'?!captureType:!captureGroup)" @click="hideCaptured">{{t('filter.hidden.addRule')}}</button></div>
      <p v-else-if="debugText" class="warn">{{t('filter.hidden.unknown')}}</p>
      <p v-if="captureAdded" class="capture-rule-added" role="status">{{t('filter.hidden.addedShort')}}</p>
      <p v-if="debugError && !debugBusy" class="warn" role="status">{{t(debugError)}}</p>
      <p v-if="debugText && !output.trim()" class="muted">{{t('filter.explain.noFilter')}}</p>
      <details v-if="debugResult" class="settings-group filter-match-details"><summary>{{t('filter.explain.title')}}</summary><div class="settings-group-body"><strong>{{t('filter.explain.'+debugResult.state)}}</strong><span v-if="debugResult.line"> · {{t('filter.explain.line')}} {{debugResult.line}}</span>
      <p v-if="debugResult.unknown.length" class="warn">{{t('filter.explain.unknownHelp')}} {{[...new Set(debugResult.unknown)].join(' · ')}}</p>
      <pre v-if="debugResult.raw" style="white-space:pre-wrap;max-height:160px;overflow:auto">{{debugResult.raw}}</pre>
      <button v-if="debugResult.raw" @click="debugEdit">{{t('filter.edit')}}</button></div></details>
    </div></details>
    <details v-if="hiddenTypes.length || hideUndo.length" ref="hiddenPanel" class="settings-group hidden-types" open><summary>{{t('filter.hidden.title')}} · {{hiddenTypes.length}}</summary><div class="settings-group-body"><p class="muted">{{t('filter.hidden.priority')}}</p><div v-for="(entry,index) in hiddenTypes" :key="JSON.stringify(entry)" class="hidden-type-row"><span>{{t(entry.show?'filter.show':'filter.hide')}} · {{entry.group?t('filter.group.'+entry.group):label(entry.base)}} · {{rarityLabel(entry)}}<template v-if="entry.minLevel!==undefined || entry.maxLevel!==undefined"> · {{t('filter.hidden.itemLevel')}} {{entry.minLevel??1}}–{{entry.maxLevel??100}}</template></span><div class="hidden-rule-actions"><button type="button" class="edit-hidden-rule" :title="t('filter.hidden.edit')" @click="editHidden(index)">{{t('filter.hidden.edit')}}</button><button type="button" class="remove-hidden-rule" :title="t('filter.hidden.remove')" @click="changeHidden(hiddenTypes.filter((_,i)=>i!==index))">×</button></div></div>
      <div v-if="hiddenDraft" class="capture-hide-controls hidden-rule-editor"><strong>{{t('filter.hidden.edit')}} · {{hiddenDraft.group?t('filter.group.'+hiddenDraft.group):label(hiddenDraft.base)}}</strong>
      <label>{{t('filter.action')}}<select v-model="hiddenDraft.show"><option :value="false">{{t('filter.hide')}}</option><option :value="true">{{t('filter.show')}}</option></select></label>
      <div><span>{{t('filter.rarity')}}</span><FilterRarityPicker :model-value="selectedRarities(hiddenDraft)" :t="t" @update:model-value="setRarities(hiddenDraft!,$event)" /></div>
      <div class="capture-level-range"><label>{{t('filter.hidden.levelFrom')}}<input :value="hiddenDraft.minLevel??''" type="number" min="1" max="100" @input="hiddenBound('minLevel',$event)" /></label><label>{{t('filter.hidden.levelTo')}}<input :value="hiddenDraft.maxLevel??''" type="number" min="1" max="100" @input="hiddenBound('maxLevel',$event)" /></label></div>
      <p v-if="hiddenEditError" class="warn" role="alert">{{t(hiddenEditError)}}</p><div class="hidden-rule-actions"><button type="button" class="save-hidden-rule" @click="saveHiddenEdit">{{t('filter.hidden.applyEdit')}}</button><button type="button" @click="cancelHiddenEdit">{{t('filter.hidden.cancelEdit')}}</button></div></div>
      <button v-if="hideUndo.length" @click="undoHidden">{{t('filter.hidden.undo')}}</button></div></details>

    <div class="filter-toolbar"><button @click="fileInput?.click()">{{ t('filter.import') }}</button><span class="muted">{{ fileName || t('filter.new') }}</span><span class="filter-info" tabindex="0" :title="t('filter.help')">i</span></div>
    <input ref="fileInput" class="file-input" type="file" accept=".filter" :aria-label="t('filter.import')" @change="importFile" />
    <details class="settings-group"><summary>{{ t('filter.source') }}</summary><div class="settings-group-body"><textarea v-model="source" rows="8" maxlength="2000000" :aria-label="t('filter.source')" /></div></details>
    <details v-if="rules.length" class="settings-group own-rule-list" open><summary>{{ t('filter.ownRules') }} · {{ rules.length }}</summary><div class="settings-group-body">
      <ol class="filter-rules">
        <li v-for="(entry,index) in rules" :key="index" :class="{ 'rule-selected': editingIndex === index }">
          <span class="rule-number">{{ index + 1 }}.</span><span class="rule-name">{{ entry.show ? t('filter.show') : t('filter.hide') }} · {{ ruleName(entry) }}</span>
          <div class="rule-actions"><button :disabled="index === 0" :title="t('filter.moveUp')" :aria-label="t('filter.moveUp')" @click="moveRule(index,-1)">↑</button><button :disabled="index === rules.length-1" :title="t('filter.moveDown')" :aria-label="t('filter.moveDown')" @click="moveRule(index,1)">↓</button><button class="rule-edit" @click="editRule(index)">{{ t('filter.edit') }}</button><button :title="t('filter.removeRule')" :aria-label="t('filter.removeRule')" @click="removeRule(index)">×</button></div>
        </li>
      </ol>
    </div></details>
    <details v-if="sourceBlocks.length" class="settings-group source-rule-list"><summary>{{ t('filter.loadedRules') }} · {{ sourceBlocks.length }}</summary><div class="settings-group-body">
      <input v-model="loadedSearch" type="search" :placeholder="t('filter.searchRules')" :aria-label="t('filter.searchRules')" />
      <ol class="filter-rules source-rules"><li v-for="block in loadedMatches.slice(0,loadedLimit)" :key="block.start" :class="{ 'rule-selected': editingSourceStart === block.start }"><span class="rule-number">{{ block.line }}</span><div class="rule-name" :title="blockTitle(block)"><span>{{ block.settings.show ? t('filter.show') : t('filter.hide') }} · {{ blockTitle(block) }}</span><small :title="block.conditions.join(' · ')">{{ block.conditions.join(' · ') }}</small></div><div class="rule-actions"><button class="rule-edit" @click="editSource(block)">{{ t('filter.edit') }}</button></div></li></ol>
      <button v-if="loadedMatches.length > loadedLimit" @click="loadedLimit += 20">{{ t('filter.moreBases') }} · {{ Math.min(loadedLimit,loadedMatches.length) }} / {{ loadedMatches.length }}</button>
    </div></details>
    <section class="filter-rule settings-group">
      <h3 class="filter-rule-heading">{{ t(editingIndex !== null || editingSourceStart !== null ? 'filter.editRule' : 'filter.rule') }}<button v-if="editingIndex !== null || editingSourceStart !== null" @click="newRule">{{ t('filter.newRule') }}</button></h3>
      <div class="filter-rule-body">
      <div v-if="!editingBlock" class="filter-rule-row rule-setup">
        <label>{{ t('filter.template') }}<select class="rule-template" :value="templateId" @change="applyTemplate"><option value="">{{ t('filter.chooseTemplate') }}</option><option v-for="id in lootTemplateIds" :key="id" :value="id">{{ t('filter.template.' + id) }}</option></select></label>
        <label>{{ t('filter.scope') }}<select class="rule-scope" :value="rule.scope ?? 'base'" @change="changeScope(($event.target as HTMLSelectElement).value as 'base' | 'groups')"><option value="base">{{ t('filter.scopeBase') }}</option><option value="groups">{{ t('filter.scopeGroups') }}</option></select></label>
      </div>
      <div v-if="editingBlock" class="source-rule-context"><p>{{ t('filter.sourceEditing') }}</p><p v-if="editingBlock.bases.length > 1">{{ t('filter.sharedRule') }} {{ editingBlock.bases.map(label).join(', ') }}</p><p>{{ editingBlock.conditions.join(' · ') }}</p></div>
      <template v-if="rule.scope === 'groups' && !editingBlock">
        <div class="group-selection"><span>{{ t('filter.includedGroups') }}</span><div class="group-chips" role="group" :aria-label="t('filter.includedGroups')"><button v-for="id in lootGroupIds" :key="id" type="button" :data-rule-group="id" :aria-pressed="!!rule.groups?.includes(id)" :class="{ selected: rule.groups?.includes(id) }" @click="toggleGroup(id)">{{ t('filter.group.' + id) }}</button></div></div>
        <div class="group-selection"><span>{{ t('filter.exclusions') }}</span><small class="muted">{{t('filter.exclusionsHint')}}</small><div class="group-chips" role="group" :aria-label="t('filter.exclusions')"><button v-for="id in availableExceptions" :key="id" type="button" :data-rule-exception="id" :aria-pressed="excludedGroupSelected(rule.excludedGroups ?? [],id)" :class="{ selected: excludedGroupSelected(rule.excludedGroups ?? [],id) }" @click="toggleGroup(id,true)">{{ t('filter.group.' + id) }}</button></div></div>
        <label v-if="!rule.show" class="check"><input v-model="rule.showExcluded" type="checkbox" :disabled="!rule.excludedGroups?.length" />{{ t('filter.forceExceptions') }}</label>
        <p v-if="!classSets.included.length" class="muted">{{ t('filter.emptyGroups') }}</p>
      </template>
      <template v-else>
      <div class="filter-rule-row">
        <label>{{ t('filter.category') }}<select v-model="category" class="filter-category" @change="visibleCount = 40"><option value="">{{ t('filter.allCategories') }}</option><option v-for="group in categories" :key="group.id" :value="group.id">{{ t('filter.category.' + group.id) }} ({{ group.types.size }})</option></select></label>
        <label>{{ t('filter.findBase') }}<input v-model="baseSearch" type="search" :placeholder="rule.base ? label(rule.base) : t('filter.base')" maxlength="300" @input="visibleCount = 40" /></label>
      </div>
      <div v-if="baseSearch.trim() || !rule.base || category" class="base-choices" role="group" :aria-label="t('filter.base')"><button v-for="entry in choices" :key="entry.base" :title="entry.base" @click="selectBase(entry.base)">{{ entry.label }}</button><span v-if="!choices.length" class="muted">{{ t('filter.noBases') }}</span><button v-if="choices.length < matchingBases.length" class="load-more" @click="visibleCount += 40">{{ t('filter.moreBases') }} · {{ choices.length }} / {{ matchingBases.length }}</button></div>
      <div v-if="rule.base" class="selected-base"><strong>{{ label(rule.base) }}</strong><button :title="t('filter.clearBase')" @click="rule.base = ''">×</button></div>
      </template>
      <div class="filter-rule-row">
        <label>{{ t('filter.action') }}<select v-model="rule.show"><option :value="true">{{ t('filter.show') }}</option><option :value="false">{{ t('filter.hide') }}</option></select></label>
        <div v-if="!editingBlock"><span>{{ t('filter.rarity') }}</span><FilterRarityPicker class="rule-rarity" :model-value="selectedRarities(rule)" :t="t" @update:model-value="setRarities(rule,$event)" /></div>
        <label v-if="!editingBlock">{{ t('craft.ilvl') }}<input :value="rule.minLevel ?? ''" type="number" min="1" max="100" @input="rule.minLevel = ($event.target as HTMLInputElement).value ? Number(($event.target as HTMLInputElement).value) : null" /></label>
      </div>
      <p v-if="rule.scope === 'groups'" class="group-summary">{{ groupSummary }}</p>
      <div class="filter-rule-row">
        <label v-for="field in (['text','border','background'] as const)" :key="field">{{ t('filter.' + field) }}<input v-model="rule[field]" type="color" /></label>
        <label>{{ t('filter.fontSize') }}<input v-model.number="rule.size" type="number" min="1" max="45" /></label>
      </div>
      <div class="filter-sound-controls">
        <label>{{ t('filter.sound') }}<select :value="rule.soundFile || String(rule.sound)" @change="chooseSound"><option value="0">{{ t('filter.none') }}</option><option v-for="id in 16" :key="id" :value="String(id)">{{ t('filter.signal') }} {{ id }}</option><option v-for="sound in sounds" :key="sound.name" :value="sound.name">{{ sound.label }}</option><option v-if="rule.soundFile && !sounds.some(sound => sound.name === rule.soundFile)" :value="rule.soundFile">{{ rule.soundFile }}</option></select></label>
        <label>{{ t('filter.volume') }} · {{ rule.volume ?? 200 }}<input v-model.number="rule.volume" type="range" min="0" max="300" step="10" @input="player && (player.volume = (rule.volume ?? 200) / 300)" @change="previewSound" /></label>
        <button type="button" :disabled="!rule.sound && !rule.soundFile" :title="t('filter.listen')" :aria-label="t('filter.listen')" @click="previewSound">▶</button>
        <button type="button" :title="t('filter.soundHelp')" @click="soundInput?.click()">{{ t('filter.uploadSound') }}</button>
        <input ref="soundInput" class="file-input" type="file" accept=".mp3,.wav,.ogg" :aria-label="t('filter.uploadSound')" @change="importSound" />
      </div>
      <div class="filter-preview" :style="{ color: rule.text, background: rule.background, borderColor: rule.border, fontSize: rule.size + 'px', opacity: rule.show ? 1 : .4 }">{{ rule.scope === 'groups' ? ruleName(rule) || t('filter.preview') : rule.base ? label(rule.base) : t('filter.preview') }}</div>
      <button class="rule-apply" :disabled="!rendered || (editingIndex === null && !editingBlock && rules.length >= 100)" @click="add">{{ t(editingIndex !== null || editingBlock ? 'filter.applyChanges' : 'filter.add') }}</button>
      </div>
    </section>

    <details v-if="output" class="settings-group"><summary>{{ t('filter.result') }}</summary><div class="settings-group-body"><pre>{{ output }}</pre></div></details>
    <div class="filter-save-row"><label class="filter-name-label" :aria-label="t('filter.filename')"><div class="filter-name-input"><span>ExileCompass{{filterSuffix.trim()?'-':''}}</span><input v-model="filterSuffix" maxlength="60" :placeholder="t('filter.filenameSuffix')" :aria-label="t('filter.filename')" /><span>.filter</span></div></label><button :disabled="(!output.trim() && !rendered) || saving" @click="save">{{ t('filter.save') }}</button></div>
    <p v-if="status" role="status" class="filter-status">{{ status }}</p>
  </div>
</template>
<style scoped>
.capture-rule-added{color:#71d99c;font-size:12px;margin:4px 0}
.capture-level-range{display:flex;gap:6px}.capture-level-range label{flex:1;min-width:0}.capture-level-range input{width:100%;box-sizing:border-box}
.capture-hide-controls{display:grid;gap:6px;border:1px solid var(--control-border);padding:8px;border-radius:4px}.capture-hide-controls>button{justify-self:start}.hidden-rule-actions{display:flex;align-items:center;gap:4px;flex-shrink:0}.hidden-rule-actions button{font-size:12px;padding:3px 7px}.hidden-rule-editor{margin-top:8px}.hidden-type-row{display:flex;align-items:center;justify-content:space-between;gap:6px}.filter-save-row{display:flex;align-items:center;gap:8px;min-width:0}.filter-save-row>.filter-name-label{flex:1;min-width:0;margin:0}.filter-save-row>button{flex:0 0 auto;white-space:nowrap}.filter-name-input{display:flex;gap:6px;align-items:center}.filter-name-input input{flex:1;min-width:0}.filter-editor { display: grid; gap: 7px; } textarea { width: 100%; color: inherit; background: #10151b; }
.preset-controls { display: flex; align-items: end; gap: 6px; flex-wrap: wrap; } .preset-controls label { flex: 1; min-width: 180px; }
.preset-controls button { min-height: 26px; } .preset-version { font-size: 11px; color: #b6a780; }
.preset-samples { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,280px),1fr)); gap: 12px 8px; align-items: center; padding: 14px 8px; max-height: 330px; overflow-y: auto; border: 1px solid #544d3d; border-radius: 3px; background: radial-gradient(ellipse at center,#252a23,#101410); }
.preset-sample { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 4px; min-width: 0; }
.preset-item { display: inline-block; max-width: 100%; padding: 1px 5px; border: 1px solid; font-family: Georgia,serif; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.preset-hidden { opacity: .35; } .preset-sample small { color: #a4acb5; font-size: 10px; }
.filter-editor { font-size: 12px; } .filter-editor .filter-rule { padding: 0; display: block; min-width: 0; background: transparent; }
.filter-rule-heading { margin: 0; padding: 7px 9px; font-size: 12px; font-weight: 400; color: #dbd3bc; background: #8c795411; border-bottom: 1px solid #544d3d; }
.filter-rule-body { padding: 8px; display: grid; gap: 6px; }
.filter-sound-controls { display: flex; flex-wrap: wrap; align-items: end; gap: 6px; border-top: 1px solid #544d3d; padding-top: 7px; }
.filter-sound-controls label { flex: 1; min-width: 130px; } .filter-sound-controls input[type=range] { width: 100%; padding: 0; }
.filter-sound-controls button { min-height: 26px; }
.filter-editor label { gap: 2px; min-width: 0; } .filter-editor input:not([type=color]), .filter-editor select { min-height: 26px; padding: 3px 6px; font-size: 12px; box-sizing: border-box; }
.filter-editor input[type=search] { width: 100%; color: var(--text, #dce1e8); background: #10151b; border: 1px solid #3b4652; border-radius: 4px; }
.filter-editor input[type=search]:focus { outline: 1px solid #aa925f; outline-offset: -1px; }
.filter-editor .file-input { display: none; } .filter-toolbar { display: flex; align-items: center; gap: 8px; min-width: 0; } .filter-toolbar .muted { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.filter-info { margin-left: auto; cursor: help; border: 1px solid #687077; border-radius: 50%; width: 16px; text-align: center; flex-shrink: 0; }
.base-choices { max-height: 106px; overflow-y: auto; display: flex; flex-wrap: wrap; align-content: start; gap: 3px; padding: 4px; background: #10151b80; border: 1px solid #343e48; border-radius: 4px; }
.base-choices button { font-size: 11px; min-height: 23px; } .selected-base { display: flex; align-items: center; gap: 6px; color: #e5c789; } .selected-base button { margin-left: auto; }
.filter-rule-row { display: flex; flex-wrap: wrap; gap: 6px; } .filter-rule-row label { flex: 1; min-width: 75px; }
.filter-preview { width: fit-content; max-width: 100%; border: 2px solid; margin: 8px auto; padding: 2px 6px; overflow-wrap: anywhere; font-family: Georgia,serif; }
.filter-rules { padding-left: 20px; } .filter-rules li { padding: 3px; } button { padding: 3px 6px; } pre { max-height: 180px; overflow: auto; font-size: 11px; } .filter-status { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>

<style scoped>
.capture-level-range{display:flex;gap:6px}.capture-level-range label{flex:1;min-width:0}.capture-level-range input{width:100%;box-sizing:border-box}
.filter-rules { padding: 0; margin: 0; list-style: none; }
.filter-rules li { display: grid; grid-template-columns: 24px minmax(0,1fr) auto; align-items: center; gap: 7px; padding: 6px 4px; border-bottom: 1px solid #544d3d80; }
.filter-rules li:last-child { border-bottom: 0; }
.rule-number { color: #97a3b8; font-size: 11px; text-align: right; }
.rule-name { min-width: 0; overflow-wrap: anywhere; }
.rule-name > span, .rule-name small { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.rule-name small { margin-top: 3px; color: #97a3b8; font-size: 10px; }
.rule-actions { display: flex; align-items: center; justify-content: flex-end; gap: 5px; }
.rule-actions button { min-width: 26px; height: 26px; padding: 2px 6px; border-radius: 4px; line-height: 20px; font-size: 12px; }
.rule-actions .rule-edit { min-width: 70px; }
.rule-selected { background: #66573625; }
.source-rules { max-height: 240px; overflow-y: auto; }
.filter-rule-heading { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.filter-rule-heading button { font-size: 11px; }
.source-rule-context { padding: 6px 8px; border: 1px solid #544d3d; border-radius: 3px; color: #b7c0cc; font-size: 11px; overflow-wrap: anywhere; }
.source-rule-context p { margin: 2px 0; }
@media (max-width: 520px) { .filter-rules li { grid-template-columns: 20px minmax(0,1fr); } .rule-actions { grid-column: 2; } }
</style>

<style scoped>
.capture-level-range{display:flex;gap:6px}.capture-level-range label{flex:1;min-width:0}.capture-level-range input{width:100%;box-sizing:border-box}
.rule-setup { padding-bottom: 6px; border-bottom: 1px solid #544d3d; }
.group-selection { display: grid; gap: 4px; color: #97a3b8; font-size: 11px; }
.group-chips { display: flex; flex-wrap: wrap; gap: 4px; padding: 5px; max-height: 135px; overflow-y: auto; border: 1px solid #3b4652; border-radius: 4px; background: #10151b80; }
.group-chips button { min-height: 24px; padding: 3px 7px; font-size: 11px; }
.group-chips button.selected::before {content:"✓";margin-right:4px;color:#f0dfb8;}
.group-chips button.selected { color: #eddaad; border-color: #9c855c; background: #66573640; }
.group-summary { margin: 0; padding: 7px 8px; border: 1px solid #625841; border-radius: 3px; color: #d7c89f; font-size: 11px; line-height: 1.4; }
</style>
