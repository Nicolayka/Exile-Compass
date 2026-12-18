// @vitest-environment happy-dom
import { mount } from '@vue/test-utils';
import { expect, it, vi } from 'vitest';
import CampaignMap from '../../src/renderer/CampaignMap.vue';
import type { OverlayApi } from '../../src/shared/ipc';
import { campaignSketches, sketchTransform } from '../../src/core/features/campaign-layouts';
const t=(key:string)=>key;
function render(area?:string) {
 window.marketRitual={setInteractive:vi.fn(),setPanelPosition:vi.fn()} as unknown as OverlayApi;
 return mount(CampaignMap,{props:{area,language:'ru',viewport:{x:0,y:0,width:1280,height:720},t}});
}
it('does not draw invented contours or offer fictitious variants for Clearfell',()=>{
 expect(campaignSketches).toEqual([]);
 const panel=render('g1_2');
 expect(panel.find('svg').exists()).toBe(false);
 expect(panel.findAll('.variant-buttons button')).toHaveLength(0);
 expect(panel.text()).toContain('campaignMap.empty');
 panel.unmount();
});
it('does not select Clearfell when the area is unknown or cleared',async()=>{
 const panel=render();expect(panel.text()).not.toContain('Вырубка');
 await panel.setProps({area:'g1_2'});expect(panel.text()).toContain('Вырубка');
 await panel.setProps({area:undefined});expect(panel.text()).not.toContain('Вырубка');
 expect(panel.find('svg').exists()).toBe(false);panel.unmount();
});
it('releases interaction on close',async()=>{
 const panel=render('g1_2');
 await panel.get('button[aria-label="areaGuide.close"]').trigger('click');
 expect(panel.emitted('close')).toHaveLength(1);
 expect(window.marketRitual.setInteractive).toHaveBeenLastCalledWith(false);
 panel.unmount();
});
it('keeps normalized transform controls ready for observed layouts',()=>{
 expect(sketchTransform(450,true,0.5)).toContain('rotate(90) scale(-0.5 0.5)');
});

it('restores controls after entering the quiet pinned mode',async()=>{
 const panel=render('g1_2');await panel.getComponent({name:'PanelPin'}).vm.$emit('toggle');await panel.vm.$nextTick();expect(panel.classes()).toContain('pinned');
 (panel.vm as unknown as {showControls:()=>void}).showControls();await panel.vm.$nextTick();expect(panel.classes()).not.toContain('pinned');panel.unmount();
});

it('offers real saved maps and applies rotation and scale to the captured drawing',async()=>{const panel=render();const mosaic={areaId:'g1_2',instanceKey:'seed',frames:1,status:'first' as const,selected:1,fragments:[{id:1,frames:1,path:'M1 1h1 ',viewBox:'0 0 20 20',points:1}]};await panel.setProps({mosaic,choices:[{id:'sample:one',areaId:'g1_2',kind:'sample'}],selectedChoice:'sample:one'});(panel.vm as unknown as {showControls:()=>void}).showControls();await panel.vm.$nextTick();expect(panel.text()).toContain('Вырубка');await panel.get('select').setValue('sample:one');expect(panel.emitted('choose')?.[0]).toEqual(['sample:one']);await panel.get('button[title="campaignMap.rotate"]').trigger('click');expect(panel.get('.live-mosaic').attributes('style')).toContain('rotate(90deg)');await panel.findAll('input[type=range]')[0]!.setValue(1.25);expect(panel.get('.live-mosaic').attributes('style')).toContain('scale(1.25,1.25)');panel.unmount();});
