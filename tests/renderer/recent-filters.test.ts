// @vitest-environment happy-dom
import {it,expect,vi,afterEach} from 'vitest';import {mount,flushPromises,type VueWrapper} from '@vue/test-utils';
import LootFilterEditor from '../../src/renderer/LootFilterEditor.vue';import type {OverlayApi} from '../../src/shared/ipc';
const entries=[{id:'a'.repeat(64),name:'ExileCompass-Mine.filter',directory:'C:\\Filters',modifiedAt:1797321600000}];let w:VueWrapper|undefined;
afterEach(()=>{w?.unmount();w=undefined;vi.restoreAllMocks();vi.unstubAllGlobals();});
function setup(){const list=vi.fn().mockResolvedValue(entries),open=vi.fn().mockResolvedValue({name:entries[0]!.name,text:'Show\n    BaseType == "Iron Ring"\n    MinimapIcon 0 Red Star'});window.marketRitual={recentLootFilters:list,openRecentLootFilter:open} as unknown as OverlayApi;return{list,open};}
it('offers a saved filter with its modification date and restores editable properties in one click',async()=>{
 const api=setup();w=mount(LootFilterEditor,{props:{language:'en',t:k=>k}});await flushPromises();expect(w.get('.recent-filter-picker option').text()).toContain('ExileCompass-Mine.filter');expect(w.get('.recent-filter-picker option').text()).toMatch(/2026/u);await w.get('.open-recent-filter').trigger('click');await flushPromises();expect(api.open).toHaveBeenCalledWith(entries[0]!.id);expect((w.get('.rule-minimap .minimap-color').element as HTMLSelectElement).value).toBe('Red');expect((w.get('.filter-name-input input').element as HTMLInputElement).value).toBe('Mine');
});
it('asks before losing edits and keeps current data when a file is missing',async()=>{
 const api=setup();const confirm=vi.fn().mockReturnValue(false);vi.stubGlobal('confirm',confirm);w=mount(LootFilterEditor,{props:{language:'en',t:k=>k}});await flushPromises();await w.get('.rule-template').setValue('hide-white-keep-jewellery');await w.get('.open-recent-filter').trigger('click');await flushPromises();expect(confirm).toHaveBeenCalled();expect(api.open).not.toHaveBeenCalled();
 confirm.mockReturnValue(true);api.open.mockRejectedValue(new Error('missing'));await w.get('.open-recent-filter').trigger('click');await flushPromises();expect(w.get('.filter-status').text()).toBe('filter.recent.unavailable');expect((w.get('.rule-template').element as HTMLSelectElement).value).toBe('hide-white-keep-jewellery');
});
it('does not apply an older file response over edits made while opening',async()=>{
 const api=setup();let finish!:(value:{name:string;text:string})=>void;api.open.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));w=mount(LootFilterEditor,{props:{language:'en',t:k=>k}});await flushPromises();await w.get('.open-recent-filter').trigger('click');await w.get('.rule-template').setValue('hide-white-keep-jewellery');finish({name:'ExileCompass.filter',text:'Show'});await flushPromises();expect(w.get('.filter-status').text()).toBe('filter.recent.changed');expect((w.get('.rule-template').element as HTMLSelectElement).value).toBe('hide-white-keep-jewellery');
});
