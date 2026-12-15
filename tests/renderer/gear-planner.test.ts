// @vitest-environment happy-dom
import {it,expect,vi,afterEach} from 'vitest';
import {mount,flushPromises} from '@vue/test-utils';
import GearPlanner from '../../src/renderer/GearPlanner.vue';
import {emptyCompanion,changeCompanion,type CompanionCommand} from '../../src/core/features/companion';
import {gearBonusCatalog} from '../../src/core/features/gear-planner';
import type {OverlayApi} from '../../src/shared/ipc';
const t=(key:string)=>key;
afterEach(()=>vi.restoreAllMocks());
function apiState(){let state=emptyCompanion();let changed=()=>{};const update=vi.fn(async(c:CompanionCommand)=>{structuredClone(c);state=changeCompanion(state,c,'id');return JSON.parse(JSON.stringify(state));});window.marketRitual={companion:vi.fn(async()=>JSON.parse(JSON.stringify(state))),changeCompanion:update,onCompanionChanged:(handler:()=>void)=>{changed=handler;return()=>{};},captureCraftItem:vi.fn(),cancelToolCapture:vi.fn(),openModule:vi.fn(),runMarketSearch:vi.fn(async()=>({ok:true}))} as unknown as OverlayApi;return{update,get:()=>state,changed:()=>changed()};}
it('captures into the slot selected before the countdown and ignores a stale history refresh',async()=>{
 const api=apiState();const w=mount(GearPlanner,{props:{language:'en',t}});await flushPromises();await w.get('select').setValue('ring1');
 await w.findAll('.gear-goals input')[0]!.setValue('60');
 let finishCapture!:(r:{ok:true;text:string})=>void,finishRefresh!:(s:ReturnType<typeof emptyCompanion>)=>void;
 window.marketRitual.captureCraftItem=()=>new Promise(resolve=>{finishCapture=resolve;});
 await w.findAll('button').find(b=>b.text()==='tools.capture')!.trigger('click');expect(w.get('select').attributes('disabled')).toBeDefined();
 window.marketRitual.companion=()=>new Promise(resolve=>{finishRefresh=resolve;});api.changed();
 const text='Item Class: Rings\nRarity: Rare\nNew ring\nIron Ring\n--------\nItem Level: 80\n--------\n+20% to Fire Resistance';
 finishCapture({ok:true,text});await flushPromises();expect(api.update).toHaveBeenCalledWith({type:'gear',slot:'ring1',text});
 finishRefresh(emptyCompanion());await flushPromises();expect(w.get('article strong').text()).toContain('New ring');expect(w.text()).toContain('gear.captured');expect((w.findAll('.gear-goals input')[0]!.element as HTMLInputElement).value).toBe('60');
 w.unmount();
});
it('adds and removes a catalog bonus, saves the displayed list and restores it on reopen',async()=>{
 const api=apiState();const w=mount(GearPlanner,{props:{language:'en',t}});await flushPromises();
 const mana=gearBonusCatalog('en').find(e=>e.type==='explicit'&&/^\+?# to maximum Mana$/u.test(e.text))!;
 await w.get('input[type=search]').setValue('maximum Mana');await w.get('.gear-bonus-picker select').setValue(mana.id);await w.findAll('button').find(b=>b.text()==='stashSearch.add')!.trigger('click');
 expect(w.findAll('.gear-goals tbody tr')).toHaveLength(9);
 const last=w.findAll('.gear-goals tbody tr').at(-1)!;await last.get('input').setValue('100');
 await w.findAll('.gear-remove-bonus')[0]!.trigger('click');expect(w.findAll('.gear-goals tbody tr')).toHaveLength(8);
 await w.findAll('button').find(b=>b.text()==='settings.save')!.trigger('click');await flushPromises();expect(api.get().gearBonusIds).toContain(mana.id);expect(api.get().gearBonusIds).not.toContain('gear.fire');expect(api.get().targets).toContainEqual({id:mana.id,label:mana.text,value:100});
 w.unmount();const reopened=mount(GearPlanner,{props:{language:'ru',t}});await flushPromises();expect(reopened.findAll('.gear-goals tbody tr')).toHaveLength(8);expect(reopened.findAll('.gear-goals tbody tr').at(-1)!.text()).toContain('маны');reopened.unmount();
});
it('does not save a cancelled capture or discard the existing item on native failure',async()=>{
 const api=apiState();const w=mount(GearPlanner,{props:{language:'en',t}});await flushPromises();window.marketRitual.captureCraftItem=vi.fn(async()=>({ok:false as const,code:'keys-held' as const}));await w.findAll('button').find(b=>b.text()==='tools.capture')!.trigger('click');await flushPromises();expect(w.text()).toContain('price.capture.keys-held');expect(api.update).not.toHaveBeenCalled();w.unmount();
});
it('auto-selects bonuses on capture and paste while keeping manual additions across captures and reopen',async()=>{
 const api=apiState();const w=mount(GearPlanner,{props:{language:'en',t}});await flushPromises();
 const mana=gearBonusCatalog('en').find(e=>e.type==='explicit'&&/^\+?# to maximum Mana$/u.test(e.text))!;
 const item=(text:string)=>'Item Class: Helmets\nRarity: Rare\nExample\nIron Hat\n--------\nEnergy Shield: 40\n--------\nItem Level: 80\n--------\n{ Prefix Modifier "Example" (Tier: 1) }\n'+text;
 window.marketRitual.captureCraftItem=vi.fn(async()=>({ok:true as const,text:item('+20 to maximum Mana')}));
 await w.findAll('button').find(b=>b.text()==='tools.capture')!.trigger('click');await flushPromises();
 expect(w.findAll('.gear-goals tbody tr')).toHaveLength(2);await w.findAll('.gear-goals tbody tr').find(row=>row.text().includes('maximum Mana'))!.get('input').setValue('100');expect(w.get('.gear-goals').text()).toContain('maximum Mana');expect(w.get('.gear-goals').text()).not.toContain('gear.fire');
 await w.get('input[type=search]').setValue('Fire resistance');await w.get('.gear-bonus-picker select').setValue('gear.fire');await w.findAll('button').find(b=>b.text()==='stashSearch.add')!.trigger('click');
 const fire=w.findAll('.gear-goals tbody tr').find(row=>row.text().includes('gear.fire'))!;await fire.get('input').setValue('75');
 const paste=w.get('textarea');await paste.setValue(item('+10 to Strength'));await w.findAll('button').find(b=>b.text()==='gear.saveItem')!.trigger('click');await flushPromises();
 expect(w.findAll('.gear-goals tbody tr')).toHaveLength(3);expect(w.get('.gear-goals').text()).toContain('gear.str');expect(w.get('.gear-goals').text()).toContain('gear.fire');expect(w.get('.gear-goals').text()).not.toContain('maximum Mana');
 await w.findAll('button').find(b=>b.text()==='settings.save')!.trigger('click');await flushPromises();expect(api.get().gearManualBonusIds).toEqual(['gear.fire']);expect(api.get().targets).not.toContainEqual(expect.objectContaining({id:mana.id}));expect(api.get().gearBonusIds).toEqual(['property.es','gear.str','gear.fire']);
 await paste.trigger('paste',{clipboardData:{getData:()=>item('+15 to Strength')}});await flushPromises();expect(api.get().gear.helmet).toContain('+15 to Strength');expect(w.findAll('.gear-goals tbody tr')).toHaveLength(3);
 await w.findAll('button').find(b=>b.text()==='gear.search')!.trigger('click');await flushPromises();expect(window.marketRitual.runMarketSearch).toHaveBeenCalledWith(expect.objectContaining({filters:[{id:'pseudo.pseudo_total_fire_resistance',min:75}]}));
 w.unmount();const reopened=mount(GearPlanner,{props:{language:'en',t}});await flushPromises();expect(reopened.findAll('.gear-goals tbody tr')).toHaveLength(3);expect(reopened.get('.gear-goals').text()).not.toContain('maximum Mana');
 await reopened.get('input[type=search]').setValue('maximum Mana');await reopened.get('.gear-bonus-picker select').setValue(mana.id);await reopened.findAll('button').find(b=>b.text()==='stashSearch.add')!.trigger('click');expect(reopened.findAll('.gear-goals tbody tr')).toHaveLength(4);reopened.unmount();
});
