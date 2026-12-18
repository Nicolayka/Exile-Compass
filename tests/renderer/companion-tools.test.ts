// @vitest-environment happy-dom
import {it,expect,vi,afterEach} from 'vitest';
import {mount,flushPromises} from '@vue/test-utils';
import InventoryComparison from '../../src/renderer/InventoryComparison.vue';
import InstillingCalculator from '../../src/renderer/InstillingCalculator.vue';
import type {OverlayApi} from '../../src/shared/ipc';
const item=(type='Helmets',value=10)=>`Item Class: ${type}\nRarity: Rare\nTest Item\nIron Hat\n--------\nEnergy Shield: ${value}\n--------\nItem Level: 20`;
const t=(key:string,vars?:Record<string,string|number>)=>key+(vars?.count??'');
afterEach(()=>{vi.useRealTimers();vi.restoreAllMocks();});
it('compares up to five captured items, rejects a different class and allows removing the baseline',async()=>{
 let text=item();const capture=vi.fn(async()=>({ok:true,text}));window.marketRitual={captureCraftItem:capture,setMarketInputFocus:vi.fn(),setPanelPosition:vi.fn()} as unknown as OverlayApi;
 const w=mount(InventoryComparison,{props:{language:'en',t}});
 const add=()=>w.findAll('button').find(b=>b.text().startsWith('inventory.add'))!;
 await add().trigger('click');await flushPromises();
 expect(w.findAll('.comparison-column-header')).toHaveLength(1);
 text=item('Boots');await add().trigger('click');await flushPromises();expect(w.text()).toContain('inventory.typeMismatch');expect(w.findAll('.comparison-column-header')).toHaveLength(1);
 text=item('Helmets',20);for(let i=0;i<4;i++){await add().trigger('click');await flushPromises();}
 expect(w.findAll('.comparison-column-header')).toHaveLength(5);expect(add().attributes('disabled')).toBeDefined();
 expect(w.findAll('.comparison-write')).toHaveLength(0);
 expect(w.findAll('.comparison-delta').some(e=>e.text()==='+10')).toBe(true);
 await w.findAll('.comparison-remove')[0]!.trigger('click');expect(w.findAll('.comparison-column-header')).toHaveLength(4);expect(add().attributes('disabled')).toBeUndefined();w.unmount();
});
it('shows a countdown and cancels a pending capture when closed',async()=>{
 vi.useFakeTimers();let resolve!:(r:{ok:true;text:string})=>void;const cancel=vi.fn();window.marketRitual={captureCraftItem:()=>new Promise(r=>resolve=r),cancelToolCapture:cancel,setMarketInputFocus:vi.fn(),setPanelPosition:vi.fn()} as unknown as OverlayApi;
 const w=mount(InventoryComparison,{props:{language:'en',t}});await w.findAll('button').find(b=>b.text()==='inventory.add')!.trigger('click');
 expect(w.find('[role=status]').exists()).toBe(true);await vi.advanceTimersByTimeAsync(1000);w.unmount();expect(cancel).toHaveBeenCalledOnce();resolve({ok:true,text:item()});await flushPromises();
});
it('filters instilling by localized name/effect and updates owned ingredients',async()=>{
 const w=mount(InstillingCalculator,{props:{language:'ru',t}});await w.get('input[type=search]').setValue('Replenishing Horde');expect(w.findAll('.instilling-results button')).toHaveLength(1);await w.get('.instilling-results button').trigger('click');expect(w.get('.recipe ol').findAll('li')).toHaveLength(3);await w.findAll('.emotion-stock input')[0]!.setValue('2');expect(w.emitted('update:modelValue')?.length).toBe(1);w.unmount();
});
import RitualHelper from '../../src/renderer/RitualHelper.vue';
import LootFilterEditor from '../../src/renderer/LootFilterEditor.vue';
it('shows a captured Ritual reward, stack price, tribute budget and a local purchase choice',async()=>{
 window.marketRitual={captureRitual:vi.fn().mockResolvedValue({ok:true,text:'Item Class: Stackable Currency\nRarity: Currency\nDivine Orb\n--------\nStack Size: 2/10',tribute:1200}),priceRitual:vi.fn().mockResolvedValue({ok:true,prices:[{currency:'chaos',amount:3,count:10}],checkedAt:1,league:'Standard'})} as unknown as OverlayApi;
 const w=mount(RitualHelper,{props:{language:'en',t}});await w.findAll('button').find(b=>b.text()==='ritual.capture')!.trigger('click');await flushPromises();
 expect(w.findAll('article')).toHaveLength(1);expect(w.text()).toContain('Divine Orb');expect(w.text()).toContain('ritual.total 6');
 await w.get('.ritual-tool > label input').setValue('1000');expect(w.text()).toContain('ritual.notEnough');
 await w.findAll('.reward-choices button')[0]!.trigger('click');expect(w.text()).toContain('ritual.planned: 1200');w.unmount();
});
it('returns to settings after filter capture and opens the matched source rule for editing',async()=>{
 const open=vi.fn().mockResolvedValue(undefined);window.marketRitual={captureCraftItem:vi.fn().mockResolvedValue({ok:true,text:'Item Class: Rings\nRarity: Normal\nIron Ring\n--------\nItem Level: 12'}),openSettingsWindow:open} as unknown as OverlayApi;
 const w=mount(LootFilterEditor,{props:{language:'en',t}});
 const source=w.findAll('details').find(d=>d.find('summary').text()==='filter.source')!;await source.get('textarea').setValue('Hide\nClass == "Rings"\nRarity Normal');
 await w.get('#filter-tab-review').trigger('click');const debug=w.get('.filter-review-test');await debug.get('button').trigger('click');await flushPromises();expect(open).toHaveBeenCalledOnce();expect(debug.text()).toContain('filter.explain.hidden');
 await debug.findAll('button').find(b=>b.text()==='filter.edit')!.trigger('click');expect(w.find('.source-rule-context').exists()).toBe(true);w.unmount();
});
