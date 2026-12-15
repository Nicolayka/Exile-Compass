// @vitest-environment happy-dom
import {it,expect,vi,afterEach} from 'vitest';
import {mount,flushPromises} from '@vue/test-utils';
import StashSearchBuilder from '../../src/renderer/StashSearchBuilder.vue';
import ExpeditionHelper from '../../src/renderer/ExpeditionHelper.vue';
import RelicPacking from '../../src/renderer/RelicPacking.vue';
import PriceContext from '../../src/renderer/PriceContext.vue';
import LootFilterEditor from '../../src/renderer/LootFilterEditor.vue';
import {emptyCompanion,changeCompanion,type CompanionCommand} from '../../src/core/features/companion';
import {writeFilterEdits,readFilterEdits} from '../../src/core/features/filter-update';
import type {OverlayApi} from '../../src/shared/ipc';
const t=(key:string)=>key;
afterEach(()=>vi.restoreAllMocks());
function companion(){let state=emptyCompanion();const change=vi.fn(async(command:CompanionCommand)=>state=changeCompanion(state,command,'test'));window.marketRitual={companion:async()=>state,changeCompanion:change,onCompanionChanged:()=>()=>{}} as unknown as OverlayApi;return change;}
it('saves and restores query clauses, numeric limits and game language',async()=>{
 const change=companion();const w=mount(StashSearchBuilder,{props:{language:'en',t}});await flushPromises();
 await w.get('input[list]').setValue('+# to maximum Life');await w.findAll('input[type=number]')[0]!.setValue('80');
 await w.findAll('button').find(b=>b.text()==='stashSearch.add')!.trigger('click');
 expect((w.get('textarea[readonly]').element as HTMLTextAreaElement).value).toContain('maximum Life');
 await w.get('input[placeholder="stashSearch.name"]').setValue('Life');await w.findAll('button').find(b=>b.text()==='settings.save')!.trigger('click');await flushPromises();
 expect(change).toHaveBeenCalledWith({type:'search-presets',presets:[{name:'Life',language:'en',clauses:[{terms:['+# to maximum Life'],exclude:false,min:80}]}]});
 w.unmount();const restored=mount(StashSearchBuilder,{props:{language:'ru',t}});await flushPromises();await restored.findAll('button').find(b=>b.text()==='Life · EN')!.trigger('click');expect((restored.get('select').element as HTMLSelectElement).value).toBe('en');expect((restored.get('textarea[readonly]').element as HTMLTextAreaElement).value).toContain('maximum Life');restored.unmount();
});
it('returns to settings after a sample capture, but never reopens them after unmount',async()=>{
 companion();const reopen=vi.fn(async()=>{});let finish!:(value:{ok:true;text:string})=>void;
 window.marketRitual.openSettingsWindow=reopen;
 window.marketRitual.captureCraftItem=vi.fn(async()=>({ok:true as const,text:'Item Class: Rings\nRarity: Normal\nIron Ring'}));
 const w=mount(StashSearchBuilder,{props:{language:'en',t,restoreSettings:true}});await flushPromises();
 await w.findAll('button').find(b=>b.text()==='tools.capture')!.trigger('click');await flushPromises();expect(reopen).toHaveBeenCalledOnce();w.unmount();
 reopen.mockClear();window.marketRitual.captureCraftItem=()=>new Promise(resolve=>{finish=resolve;});window.marketRitual.cancelToolCapture=vi.fn(async()=>{});
 const pending=mount(StashSearchBuilder,{props:{language:'en',t,restoreSettings:true}});await flushPromises();await pending.findAll('button').find(b=>b.text()==='tools.capture')!.trigger('click');pending.unmount();finish({ok:true,text:'stale'});await flushPromises();expect(reopen).not.toHaveBeenCalled();
});
it('persists expedition ordering and warns for cumulative chosen damage immunities',async()=>{
 const change=companion();const w=mount(ExpeditionHelper,{props:{language:'en',t}});await flushPromises();
 await w.findAll('.damage-options input')[1]!.setValue(true);
 const input=w.get('input[maxlength="100"]'),raw=w.get('textarea[maxlength="24000"]');
 await input.setValue('First');await raw.setValue('Monsters are Immune to Fire Damage');
 await w.findAll('button').find(b=>b.text()==='stashSearch.add')!.trigger('click');
 await input.setValue('Second');await raw.setValue('extra rewards');await w.findAll('button').find(b=>b.text()==='stashSearch.add')!.trigger('click');
 expect(w.findAll('.expedition-stop')[1]!.text()).toContain('Immune to Fire');
 await w.findAll('.expedition-stop')[1]!.get('button[title="expedition.up"]').trigger('click');
 expect(w.findAll('.expedition-stop')[0]!.text()).not.toContain('Immune to Fire');
 await w.findAll('button').find(b=>b.text()==='settings.save')!.trigger('click');await flushPromises();expect(change.mock.calls[0]![0]).toMatchObject({type:'expedition',plan:{stops:[{name:'Second'},{name:'First'}]}});w.unmount();
});
it('saves real relic geometry along with the chosen set',async()=>{
 const w=mount(RelicPacking,{props:{t,relics:[{title:'A',mods:['10% increased maximum Honour'],width:1,height:1}],sets:[]}});
 const select=w.findAll('select')[0]!;const option=select.findAll('option')[1]!;await select.setValue(option.attributes('value'));
 await w.findAll('button').find(b=>b.text()==='relicPack.solve')!.trigger('click');expect(w.findAll('article').length).toBeGreaterThan(0);expect(w.text()).toContain('10% increased maximum Honour');
 await w.get('input[placeholder="relicSets.name"]').setValue('Run');await w.findAll('button').find(b=>b.text()==='relicSets.save')!.trigger('click');
 expect(w.emitted('update:sets')?.[0]?.[0]).toMatchObject([{name:'Run',layout:{width:4,height:5,cells:[{relic:0,width:1,height:1}]}}]);w.unmount();
});
it('separates currency samples and keeps listing input intact when trimming',async()=>{
 const listings=[...Array.from({length:8},(_,i)=>({currency:'exalted',amount:i+1})),{currency:'exalted',amount:100},{currency:'divine',amount:2}];
 const w=mount(PriceContext,{props:{t,language:'en',ranAt:100,listings}});await w.get('input[type=checkbox]').setValue(true);expect(w.text()).toContain('priceContext.excluded');expect(w.findAll('.histogram')).toHaveLength(2);expect(listings).toHaveLength(10);w.unmount();
});
it('requires conflict resolution, preserves priority edits after reload and can undo the base replacement',async()=>{
 const old='Show\n    BaseType == "Iron Ring"\n    SetFontSize 30',local=old.replace('30','40'),upstream=old.replace('30','35');
 const save=vi.fn(async(_text:string)=>({file:'ExileCompass.filter'}));window.marketRitual={saveLootFilter:save,filterPreset:async()=>({id:'2-SEMI-STRICT',version:'next',publishedAt:'2026-12-15',text:upstream})} as unknown as OverlayApi;
 const w=mount(LootFilterEditor,{props:{t,language:'en'}});const file=w.get('.filter-editor > input[type=file]');Object.defineProperty(file.element,'files',{configurable:true,value:[new File([writeFilterEdits(local,[{original:old,local}])],'ExileCompass.filter')]});await file.trigger('change');await flushPromises();
 await w.get('.preset-controls button').trigger('click');await flushPromises();await w.findAll('button').find(b=>b.text()==='filter.usePreset')!.trigger('click');
 const apply=()=>w.findAll('button').find(b=>b.text()==='filterUpdate.apply')!;expect(apply().attributes('disabled')).toBeDefined();expect(w.get('.filter-update-diff').text()).toContain('SetFontSize 35');
 await w.get('.filter-update-review select').setValue('local');await apply().trigger('click');await w.findAll('button').find(b=>b.text()==='filter.save')!.trigger('click');await flushPromises();const parsed=readFilterEdits(save.mock.calls[0]![0] as unknown as string);expect(parsed.source.indexOf(local)).toBeLessThan(parsed.source.indexOf(upstream));expect(parsed.verified).toBe(true);
 await w.findAll('button').find(b=>b.text()==='filter.undoPreset')!.trigger('click');expect((w.get('details.settings-group textarea[rows="8"]').element as HTMLTextAreaElement).value).toBe(local);w.unmount();
});
