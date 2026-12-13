// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils';
import App from '../../src/renderer/App.vue';
import ItemComparison from '../../src/renderer/ItemComparison.vue';
import type { OverlayApi, PriceCheckView } from '../../src/shared/ipc';
import {settingsModel, gameSnapshot, emptyTrade} from './settings-fixtures';
let view:VueWrapper|null=null;
afterEach(()=>{view?.unmount();view=null;});
describe('listing comparison lifecycle',()=>{
  it('opens fetched data locally, keeps the envelope last and closes stale comparisons after a new search',async()=>{
    let publish:((value:PriceCheckView)=>void)|undefined;
    const browsePrice=vi.fn();const refinePrice=vi.fn();const whisperPrice=vi.fn();const setPanelPosition=vi.fn().mockResolvedValue(undefined);
    const api=new Proxy({settings:async()=>settingsModel(),snapshot:async()=>gameSnapshot(),offers:async()=>emptyTrade(),onPriceResult:(callback:typeof publish)=>{publish=callback;},browsePrice,refinePrice,whisperPrice,setPanelPosition},{get:(target,key)=>Reflect.get(target,key)??(String(key).startsWith('on')?()=>{}:async()=>undefined)});
    window.marketRitual=api as unknown as OverlayApi;
    view=mount(App);await flushPromises();
    const own={title:['Own'],rarity:'rare',metrics:[{id:'property.dps',label:'DPS',values:[50]}]};
    const found={title:['Found'],rarity:'rare',metrics:[{id:'property.dps',label:'DPS',values:[70]}]};
    const price:PriceCheckView={state:'ok',ranAt:1,checkId:'check-1',searchVersion:1,sourceItem:{title:['Own'],itemClass:'Daggers',rarity:'rare',properties:[]},comparisonItem:own,modifiers:[],selectedStats:[],listings:[{id:'listing-1',price:'2 exalted',account:'Example',online:true,tab:null,column:null,row:null,canWhisper:true,comparison:found,tooltip:{lines:[],frameType:'Rare',width:1,height:1}}]};
    publish!(price);await flushPromises();
    const buttons=view.findAll('.listings li button');
    expect(buttons.at(-1)!.classes()).toContain('listing-whisper');
    await view.get('.listing-compare').trigger('click');await flushPromises();
    expect(view.get('.item-comparison').text()).toContain('+20');
    view.findComponent(ItemComparison).vm.$emit('move',{x:40,y:20});await flushPromises();
    expect(setPanelPosition).toHaveBeenCalledWith('comparison',40,20);
    expect(browsePrice).not.toHaveBeenCalled();expect(refinePrice).not.toHaveBeenCalled();expect(whisperPrice).not.toHaveBeenCalled();
    publish!({...price,searchVersion:2});await flushPromises();
    expect(view.find('.item-comparison').exists()).toBe(false);
    await view.get('.listing-compare').trigger('click');await flushPromises();
    expect(view.findComponent(ItemComparison).props('position')).toEqual({x:40,y:20});
    await view.get('.comparison-header .close').trigger('click');
    expect(view.find('.item-comparison').exists()).toBe(false);
  });
});
