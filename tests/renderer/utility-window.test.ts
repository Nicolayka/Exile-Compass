// @vitest-environment happy-dom
import {it,expect,vi,afterEach} from 'vitest';
import {mount,flushPromises} from '@vue/test-utils';
import UtilityWindow from '../../src/renderer/UtilityWindow.vue';
import type {OverlayApi} from '../../src/shared/ipc';
afterEach(()=>vi.restoreAllMocks());
it('expands an undersized restored window and does not persist ordinary clicks',async()=>{
 const save=vi.fn();window.marketRitual={setPanelPosition:save,setMarketInputFocus:vi.fn()} as unknown as OverlayApi;
 vi.spyOn(HTMLElement.prototype,'offsetHeight','get').mockImplementation(function(this:HTMLElement){return this.classList.contains('utility-window')?220:180;});
 vi.spyOn(HTMLElement.prototype,'offsetWidth','get').mockReturnValue(420);
 vi.spyOn(HTMLElement.prototype,'clientHeight','get').mockReturnValue(180);
 vi.spyOn(HTMLElement.prototype,'scrollHeight','get').mockReturnValue(460);
 const w=mount(UtilityWindow,{props:{name:'ritual',title:'Ritual',t:k=>k,position:{x:60,y:90,size:{width:420,height:220}}},slots:{default:'<button>Action</button>'}});
 await flushPromises();expect((w.element as HTMLElement).style.height).toBe('500px');
 await w.get('.utility-body button').trigger('pointerdown');await w.get('.utility-body button').trigger('pointerup');expect(save).not.toHaveBeenCalled();
 await w.trigger('pointerdown');vi.spyOn(HTMLElement.prototype,'offsetHeight','get').mockReturnValue(550);await w.trigger('pointerup');expect(save).toHaveBeenCalledWith('ritual',60,90,{width:420,height:550});w.unmount();
});
