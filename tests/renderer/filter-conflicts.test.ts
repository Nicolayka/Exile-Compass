// @vitest-environment happy-dom
import {it,expect,vi} from 'vitest';
import {mount,flushPromises} from '@vue/test-utils';
import LootFilterEditor from '../../src/renderer/LootFilterEditor.vue';
import {serializeHiddenTypes} from '../../src/core/features/loot-filter-hidden-types';
import {serializeLootFilter} from '../../src/core/features/loot-filter-document';
import {defaultLootRule} from '../../src/core/features/loot-filter';
import type {OverlayApi} from '../../src/shared/ipc';
it('announces renamed bases, highlights both opposite rules and opens either editor without reordering',async()=>{
 const save=vi.fn().mockResolvedValue({file:'ExileCompass.filter'});window.marketRitual={saveLootFilter:save} as unknown as OverlayApi;
 const source=serializeHiddenTypes([{base:'',group:'oneHandSwords',rarity:'',show:false}],serializeLootFilter([{...defaultLootRule(),scope:'groups',base:'',groups:['oneHandSwords'],show:true}],'Show\nBaseType == "Crimson Copper"'));
 const w=mount(LootFilterEditor,{props:{language:'en',t:k=>k}});
 try{
 const input=w.get('.filter-editor > input[type=file]');Object.defineProperty(input.element,'files',{value:[new File([source],'old.filter')]});await input.trigger('change');await flushPromises();
 expect(w.get('.filter-compatibility').text()).toContain('Crimson Copper → Sanguar Resin');
 expect(w.get('.hidden-type-row').classes()).toContain('rule-overlap');expect(w.get('.own-rule-list li').classes()).toContain('rule-overlap');
 expect(w.get('.filter-overlap-list').text()).toContain('filter.overlap.shadowed');
 const buttons=w.get('.filter-overlap-list li').findAll('button');await buttons[0]!.trigger('click');expect(w.find('.hidden-rule-editor').exists()).toBe(true);
 await buttons[1]!.trigger('click');expect(w.find('.hidden-rule-editor').exists()).toBe(false);expect(w.get('.own-rule-list li').classes()).toContain('rule-selected');
 await w.get('#filter-tab-review').trigger('click');await w.get('.filter-save-row button').trigger('click');await flushPromises();
 const exported=save.mock.calls[0]![0] as string;expect(exported).toContain('Sanguar Resin');expect(exported.indexOf('Hide')).toBeLessThan(exported.indexOf('Show'));expect(exported).not.toContain('"Crimson Copper"');
 }finally{w.unmount();}
});
