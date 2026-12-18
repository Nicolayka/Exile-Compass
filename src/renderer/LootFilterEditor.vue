<script setup lang="ts">
import RecentFilterPicker from './RecentFilterPicker.vue';
import {migrateFilterBases,currentFilterBase,type FilterBaseMigration} from '../core/features/filter-compatibility';
import {filterRuleConflicts} from '../core/features/filter-rule-conflicts';
import FilterMinimapIcon from './FilterMinimapIcon.vue';
import MinimapIconPreview from './MinimapIconPreview.vue';
import type {MinimapSetting} from '../core/features/filter-minimap-icon';
import FilterTierPicker from './FilterTierPicker.vue';
import {copiedUnidentifiedTier} from '../core/features/filter-unidentified-tier';
import MechanicHelp from './MechanicHelp.vue';
import {readFilterEdits,writeFilterEdits,recordFilterEdit,planFilterUpdate,type FilterEdit} from '../core/features/filter-update';
import {stripFilterExportNotice} from '../core/features/filter-export-notice';
import {licensedFilterPreset} from '../core/features/filter-preset-notice';
import FilterRarityPicker from './FilterRarityPicker.vue';
import {selectedRarities,setRarities,type FilterRarity,type RaritySelection} from '../core/features/filter-rarity';
import {capturedFilterCandidates,capturedFilterGroup,capturedFilterType,addHiddenType,renderHiddenType,readHiddenTypes,serializeHiddenTypes,type HiddenItemType} from '../core/features/loot-filter-hidden-types';
import {useItemCapture} from './use-item-capture';
import { explainFilter, filterFacts } from '../core/features/filter-explain';
import { computed, nextTick, onMounted, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { neverSinkPresetIds, filterProviders, presetProvider, presetAuthor, previewFilter, type FilterPreset, type FilterPresetId } from '../core/features/filter-presets';
import { bundledCatalog } from '../core/features/market-api/base-catalog';
import baseNames from '../../data/filter-base-names.json';
import { filterFileName, cloneLootRule, defaultLootRule, lootRuleTemplate, renderLootRule, type LootRule } from '../core/features/loot-filter';
import { lootGroupIds, toggleExcludedGroup, excludedGroupSelected, groupClasses, ruleClassSets, lootTemplateIds, type LootGroupId, type LootTemplateId } from '../core/features/loot-filter-groups';
import { readLootFilter, serializeLootFilter, scanFilterBlocks, editFilterBlock, type FilterBlock } from '../core/features/loot-filter-document';
const windowApi=window.marketRitual;
const props = defineProps<{ t: (key: string) => string; language?: 'ru' | 'en';initialText?:string }>();
function rarityLabel(value:RaritySelection){const selected=selectedRarities(value);return selected.length?selected.map(r=>props.t('filter.rarity.'+r)).join(', '):props.t('filter.any');}
const workspaceTabs=['file','rules','review'] as const;
const editorTab=ref<typeof workspaceTabs[number]>('file');
const ruleMode=ref<'sample'|'manual'>('manual');
const composerElement=ref<HTMLElement>();
const ruleSearch=ref('');
const source = ref('');
const compatibilityChanges=ref<FilterBaseMigration[]>([]);
const baseEdits=ref<FilterEdit[]>([]),updateReview=ref(false),untracked=ref(false),replaceUnknown=ref(false);
const conflictChoices=ref<Record<number,'local'|'new'>>({});
const updatePlan=computed(()=>preset.value?planFilterUpdate(licensedFilterPreset(preset.value),baseEdits.value):null);
watch(source,()=>{if(updateReview.value){conflictChoices.value={};replaceUnknown.value=false;}});
const canUpdate=computed(()=>!!updatePlan.value&&(!untracked.value||replaceUnknown.value)&&updatePlan.value.conflicts.every(c=>!!conflictChoices.value[c.index]));
const debugText = ref('');
const captureAdded=ref(false);
watch(debugText,()=>{captureAdded.value=false;},{flush:'sync'});
function resetCaptureForm(){debugText.value='';captureScope.value='base';captureShow.value=false;captureMin.value='';captureMax.value='';captureRarity.value=[];captureTier.value=null;captureIcon.value=null;debugError.value='';}
const hiddenTypes=ref<HiddenItemType[]>([]),hideUndo=ref<HiddenItemType[][]>([]);
const hiddenEditIndex=ref<number|null>(null),hiddenDraft=ref<HiddenItemType|null>(null),hiddenEditError=ref('');
function cancelHiddenEdit(){hiddenEditIndex.value=null;hiddenDraft.value=null;hiddenEditError.value='';}
function editHidden(index:number){editorTab.value='rules';ruleMode.value='sample';void nextTick(()=>composerElement.value?.scrollIntoView?.({block:'start'}));hiddenEditIndex.value=index;hiddenDraft.value=JSON.parse(JSON.stringify(hiddenTypes.value[index]));hiddenDraft.value!.show=!!hiddenDraft.value!.show;hiddenEditError.value='';}
function saveHiddenEdit(){if(hiddenEditIndex.value===null||!hiddenDraft.value)return;try{const draft={...hiddenDraft.value};if(draft.minLevel===undefined)delete draft.minLevel;if(draft.maxLevel===undefined)delete draft.maxLevel;if(draft.unidentifiedTier==null)delete draft.unidentifiedTier;if(draft.minimapIcon==null)delete draft.minimapIcon;renderHiddenType(draft);const next=hiddenTypes.value.map((entry,index)=>index===hiddenEditIndex.value?draft:entry);serializeHiddenTypes(next,'');changeHidden(next);}catch{hiddenEditError.value='filter.hidden.invalid';}}
function hiddenBound(field:'minLevel'|'maxLevel',event:Event){if(hiddenDraft.value){const value=(event.target as HTMLInputElement).value;if(value==='')delete hiddenDraft.value[field];else hiddenDraft.value[field]=Number(value);}}
const hiddenPanel=ref<HTMLDetailsElement>();
const captureBaseChoice=ref('');
const captureCandidates=computed(()=>capturedFilterCandidates(debugText.value));
watch(debugText,()=>{captureBaseChoice.value='';},{flush:'sync'});
const captureType=computed(()=>capturedFilterType(debugText.value,captureBaseChoice.value));
const captureGroup=computed(()=>capturedFilterGroup(debugText.value));
const captureScope=ref('base'),captureShow=ref(false),captureMin=ref<number|string>(''),captureMax=ref<number|string>('');
const captureRarity=ref<FilterRarity[]>([]);
const captureTier=ref<number|null>(null);
const captureIcon=ref<MinimapSetting>(null);
watch(debugText,text=>{captureTier.value=copiedUnidentifiedTier(text);},{immediate:true});
watch(captureType,value=>{captureRarity.value=value?selectedRarities(value):[];});
function changeHidden(next:HiddenItemType[]){hideUndo.value=[...hideUndo.value.slice(-19),hiddenTypes.value.map(e=>({...e}))];hiddenTypes.value=next;cancelHiddenEdit();}
function hideCaptured(){
 if((captureScope.value==='base'?!captureType.value:!captureGroup.value)||!output.value.trim())return;
 try{const next=addHiddenType(hiddenTypes.value,{base:captureScope.value==='base'?captureType.value!.base:'',rarity:captureRarity.value.length===1?captureRarity.value[0]!:'',...(captureRarity.value.length>1?{rarities:[...captureRarity.value]}:{}),...(captureScope.value==='group'?{group:captureGroup.value!}:{}),...(captureShow.value?{show:true}:{}),...(captureIcon.value!==null?{minimapIcon:captureIcon.value}:{}),...(captureTier.value!==null?{unidentifiedTier:captureTier.value}:{}),...(captureMin.value!==''?{minLevel:Number(captureMin.value)}:{}),...(captureMax.value!==''?{maxLevel:Number(captureMax.value)}:{})});if(JSON.stringify(next)===JSON.stringify(hiddenTypes.value)){status.value=props.t('filter.hidden.exists');return;}changeHidden(next);resetCaptureForm();status.value='';captureAdded.value=true;}
 catch{status.value=props.t('filter.hidden.invalid');}
}
function undoHidden(){const previous=hideUndo.value.pop();if(previous){hiddenTypes.value=previous;cancelHiddenEdit();}}

const {busy:debugBusy,remaining:debugSeconds,notice:debugError,read:readDebug,cancel:cancelDebug}=useItemCapture();
watch(()=>props.initialText,text=>{if(text){debugText.value=text;editorTab.value='rules';ruleMode.value='sample';}},{immediate:true});
let debugActive=true;
onBeforeUnmount(()=>{debugActive=false;});
const debugResult = computed(() => debugText.value && reviewOutput.value.trim() ? explainFilter(reviewOutput.value,{...filterFacts(debugText.value),...(captureType.value?{BaseType:captureType.value.base}:{})}) : null);
async function debugCapture() {
 if(debugBusy.value)return;debugText.value='';const result=await readDebug();if(!debugActive)return;if(result)debugText.value=result.text;await window.marketRitual.openSettingsWindow();
}

function debugEdit(){
 const raw=debugResult.value?.raw;if(!raw)return;
 if(ruleMode.value==='manual'&&rendered.value.trim()===raw.trim()){editorTab.value='rules';void nextTick(()=>composerElement.value?.scrollIntoView?.({block:'start'}));return;}
 if(ruleMode.value==='sample'&&hiddenDraft.value){try{if(renderHiddenType(hiddenDraft.value).trim()===raw.trim()){editorTab.value='rules';void nextTick(()=>composerElement.value?.scrollIntoView?.({block:'start'}));return;}}catch{/* Invalid pending data is handled by the rule editor. */}}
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
const loadedLimit = ref(20);
watch(ruleSearch, () => { loadedLimit.value = 20; });
const baseSearch = ref('');
const status = ref('');
const saving = ref(false);
const fileInput = ref<HTMLInputElement>();
const fileName = ref('');
const filterSuffix=ref('');
const presetId = ref<FilterPresetId>('2-SEMI-STRICT');
const neverSinkId=ref<FilterPresetId>('2-SEMI-STRICT');
watch(neverSinkId,id=>{presetId.value=id;},{flush:'sync'});
const preset = ref<FilterPreset | null>(null);
const presetBusy = ref(false);
const presetSamples = computed(() => preset.value ? previewFilter(preset.value.text) : []);
const previousSource = ref<{ text: string; name: string; edits:FilterEdit[]; untracked:boolean } | null>(null);
let presetRequest = 0;
watch(presetId, () => { updateReview.value=false;conflictChoices.value={};replaceUnknown.value=false; presetRequest++; preset.value = null; presetBusy.value = false; },{flush:'sync'});
onBeforeUnmount(() => { presetRequest++; });
async function showPreset(id:FilterPresetId=presetId.value) {
  if (!window.marketRitual.filterPreset || presetBusy.value) return;
  presetId.value=id;
  const request = ++presetRequest; presetBusy.value = true; preset.value = null; status.value = '';
  try {
    const result = await window.marketRitual.filterPreset(presetId.value);
    if (request === presetRequest) preset.value = result;
  } catch { if (request === presetRequest) status.value = props.t('filter.presetFailed'); }
  finally { if (request === presetRequest) presetBusy.value = false; }
}
function usePreset() {
  if (!preset.value || preset.value.id !== presetId.value) return;
  updateReview.value=true;conflictChoices.value={};replaceUnknown.value=false;
}
function confirmPreset() {
  if(!preset.value||!updatePlan.value||!canUpdate.value)return;
  previousSource.value={text:source.value,name:fileName.value,edits:structuredClone(JSON.parse(JSON.stringify(baseEdits.value))),untracked:untracked.value};
  let next=updatePlan.value.source;const bom=next.startsWith('\uFEFF')?'\uFEFF':'';next=next.slice(bom.length);const edits=[...updatePlan.value.edits];
  for(const conflict of [...updatePlan.value.conflicts].sort((a,b)=>source.value.indexOf(b.local)-source.value.indexOf(a.local))){if(conflictChoices.value[conflict.index]==='local'){
    // Offsets can shift after other edits: never replace a candidate by a stale offset.
    // Preserve the local rule as an explicit priority rule instead.
    next=conflict.local+'\n\n'+next;edits.push({...conflict});
  }}
  source.value=bom+next;baseEdits.value=edits;untracked.value=false;updateReview.value=false;
  if(editingSourceStart.value!==null)newRule();
  fileName.value=presetAuthor(preset.value.id)+' '+preset.value.version+' · '+preset.value.id;editorTab.value='rules';
  status.value=props.t('filter.presetApplied');
}
function undoPreset() {
  if(!previousSource.value)return;
  source.value=previousSource.value.text;fileName.value=previousSource.value.name;baseEdits.value=previousSource.value.edits;untracked.value=previousSource.value.untracked;
  if(editingSourceStart.value!==null)newRule();previousSource.value=null;updateReview.value=false;status.value='';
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
const bases = [...new Set(catalog.types.filter(visibleBase).map(currentFilterBase))].sort();
const category = ref('');
const visibleCount = ref(40);
const categories = (catalog.groups ?? []).map(group => ({ id: group.id, types: new Set(group.types.filter(visibleBase).map(currentFilterBase)) }));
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
  const query = ruleSearch.value.toLocaleLowerCase().trim();
  return sourceBlocks.value.filter(block => !query || (block.bases.map(base => base + ' ' + label(base)).join(' ') + ' ' + block.conditions.join(' ')).toLocaleLowerCase().includes(query));
});
function blockTitle(block: FilterBlock) { return block.bases.length ? block.bases.map(label).join(', ') : block.conditions[0] ?? props.t('filter.allItems'); }
function editRule(index: number) { editorTab.value='rules';ruleMode.value='manual'; editingIndex.value = index; editingSourceStart.value = null; templateId.value = ''; Object.assign(rule,defaultLootRule(),cloneLootRule(rules.value[index]!)); baseSearch.value = ''; }
function editSource(block: FilterBlock, base = block.bases[0] ?? '', navigate=true) { if(navigate){editorTab.value='rules';ruleMode.value='manual';} editingIndex.value = null; editingSourceStart.value = block.start; templateId.value = ''; Object.assign(rule,defaultLootRule(),block.settings,{ base }); baseSearch.value = ''; }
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
const outputMigration = computed(() => migrateFilterBases(writeFilterEdits(serializeHiddenTypes(hiddenTypes.value,serializeLootFilter(rules.value,source.value)),baseEdits.value,!untracked.value)));
const output = computed(()=>outputMigration.value.text);
const shownMigrations=computed(()=>[...new Map([...compatibilityChanges.value,...outputMigration.value.changes].map(c=>[c.from,c])).values()]);
const ruleReferences=computed(()=>[
 ...hiddenTypes.value.map((_,index)=>({kind:'sample' as const,index})),
 ...rules.value.flatMap((rule,index)=>scanFilterBlocks(renderLootRule(rule)).map(()=>({kind:'manual' as const,index}))),
 ...sourceBlocks.value.map((_,index)=>({kind:'base' as const,index})),
]);
const includeBaseConflicts=ref(false);
const overlapAnalysis=computed(()=>{const own=new Set(ruleReferences.value.flatMap((r,i)=>r.kind!=='base'?[i]:[]));return filterRuleConflicts(output.value,includeBaseConflicts.value||!own.size?undefined:own);});
function overlapsFor(kind:'sample'|'manual'|'base',index:number){
 const ids=new Set(ruleReferences.value.flatMap((r,i)=>r.kind===kind&&r.index===index?[i]:[]));
 return overlapAnalysis.value.conflicts.filter(c=>ids.has(c.first)||ids.has(c.second));
}
function showOverlapRule(id:number){
 const ref=ruleReferences.value[id];if(!ref)return;ruleSearch.value='';editorTab.value='rules';
 if(ref.kind==='sample')editHidden(ref.index);else {cancelHiddenEdit();ruleMode.value='manual';if(ref.kind==='manual')editRule(ref.index);else {const block=sourceBlocks.value[ref.index];if(block)editSource(block);}}
}
const recentRefresh=ref(0),recentOpening=ref(false);
const savedState=ref('');
function pendingManualState(){
 if(editingBlock.value)return rendered.value===editingBlock.value.raw?'':rendered.value||JSON.stringify(rule);
 if(editingIndex.value!==null){try{return rendered.value===renderLootRule(rules.value[editingIndex.value]!)?'':rendered.value||JSON.stringify(rule);}catch{return JSON.stringify(rule);}}
 return JSON.stringify(rule)===JSON.stringify(defaultLootRule())?'':JSON.stringify(rule);
}
function pendingSampleState(){if(!hiddenDraft.value||hiddenEditIndex.value===null)return '';try{const next=renderHiddenType(hiddenDraft.value);return next===renderHiddenType(hiddenTypes.value[hiddenEditIndex.value]!)?'':next;}catch{return JSON.stringify(hiddenDraft.value);}}
const editorState=()=>JSON.stringify([output.value,filterSuffix.value,pendingManualState(),pendingSampleState()]);
onMounted(()=>{savedState.value=editorState();});
function loadFilter(text:string,name:string){
 if(text.length>2_000_000||! /\.filter$/iu.test(name))throw Error('Invalid filter');
 const migrated=migrateFilterBases(stripFilterExportNotice(text));const originalText=migrated.text;if(originalText.includes('\0')||!/^[ \t\uFEFF]*(?:Show|Hide|Minimal|Import)\b/mu.test(originalText))throw Error('Invalid filter');
 // Parse everything before replacing the current editor state.
 const tracked=readFilterEdits(originalText),imported=readHiddenTypes(tracked.source),parsed=readLootFilter(imported.source);
 baseEdits.value=tracked.edits;untracked.value=!tracked.verified;updateReview.value=false;
 hiddenTypes.value=imported.hidden;hideUndo.value=[];cancelHiddenEdit();
 source.value=parsed.source;rules.value=parsed.rules;fileName.value=name;ruleSearch.value='';
 compatibilityChanges.value=migrated.changes;
 const ownName=/^ExileCompass(?:-(.+))?\.filter$/iu.exec(name);filterSuffix.value=ownName?.[1]??'';previousSource.value=null;
 newRule();if(rules.value.length)editRule(0);else{const first=sourceBlocks.value.find(block=>block.bases.length);if(first)editSource(first);}
 status.value=props.t('filter.workspace.opened')+' '+name;editorTab.value='rules';if(debugText.value.trim())ruleMode.value='sample';savedState.value=editorState();
}
async function openRecentFilter(id:string){
 if(recentOpening.value||saving.value)return;
 if(editorState()!==savedState.value&&!window.confirm(props.t('filter.recent.discard')))return;
 const before=editorState();recentOpening.value=true;
 try{const file=await window.marketRitual.openRecentLootFilter?.(id);if(!debugActive)return;if(editorState()!==before){status.value=props.t('filter.recent.changed');return;}if(!file)throw Error('Missing filter');loadFilter(file.text,file.name);}
 catch{status.value=props.t('filter.recent.unavailable');recentRefresh.value++;}
 finally{recentOpening.value=false;}
}
async function importFile(event:Event){
 const file=(event.target as HTMLInputElement).files?.[0];if(!file)return;
 try{if(file.size>2_000_000)throw Error('Invalid filter');loadFilter(await file.text(),file.name);}
 catch{status.value=props.t('filter.invalid');}
 if(fileInput.value)fileInput.value.value='';
}

function add() {
  if (!rendered.value) return;
  if (editingBlock.value) {
    const block = editingBlock.value;
    try{baseEdits.value=recordFilterEdit(baseEdits.value,block.raw,rendered.value);}catch{status.value=props.t('filter.invalidRule');return;}
    source.value = source.value.slice(0,block.start) + rendered.value + source.value.slice(block.end);
    const updated = sourceBlocks.value.find(entry => entry.start === block.start); if (updated) editSource(updated,rule.base,false);
  } else if (editingIndex.value !== null) rules.value.splice(editingIndex.value,1,cloneLootRule(rule));
  else { if (rules.value.length >= 100) return; rules.value.unshift(cloneLootRule(rule)); editingIndex.value = 0; }
}
async function save() {
  try{filterFileName(filterSuffix.value);}catch{status.value=props.t('filter.filenameInvalid');return;}
  if (saving.value || (!output.value && !rendered.value)) return;
  if(ruleMode.value==='sample'&&hiddenDraft.value){saveHiddenEdit();if(hiddenDraft.value){editorTab.value='rules';return;}}
  if (ruleMode.value==='manual' && (rule.scope === 'groups' || rule.base || editingBlock.value) && !rendered.value) { status.value = props.t('filter.invalidRule'); return; }
  if (ruleMode.value==='manual' && rendered.value) add();
  saving.value = true; status.value = '';
  try {
    const used = new Set([...rules.value.map(rule => rule.soundFile), ...sourceBlocks.value.map(block => block.settings.soundFile)]);
    const assets = sounds.value.filter(sound => used.has(sound.name)).map(({ name, data }) => ({ name, data }));
    const result = filterSuffix.value.trim() ? await window.marketRitual.saveLootFilter?.(output.value, assets, filterSuffix.value.trim()) : assets.length ? await window.marketRitual.saveLootFilter?.(output.value, assets) : await window.marketRitual.saveLootFilter?.(output.value);
    if(result){fileName.value=result.file.replace(/^.*[\\/]/u,'');savedState.value=editorState();recentRefresh.value++;}
    if (result) status.value = props.t('filter.saved') + ' ' + result.file + (result.backup ? '\n' + props.t('filter.backup') + ' ' + result.backup : '') + (hiddenTypes.value.length || hideUndo.value.length ? '\n'+props.t('filter.hidden.reload') : '');
  } catch(error) { const message=String(error);status.value=props.t(message.includes('Filter imports itself')?'filter.hidden.selfImport':message.includes('Filter dependency missing')?'filter.hidden.missingDependency':'filter.saveFailed'); }
  finally { saving.value = false; }
}
const workspaceDirty=computed(()=>savedState.value!==''&&editorState()!==savedState.value);
const reviewOutput=computed(()=>{
 try{
  const own=rules.value.map(cloneLootRule),samples=hiddenTypes.value.map(entry=>({...entry}));let base=source.value;
  if(ruleMode.value==='manual'&&rendered.value){
   if(editingBlock.value)base=base.slice(0,editingBlock.value.start)+rendered.value+base.slice(editingBlock.value.end);
   else if(editingIndex.value!==null)own[editingIndex.value]=cloneLootRule(rule);
   else own.unshift(cloneLootRule(rule));
  }
  if(ruleMode.value==='sample'&&hiddenDraft.value&&hiddenEditIndex.value!==null)samples[hiddenEditIndex.value]={...hiddenDraft.value};
 return migrateFilterBases(serializeHiddenTypes(samples,serializeLootFilter(own,base))).text;
 }catch{return output.value;}
});
const reviewSamples=computed(()=>previewFilter(reviewOutput.value));
const sampleUnapplied=computed(()=>ruleMode.value==='sample'&&!hiddenDraft.value&&!!debugText.value.trim()&&!!(captureType.value||captureGroup.value));
const matchesRuleSearch=(value:string)=>!ruleSearch.value.trim()||value.toLocaleLowerCase().includes(ruleSearch.value.trim().toLocaleLowerCase());
const shownSampleRules=computed(()=>hiddenTypes.value.map((entry,index)=>({entry,index})).filter(({entry})=>matchesRuleSearch(summary(entry,entry.group?props.t('filter.group.'+entry.group):label(entry.base)))));
const shownOwnRules=computed(()=>rules.value.map((entry,index)=>({entry,index})).filter(({entry})=>matchesRuleSearch(summary(entry,ruleName(entry)))));
function summary(entry:{show?:boolean;rarity:string;rarities?:FilterRarity[];minLevel?:number|null;maxLevel?:number;unidentifiedTier?:number|null},target:string){
 const parts=[props.t(entry.show?'filter.show':'filter.hide')+': '+target,props.t('filter.rarity')+': '+rarityLabel(entry as RaritySelection)];
 if(entry.minLevel!=null)parts.push(props.t('filter.hidden.levelFrom')+' '+entry.minLevel);
 if(entry.maxLevel!=null)parts.push(props.t('filter.hidden.levelTo')+' '+entry.maxLevel);
 if(entry.unidentifiedTier!=null)parts.push(props.t('filter.unidentifiedTier')+': '+entry.unidentifiedTier);
 return parts.join(' · ');
}
const sampleSummary=computed(()=>summary({show:captureShow.value,rarity:'',rarities:captureRarity.value,minLevel:captureMin.value===''?null:Number(captureMin.value),maxLevel:captureMax.value===''?undefined:Number(captureMax.value),unidentifiedTier:captureTier.value},captureScope.value==='group'&&captureGroup.value?props.t('filter.group.'+captureGroup.value):captureType.value?label(captureType.value.base):props.t('filter.workspace.selectTarget')));
const manualSummary=computed(()=>{
 if(editingBlock.value)return [props.t(rule.show?'filter.show':'filter.hide')+': '+blockTitle(editingBlock.value),...editingBlock.value.conditions].filter(Boolean).join(' · ');
 if(rule.scope==='groups')return [groupSummary.value,rule.minLevel!=null?props.t('filter.hidden.levelFrom')+' '+rule.minLevel:'',rule.unidentifiedTier!=null?props.t('filter.unidentifiedTier')+': '+rule.unidentifiedTier:''].filter(Boolean).join(' · ');
 return summary(rule,ruleName(rule)||props.t('filter.workspace.selectTarget'));
});

async function onWorkspaceTabKey(event:KeyboardEvent){
 const navigation=event.currentTarget as HTMLElement|null;const index=workspaceTabs.indexOf(editorTab.value);let next=index;
 if(event.key==='ArrowRight')next=(index+1)%workspaceTabs.length;
 else if(event.key==='ArrowLeft')next=(index+workspaceTabs.length-1)%workspaceTabs.length;
 else if(event.key==='Home')next=0;else if(event.key==='End')next=workspaceTabs.length-1;else return;
 event.preventDefault();editorTab.value=workspaceTabs[next]!;await nextTick();navigation?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus();
}
function beginRule(mode:'sample'|'manual'){if(!output.value.trim()){source.value='Show\n';fileName.value=props.t('filter.workspace.untitled');}editorTab.value='rules';ruleMode.value=mode;cancelHiddenEdit();if(mode==='manual')newRule();void nextTick(()=>composerElement.value?.scrollIntoView?.({block:'start'}));}
function startNewFilter(){
 if(workspaceDirty.value&&!window.confirm(props.t('filter.workspace.newConfirm')))return;
 compatibilityChanges.value=[];
 source.value='Show\n';rules.value=[];hiddenTypes.value=[];hideUndo.value=[];baseEdits.value=[];untracked.value=false;previousSource.value=null;fileName.value=props.t('filter.workspace.untitled');filterSuffix.value='';ruleSearch.value='';cancelHiddenEdit();resetCaptureForm();newRule();status.value='';editorTab.value='rules';ruleMode.value='manual';savedState.value=editorState();
}

</script>
<template>
  <div class="filter-editor">
    <div class="filter-workspace-header">
      <nav class="filter-editor-tabs" role="tablist" @keydown="onWorkspaceTabKey" :aria-label="t('filter.workspace.navigation')"><button v-for="(tab,index) in workspaceTabs" :key="tab" type="button" role="tab" :id="'filter-tab-'+tab" :aria-controls="'filter-panel-'+tab" :aria-selected="editorTab===tab" :tabindex="editorTab===tab?0:-1" :class="{active:editorTab===tab}" @click="editorTab=tab"><span>{{index+1}}</span>{{t('filter.workspace.tab.'+tab)}}</button></nav>
      <div class="filter-current-file"><strong :title="fileName">{{fileName||t('filter.workspace.noFile')}}</strong><span v-if="workspaceDirty" class="filter-dirty">● {{t('filter.workspace.unsaved')}}</span><span class="muted">{{t('filter.workspace.ruleCount')}}: {{hiddenTypes.length+rules.length}}</span></div>
    </div>
    <input ref="fileInput" class="file-input" type="file" accept=".filter" :aria-label="t('filter.import')" @change="importFile" />
    <p class="tool-description filter-step-description">{{t('filter.workspace.help.'+editorTab)}} <MechanicHelp topic="filter" :t="t"/></p>
    <div v-if="shownMigrations.length" class="tool-description filter-compatibility" role="status"><strong>{{t('filter.compatibility.title')}}</strong><p>{{t('filter.compatibility.help')}}</p><span v-for="change in shownMigrations" :key="change.from" class="filter-rename">{{change.from}} → {{change.to}}</span></div>
    <details v-if="output.trim()" class="settings-group filter-overlaps"><summary>{{t('filter.overlap.title')}} · {{overlapAnalysis.conflicts.length}}{{overlapAnalysis.truncated?'+':''}}</summary><div class="settings-group-body">
      <p class="tool-description">{{t('filter.overlap.help')}}</p><label class="check"><input type="checkbox" v-model="includeBaseConflicts"/>{{t('filter.overlap.includeBase')}}</label>
      <p v-if="!overlapAnalysis.conflicts.length" class="muted">{{t('filter.overlap.none')}}</p>
      <ol class="filter-overlap-list"><li v-for="conflict in overlapAnalysis.conflicts" :key="conflict.first+'-'+conflict.second" :class="'overlap-'+conflict.kind"><strong>{{t('filter.overlap.'+conflict.kind)}}</strong><div><button type="button" @click="showOverlapRule(conflict.first)">{{t('filter.overlap.rule')}} {{conflict.first+1}} · {{t('filter.explain.line')}} {{conflict.firstLine}}</button><span> → </span><button type="button" @click="showOverlapRule(conflict.second)">{{t('filter.overlap.rule')}} {{conflict.second+1}} · {{t('filter.explain.line')}} {{conflict.secondLine}}</button></div><small>{{t('filter.overlap.'+conflict.kind+'Help')}}</small></li></ol>
      <p v-if="overlapAnalysis.truncated" class="muted">{{t('filter.overlap.limited')}}</p>
    </div></details>
    <div v-show="editorTab==='file'" id="filter-panel-file" class="filter-step-panel" role="tabpanel" aria-labelledby="filter-tab-file">
    <RecentFilterPicker v-if="windowApi.recentLootFilters" :t="t" :language="language" :refresh-key="recentRefresh" :opening="recentOpening||saving" @open="openRecentFilter"/>
    <details class="settings-group ready-filter-library">
      <summary>{{ t('filter.readyFilters') }}</summary><div class="settings-group-body">
      <details v-for="provider in filterProviders" :key="provider" class="settings-group preset-picker" :data-provider="provider">
      <summary>{{provider==='neversink'?'NeverSink':'Path of Filter'}}</summary>
      <div class="settings-group-body">
        <div class="preset-controls"><label v-if="provider==='neversink'">{{ t('filter.presetStrictness') }}<select v-model="neverSinkId"><option v-for="id in neverSinkPresetIds" :key="id" :value="id">{{ t('filter.preset.' + id) }}</option></select></label><button :disabled="presetBusy" @click="showPreset(provider==='neversink'?neverSinkId:'community-market')">{{ t(presetBusy ? 'filter.presetLoading' : 'filter.presetPreview') }}</button></div>
        <p class="muted">{{ t(provider==='neversink'?'filter.presetHint':'filter.communityHint') }}</p>
        <template v-if="preset && presetProvider(preset.id)===provider">
          <div class="preset-version">{{presetAuthor(preset.id)}} {{ preset.version }} · {{ new Date(preset.publishedAt).toLocaleDateString(language === 'ru' ? 'ru-RU' : 'en-GB') }}</div>
          <div class="preset-samples"><div v-for="sample in presetSamples" :key="sample.en" class="preset-sample"><span class="preset-item" :class="{ 'preset-hidden': !sample.visible }" :style="{ color: sample.color, borderColor: sample.border, background: sample.background, fontSize: Math.round(sample.size * .65) + 'px' }">{{ language === 'ru' ? sample.ru : sample.en }}</span><MinimapIconPreview v-if="sample.visible && sample.minimapIcon" :icon="sample.minimapIcon" :label="t('filter.minimap.title')"/><small v-if="!sample.visible">{{ t('filter.presetHidden') }}</small><small v-if="sample.approximate" :title="t('filter.presetApproximate')">≈</small></div></div>
          <p class="muted">{{ t('filter.presetScene') }}</p>
          <button @click="usePreset">{{ t('filter.usePreset') }}</button>
          <div v-if="updateReview&&updatePlan" class="filter-update-review"><p class="tool-description">{{t('filterUpdate.help')}}</p><p>{{t('filterUpdate.automatic')}}: {{updatePlan.edits.length}} · {{t('filterUpdate.conflicts')}}: {{updatePlan.conflicts.length}}</p><label v-if="untracked" class="check"><input v-model="replaceUnknown" type="checkbox"/>{{t('filterUpdate.untracked')}}</label><article v-for="conflict in updatePlan.conflicts" :key="conflict.index"><strong>{{t('filterUpdate.conflict')}} {{conflict.index+1}}</strong><div class="filter-update-diff"><div><small>{{t('filterUpdate.original')}}</small><pre>{{conflict.original}}</pre></div><div><small>{{t('filterUpdate.local')}}</small><pre>{{conflict.local}}</pre></div><div><small>{{t('filterUpdate.upstream')}}</small><pre>{{conflict.upstream.length?conflict.upstream.join('\n\n'):t('filterUpdate.missing')}}</pre></div></div><select v-model="conflictChoices[conflict.index]" :aria-label="t('filterUpdate.conflict')"><option :value="undefined">{{t('filterUpdate.choose')}}</option><option value="local">{{t('filterUpdate.keep')}}</option><option value="new">{{t('filterUpdate.new')}}</option></select></article><p class="muted">{{t('filterUpdate.priority')}}</p><div class="row"><button :disabled="!canUpdate" @click="confirmPreset">{{t('filterUpdate.apply')}}</button><button @click="updateReview=false">{{t('capture.cancel')}}</button></div></div>
        </template>
      </div></details>
      <button v-if="previousSource" @click="undoPreset">{{ t('filter.undoPreset') }}</button>
      </div>
    </details>
    <div class="filter-toolbar"><button @click="fileInput?.click()">{{ t('filter.import') }}</button><button type="button" @click="startNewFilter">{{t('filter.workspace.create')}}</button></div>
    <div class="filter-step-actions"><button type="button" @click="editorTab='rules'">{{t('filter.workspace.toRules')}} →</button></div></div>
    <div v-show="editorTab==='rules'" id="filter-panel-rules" class="filter-step-panel" role="tabpanel" aria-labelledby="filter-tab-rules">
      <div class="filter-rule-toolbar"><button type="button" data-add-rule="sample" @click="beginRule('sample')">+ {{t('filter.workspace.addSample')}}</button><button type="button" data-add-rule="manual" @click="beginRule('manual')">+ {{t('filter.workspace.addManual')}}</button><input v-model="ruleSearch" class="rule-list-search" type="search" :placeholder="t('filter.searchRules')" :aria-label="t('filter.searchRules')"/></div>
      <div class="filter-rules-layout"><div class="filter-rule-lists">
    <details v-if="hiddenTypes.length || hideUndo.length" ref="hiddenPanel" class="settings-group hidden-types" open><summary>{{t('filter.workspace.sampleRules')}} · {{hiddenTypes.length}}</summary><div class="settings-group-body"><p class="muted">{{t('filter.hidden.priority')}}</p><div v-for="{entry,index} in shownSampleRules" :key="JSON.stringify(entry)" class="hidden-type-row" :class="{'rule-overlap':overlapsFor('sample',index).length}" :title="overlapsFor('sample',index).length?t('filter.overlap.mark'):''"><span>{{t(entry.show?'filter.show':'filter.hide')}} · {{t(entry.group?'filter.hidden.wholeGroup':'filter.hidden.baseOnly')}}: {{entry.group?t('filter.group.'+entry.group):label(entry.base)}} · {{rarityLabel(entry)}}<span v-if="entry.minimapIcon" class="sample-rule-icon"><MinimapIconPreview :icon="entry.minimapIcon" :label="t('filter.minimap.title')"/></span><template v-if="entry.unidentifiedTier!=null"> · {{t('filter.unidentifiedTier')}}: {{entry.unidentifiedTier}}</template><template v-if="entry.minLevel!==undefined || entry.maxLevel!==undefined"> · {{t('filter.hidden.itemLevel')}} {{entry.minLevel??1}}–{{entry.maxLevel??100}}</template></span><div class="hidden-rule-actions"><button type="button" class="edit-hidden-rule" :title="t('filter.hidden.edit')" @click="editHidden(index)">{{t('filter.hidden.edit')}}</button><button type="button" class="remove-hidden-rule" :title="t('filter.hidden.remove')" @click="changeHidden(hiddenTypes.filter((_,i)=>i!==index))">×</button></div></div>
      <button v-if="hideUndo.length" @click="undoHidden">{{t('filter.hidden.undo')}}</button></div></details>

    <details v-if="rules.length" class="settings-group own-rule-list" open><summary>{{ t('filter.workspace.manualRules') }} · {{ rules.length }}</summary><div class="settings-group-body">
      <ol class="filter-rules">
        <li v-for="{entry,index} in shownOwnRules" :key="index" :class="{ 'rule-selected': editingIndex === index, 'rule-overlap': overlapsFor('manual',index).length }">
          <span class="rule-number">{{ index + 1 }}.</span><span class="rule-name">{{ entry.show ? t('filter.show') : t('filter.hide') }} · {{ ruleName(entry) }}</span>
          <div class="rule-actions"><button :disabled="index === 0" :title="t('filter.moveUp')" :aria-label="t('filter.moveUp')" @click="moveRule(index,-1)">↑</button><button :disabled="index === rules.length-1" :title="t('filter.moveDown')" :aria-label="t('filter.moveDown')" @click="moveRule(index,1)">↓</button><button class="rule-edit" @click="editRule(index)">{{ t('filter.edit') }}</button><button :title="t('filter.removeRule')" :aria-label="t('filter.removeRule')" @click="removeRule(index)">×</button></div>
        </li>
      </ol>
    </div></details>
    <details v-if="sourceBlocks.length" class="settings-group source-rule-list"><summary>{{ t('filter.workspace.baseRules') }} · {{ sourceBlocks.length }}</summary><div class="settings-group-body">
      <ol class="filter-rules source-rules"><li v-for="block in loadedMatches.slice(0,loadedLimit)" :key="block.start" :class="{ 'rule-selected': editingSourceStart === block.start, 'rule-overlap': overlapsFor('base',sourceBlocks.indexOf(block)).length }"><span class="rule-number">{{ block.line }}</span><div class="rule-name" :title="blockTitle(block)"><span>{{ block.settings.show ? t('filter.show') : t('filter.hide') }} · {{ blockTitle(block) }}</span><small :title="block.conditions.join(' · ')">{{ block.conditions.join(' · ') }}</small></div><div class="rule-actions"><button class="rule-edit" @click="editSource(block)">{{ t('filter.edit') }}</button></div></li></ol>
      <button v-if="loadedMatches.length > loadedLimit" @click="loadedLimit += 20">{{ t('filter.moreBases') }} · {{ Math.min(loadedLimit,loadedMatches.length) }} / {{ loadedMatches.length }}</button>
    </div></details>
<p v-if="ruleSearch.trim()&&!shownSampleRules.length&&!shownOwnRules.length&&!loadedMatches.length" class="filter-list-empty">{{t('filter.workspace.noMatches')}}</p><p v-if="!hiddenTypes.length&&!rules.length&&!sourceBlocks.length" class="filter-list-empty">{{t('filter.workspace.noRules')}}</p>
      </div><section ref="composerElement" class="rule-composer settings-group"><header class="filter-rule-heading"><h3>{{t(hiddenDraft||editingIndex!==null||editingBlock?'filter.editRule':'filter.rule')}}</h3><span>{{t('filter.workspace.mode.'+ruleMode)}}</span></header>
      <div v-if="hiddenDraft" class="capture-hide-controls hidden-rule-editor"><strong>{{t('filter.hidden.edit')}} · {{hiddenDraft.group?t('filter.group.'+hiddenDraft.group):label(hiddenDraft.base)}}</strong>
      <label>{{t('filter.action')}}<select v-model="hiddenDraft.show"><option :value="false">{{t('filter.hide')}}</option><option :value="true">{{t('filter.show')}}</option></select></label>
      <div><span>{{t('filter.rarity')}}</span><FilterRarityPicker :model-value="selectedRarities(hiddenDraft)" :t="t" @update:model-value="setRarities(hiddenDraft!,$event)" /></div>
      <div class="capture-level-range"><label>{{t('filter.hidden.levelFrom')}}<input :value="hiddenDraft.minLevel??''" type="number" min="1" max="100" @input="hiddenBound('minLevel',$event)" /></label><label>{{t('filter.hidden.levelTo')}}<input :value="hiddenDraft.maxLevel??''" type="number" min="1" max="100" @input="hiddenBound('maxLevel',$event)" /></label></div>
      <FilterTierPicker class="hidden-edit-tier" :model-value="hiddenDraft.unidentifiedTier" :t="t" @update:model-value="hiddenDraft.unidentifiedTier=$event??undefined"/><FilterMinimapIcon class="hidden-edit-minimap" :model-value="hiddenDraft.minimapIcon" :t="t" @update:model-value="hiddenDraft.minimapIcon=$event??undefined"/><p v-if="hiddenEditError" class="warn" role="alert">{{t(hiddenEditError)}}</p><div class="hidden-rule-actions"><button type="button" class="save-hidden-rule" @click="saveHiddenEdit">{{t('filter.hidden.applyEdit')}}</button><button type="button" @click="cancelHiddenEdit">{{t('filter.hidden.cancelEdit')}}</button></div></div>
    <div v-show="ruleMode==='sample' && !hiddenDraft" class="capture-hide-panel"><h4 class="composer-step">{{t('filter.workspace.sampleSource')}}</h4><div class="settings-group-body">
      <p class="tool-description">{{t('filter.workspace.sampleHelp')}}</p>
      <button :disabled="debugBusy" @click="debugCapture">{{t(debugBusy?'tools.captureWait':'tools.capture')}}</button><button v-if="debugBusy" @click="cancelDebug">{{t('capture.cancel')}}</button><span v-if="debugBusy" role="status">{{debugSeconds?t('tools.captureCountdown').replace('{seconds}',String(debugSeconds)):t('tools.capturing')}}</span>

      <textarea v-model="debugText" rows="3" maxlength="24000" :placeholder="t('tools.paste')" />
      <label v-if="captureCandidates.length>1">{{t('filter.hidden.ambiguous')}}<select v-model="captureBaseChoice"><option value="">{{t('filter.hidden.chooseBase')}}</option><option v-for="base in captureCandidates" :key="base" :value="base">{{base}}</option></select></label>
      <div v-if="captureType || captureGroup" class="capture-hide-controls"><strong>{{captureScope==='group'&&captureGroup?t('filter.group.'+captureGroup):captureType?label(captureType.base):''}}</strong>
      <div class="capture-target"><span>{{t('filter.hidden.target')}}</span><div class="capture-scope-options" role="group" :aria-label="t('filter.hidden.target')"><button type="button" class="capture-scope" data-scope="group" :disabled="!captureGroup" :aria-pressed="captureScope==='group'" @click="captureScope='group'"><strong>{{t('filter.hidden.wholeGroup')}}</strong><span>{{captureGroup?t('filter.group.'+captureGroup):t('filter.hidden.unknownType')}}</span></button><button type="button" class="capture-scope" data-scope="base" :disabled="!captureType" :aria-pressed="captureScope==='base'" @click="captureScope='base'"><strong>{{t('filter.hidden.baseOnly')}}</strong><span>{{captureType?label(captureType.base):t('filter.hidden.chooseBase')}}</span></button></div></div>
      <h4 class="composer-step">{{t('filter.workspace.conditions')}}</h4><label>{{t('filter.action')}}<select class="capture-action" v-model="captureShow"><option :value="false">{{t('filter.hide')}}</option><option :value="true">{{t('filter.show')}}</option></select></label>
      <div class="capture-level-range"><label>{{t('filter.hidden.levelFrom')}}<input v-model="captureMin" type="number" min="1" max="100" /></label><label>{{t('filter.hidden.levelTo')}}<input v-model="captureMax" type="number" min="1" max="100" /></label></div><div><span>{{t('filter.rarity')}}</span><FilterRarityPicker class="capture-rarity" v-model="captureRarity" :t="t" /></div><FilterTierPicker class="capture-tier" v-model="captureTier" :t="t"/><h4 class="composer-step">{{t('filter.workspace.appearance')}}</h4><FilterMinimapIcon class="capture-minimap" v-model="captureIcon" :t="t"/><p class="filter-rule-summary">{{sampleSummary}}</p><button class="hide-captured-type" :disabled="saving || debugBusy || !output.trim() || (captureScope==='base'?!captureType:!captureGroup)" @click="hideCaptured">{{t('filter.hidden.addRule')}}</button></div>
      <p v-else-if="debugText" class="warn">{{t('filter.hidden.unknown')}}</p>
      <p v-if="captureAdded" class="capture-rule-added" role="status">{{t('filter.hidden.addedShort')}}</p>
      <p v-if="debugError && !debugBusy" class="warn" role="status">{{t(debugError)}}</p>
      <p v-if="debugText && !output.trim()" class="muted">{{t('filter.explain.noFilter')}}</p>
    </div></div>
    <section v-show="ruleMode==='manual'" class="filter-rule">
      <div class="filter-rule-body">
      <h4 class="composer-step">{{t('filter.workspace.target')}}</h4><div v-if="!editingBlock" class="filter-rule-row rule-setup">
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
      <template v-else-if="!editingBlock">
      <div class="filter-rule-row">
        <label>{{ t('filter.category') }}<select v-model="category" class="filter-category" @change="visibleCount = 40"><option value="">{{ t('filter.allCategories') }}</option><option v-for="group in categories" :key="group.id" :value="group.id">{{ t('filter.category.' + group.id) }} ({{ group.types.size }})</option></select></label>
        <label>{{ t('filter.findBase') }}<input v-model="baseSearch" type="search" :placeholder="rule.base ? label(rule.base) : t('filter.base')" maxlength="300" @input="visibleCount = 40" /></label>
      </div>
      <div v-if="baseSearch.trim() || !rule.base || category" class="base-choices" role="group" :aria-label="t('filter.base')"><button v-for="entry in choices" :key="entry.base" :title="entry.base" @click="selectBase(entry.base)">{{ entry.label }}</button><span v-if="!choices.length" class="muted">{{ t('filter.noBases') }}</span><button v-if="choices.length < matchingBases.length" class="load-more" @click="visibleCount += 40">{{ t('filter.moreBases') }} · {{ choices.length }} / {{ matchingBases.length }}</button></div>
      <div v-if="rule.base" class="selected-base"><strong>{{ label(rule.base) }}</strong><button :title="t('filter.clearBase')" @click="rule.base = ''">×</button></div>
      </template>
      <h4 class="composer-step">{{t('filter.workspace.conditions')}}</h4><div class="filter-rule-row">
        <label>{{ t('filter.action') }}<select class="rule-action" v-model="rule.show"><option :value="true">{{ t('filter.show') }}</option><option :value="false">{{ t('filter.hide') }}</option></select></label>
        <div v-if="!editingBlock"><span>{{ t('filter.rarity') }}</span><FilterRarityPicker class="rule-rarity" :model-value="selectedRarities(rule)" :t="t" @update:model-value="setRarities(rule,$event)" /></div>
        <label v-if="!editingBlock">{{ t('craft.ilvl') }}<input :value="rule.minLevel ?? ''" type="number" min="1" max="100" @input="rule.minLevel = ($event.target as HTMLInputElement).value ? Number(($event.target as HTMLInputElement).value) : null" /></label>
      </div>
      <FilterTierPicker v-if="!editingBlock" class="rule-tier" v-model="rule.unidentifiedTier" :t="t"/>
      <details class="settings-group composer-appearance"><summary>{{t('filter.workspace.appearance')}}</summary><div class="settings-group-body">
      <div class="filter-rule-row">
        <label v-for="field in (['text','border','background'] as const)" :key="field">{{ t('filter.' + field) }}<input v-model="rule[field]" type="color" /></label>
        <label>{{ t('filter.fontSize') }}<input v-model.number="rule.size" type="number" min="1" max="45" /></label>
      </div>
      <FilterMinimapIcon class="rule-minimap" v-model="rule.minimapIcon" :t="t"/>
      <div class="filter-sound-controls">
        <label>{{ t('filter.sound') }}<select :value="rule.soundFile || String(rule.sound)" @change="chooseSound"><option value="0">{{ t('filter.none') }}</option><option v-for="id in 16" :key="id" :value="String(id)">{{ t('filter.signal') }} {{ id }}</option><option v-for="sound in sounds" :key="sound.name" :value="sound.name">{{ sound.label }}</option><option v-if="rule.soundFile && !sounds.some(sound => sound.name === rule.soundFile)" :value="rule.soundFile">{{ rule.soundFile }}</option></select></label>
        <label>{{ t('filter.volume') }} · {{ rule.volume ?? 200 }}<input v-model.number="rule.volume" type="range" min="0" max="300" step="10" @input="player && (player.volume = (rule.volume ?? 200) / 300)" @change="previewSound" /></label>
        <button type="button" :disabled="!rule.sound && !rule.soundFile" :title="t('filter.listen')" :aria-label="t('filter.listen')" @click="previewSound">▶</button>
        <button type="button" :title="t('filter.soundHelp')" @click="soundInput?.click()">{{ t('filter.uploadSound') }}</button>
        <input ref="soundInput" class="file-input" type="file" accept=".mp3,.wav,.ogg" :aria-label="t('filter.uploadSound')" @change="importSound" />
      </div>
      <div v-if="rule.minimapIcon" class="filter-map-preview"><MinimapIconPreview :icon="rule.minimapIcon" :label="t('filter.minimap.preview')"/><span>{{t('filter.minimap.preview')}}</span></div>
      <div class="filter-preview" :style="{ color: rule.text, background: rule.background, borderColor: rule.border, fontSize: rule.size + 'px', opacity: rule.show ? 1 : .4 }">{{ rule.scope === 'groups' ? ruleName(rule) || t('filter.preview') : rule.base ? label(rule.base) : t('filter.preview') }}</div>
      </div></details><p class="filter-rule-summary" :class="{'group-summary':rule.scope==='groups'}">{{manualSummary}}</p>
      <button class="rule-apply" :disabled="!rendered || (editingIndex === null && !editingBlock && rules.length >= 100)" @click="add">{{ t(editingIndex !== null || editingBlock ? 'filter.applyChanges' : 'filter.add') }}</button>
      </div>
    </section>

      </section></div><div class="filter-step-actions"><button type="button" @click="editorTab='file'">← {{t('filter.workspace.tab.file')}}</button><button type="button" @click="editorTab='review'">{{t('filter.workspace.toReview')}} →</button></div>
    </div>
    <div v-show="editorTab==='review'" id="filter-panel-review" class="filter-step-panel" role="tabpanel" aria-labelledby="filter-tab-review">
      <p v-if="sampleUnapplied" class="tool-description">{{t('filter.workspace.pendingSample')}}</p><p v-if="ruleMode==='manual' && rendered && pendingManualState()" class="tool-description">{{t('filter.workspace.pendingManual')}}</p>
      <section class="settings-group filter-review-scene"><h3 class="filter-rule-heading">{{t('filter.workspace.preview')}}</h3><div class="settings-group-body"><p class="muted">{{t('filter.presetScene')}}</p><div class="preset-samples"><div v-for="sample in reviewSamples" :key="sample.en" :data-preview-base="sample.en" class="preset-sample"><span class="preset-item" :class="{'preset-hidden':!sample.visible}" :style="{color:sample.color,borderColor:sample.border,background:sample.background,fontSize:Math.round(sample.size*.65)+'px'}">{{language==='ru'?sample.ru:sample.en}}</span><MinimapIconPreview v-if="sample.visible&&sample.minimapIcon" :icon="sample.minimapIcon" :label="t('filter.minimap.title')"/><small v-if="!sample.visible">{{t('filter.presetHidden')}}</small><small v-if="sample.approximate" :title="t('filter.presetApproximate')">≈</small></div></div></div></section>
      <section class="settings-group filter-review-test"><h3 class="filter-rule-heading">{{t('filter.explain.title')}}</h3><div class="settings-group-body"><p class="tool-description">{{t('filter.workspace.testHelp')}}</p><button :disabled="debugBusy" @click="debugCapture">{{t(debugBusy?'tools.captureWait':'tools.capture')}}</button><button v-if="debugBusy" @click="cancelDebug">{{t('capture.cancel')}}</button><textarea v-model="debugText" rows="3" maxlength="24000" :placeholder="t('tools.paste')"/>
      <details v-if="debugResult" class="settings-group filter-match-details"><summary>{{t('filter.explain.title')}}</summary><div class="settings-group-body"><strong>{{t('filter.explain.'+debugResult.state)}}</strong><span v-if="debugResult.line"> · {{t('filter.explain.line')}} {{debugResult.line}}</span>
      <p class="muted filter-match-scope">{{t('filter.explain.scope')}}</p>
      <p v-if="debugResult.state==='hidden'" class="muted">{{t('filter.explain.gameVisibility')}}</p>
      <p v-if="debugResult.unknown.length" class="warn">{{t('filter.explain.unknownHelp')}} {{[...new Set(debugResult.unknown)].join(' · ')}}</p>
      <pre v-if="debugResult.raw" style="white-space:pre-wrap;max-height:160px;overflow:auto">{{debugResult.raw}}</pre>
      <button v-if="debugResult.raw" @click="debugEdit">{{t('filter.edit')}}</button></div></details>
      </div></section>
    <details class="settings-group filter-advanced"><summary>{{t('filter.workspace.advanced')}}</summary><div class="settings-group-body">
    <details class="settings-group"><summary>{{ t('filter.source') }}</summary><div class="settings-group-body"><textarea v-model="source" @input="untracked=true" rows="8" maxlength="2000000" :aria-label="t('filter.source')" /></div></details>
    <details v-if="output" class="settings-group"><summary>{{ t('filter.result') }}</summary><div class="settings-group-body"><pre>{{ reviewOutput }}</pre></div></details>
    </div></details>
    <div class="filter-save-row"><label class="filter-name-label" :aria-label="t('filter.filename')"><div class="filter-name-input"><span>ExileCompass{{filterSuffix.trim()?'-':''}}</span><input v-model="filterSuffix" maxlength="60" :placeholder="t('filter.filenameSuffix')" :aria-label="t('filter.filename')" /><span>.filter</span></div></label><button :disabled="(!output.trim() && !(ruleMode==='manual' && rendered)) || saving" @click="save">{{ t('filter.save') }}</button></div>
      <p class="tool-description">{{t('filter.workspace.reload')}}</p><div class="filter-step-actions"><button type="button" @click="editorTab='rules'">← {{t('filter.workspace.tab.rules')}}</button></div>
    </div>
    <p v-if="status" role="status" class="filter-status">{{ status }}</p>
  </div>
</template>
<style scoped>
.filter-compatibility p{margin:4px 0}.filter-rename{display:block;font-size:11px}.filter-overlap-list{list-style:none;padding:0;display:grid;gap:6px;max-height:280px;overflow:auto}.filter-overlap-list li{padding:6px 8px;border-left:2px solid var(--control-gold);background:var(--control-surface);display:grid;gap:4px}.filter-overlap-list small{color:var(--muted)}.rule-overlap{box-shadow:inset 3px 0 var(--control-gold);background:var(--control-surface)}.filter-overlap-list button{font:inherit;padding:2px 6px}.overlap-exception{opacity:.85}

.filter-editor{container-type:inline-size;container-name:filter-layout;min-width:0}
.filter-workspace-header{position:sticky;top:0;z-index:5;display:grid;gap:6px;padding:7px 0;background:var(--settings-sticky-surface,#12161d);border-bottom:1px solid var(--control-border)}
/* Sticky content sits below the scroll container's top padding. Cover that
   inset too, so previews and rule rows cannot peek above the navigation. */
.filter-workspace-header::before{content:"";position:absolute;bottom:100%;left:0;right:0;height:var(--settings-scroll-top-inset,20px);background:inherit;pointer-events:none}
.filter-editor-tabs{display:flex;gap:4px;flex-wrap:wrap}.filter-editor-tabs button{flex:1 1 0;min-width:0;display:flex;align-items:center;justify-content:center;gap:6px;min-height:30px;font:inherit;padding:5px 8px}.filter-editor-tabs button>span{display:grid;place-items:center;flex:0 0 17px;width:17px;height:17px;border:1px solid var(--control-border);border-radius:50%;font-size:10px;color:var(--muted)}.filter-editor-tabs button.active{border-color:var(--control-gold);background:var(--control-selected);color:var(--control-text)}.filter-editor-tabs button.active>span{color:var(--control-text);border-color:var(--control-gold)}
.filter-current-file{display:flex;flex-wrap:wrap;align-items:center;gap:5px 10px;font-size:11px;min-width:0}.filter-current-file>strong{flex:1 1 160px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;color:var(--control-text)}.filter-dirty{color:var(--control-gold)}
.filter-editor .filter-step-panel{display:grid;gap:9px;min-width:0}.filter-step-description{margin:0}.filter-step-actions{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;padding-top:7px;border-top:1px solid var(--control-border)}
.filter-rule-toolbar{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.filter-rule-toolbar .rule-list-search{flex:1 1 180px;width:auto;min-width:0}.filter-rules-layout,.filter-rule-lists{display:grid;gap:8px;min-width:0;align-content:start}.filter-rule-lists:empty{display:none}.filter-rule-lists>.settings-group>.settings-group-body{max-height:280px;overflow:auto}.filter-rule-lists .source-rules{max-height:none}
.filter-editor .rule-composer,.filter-editor .filter-review-scene,.filter-editor .filter-review-test{padding:0;display:block;border-radius:4px}.rule-composer{min-width:0;scroll-margin-top:85px}.rule-composer>header h3{margin:0;font:inherit;font-weight:600}.rule-composer>header>span{font-size:11px;color:var(--muted)}.rule-composer .filter-rule{border:0;border-radius:0}.rule-composer .hidden-rule-editor{border:0;margin:0;border-radius:0}.rule-composer .capture-hide-panel>.settings-group-body{display:grid;gap:6px}.composer-step{margin:4px 0;font-size:11px;font-weight:600;color:var(--control-gold)}.capture-hide-panel>.composer-step{padding:7px 8px;margin:0;border-bottom:1px solid var(--control-border)}.filter-rule-summary{margin:3px 0;padding:7px 9px;border-left:2px solid var(--control-gold);background:var(--control-selected);color:var(--control-text);font-size:11px;line-height:1.45}.composer-appearance>.settings-group-body{display:grid;gap:7px}.filter-list-empty{margin:0;padding:10px;color:var(--muted);border:1px dashed var(--control-border);border-radius:4px}.filter-review-test textarea{margin-top:7px}.filter-editor .filter-status{margin:0;padding:7px 9px;border-left:2px solid var(--control-gold);background:var(--control-surface)}
@container filter-layout (min-width:900px){.filter-rules-layout{grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr);align-items:start}.filter-rule-lists{position:sticky;top:90px}}
@container filter-layout (max-width:480px){.filter-editor-tabs button{flex:1 1 0;min-width:0;min-height:58px;flex-direction:column;gap:3px;padding:4px;font-size:11px}.filter-save-row{flex-wrap:wrap}.filter-save-row>.filter-name-label{flex-basis:100%}.filter-save-row>button{width:100%}.rule-composer{scroll-margin-top:145px}}

.filter-map-preview{display:flex;align-items:center;gap:8px;padding:8px;background:var(--panel);border:1px solid var(--control-border);border-radius:4px;color:var(--muted)}.sample-rule-icon{display:inline-flex;margin:0 5px;vertical-align:middle}


.capture-target{display:grid;gap:4px}.capture-scope-options{display:flex;flex-wrap:wrap;gap:6px}.capture-scope-options button{flex:1 1 180px;display:grid;gap:3px;text-align:left;padding:6px 8px;white-space:normal}.capture-scope-options button span{font-size:11px;color:var(--muted)}.capture-scope-options button[aria-pressed=true]{border-color:var(--control-gold);background:var(--control-selected)}

.filter-update-review{display:grid;gap:6px;border:1px solid var(--control-border);padding:8px}.filter-update-diff{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:6px}.filter-update-diff pre{white-space:pre-wrap;max-height:160px;overflow:auto;font-size:10px;user-select:text}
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
</style>
