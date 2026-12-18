// @vitest-environment happy-dom
import {mount,flushPromises} from '@vue/test-utils';import {it,expect,vi,afterEach} from 'vitest';
import {CampaignMosaicBuilder} from '../../src/core/features/campaign-mosaic';
import CampaignSamples from '../../src/renderer/CampaignSamples.vue';import type {OverlayApi} from '../../src/shared/ipc';
const region={left:.1,top:.1,width:.8,height:.8,aspect:1.25};
const t=(key:string)=>key;
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
function setup(savedArea?:typeof region,extra:Partial<OverlayApi>={}){
 const capture=vi.fn().mockResolvedValue({image:'data:image/png;base64,test',sample:{file:'C:/profile/campaign-map-samples/sample.png',meta:{areaId:'g1_2'}}});
 const cancel=vi.fn();window.marketRitual={campaignSampleInfo:vi.fn().mockResolvedValue({folder:'C:/profile/campaign-map-samples',count:0,area:savedArea}),captureCampaignSample:capture,cancelToolCapture:cancel,...extra} as unknown as OverlayApi;
 vi.stubGlobal('Image',class{src='';naturalWidth=1000;naturalHeight=800;decode(){return Promise.resolve();}});
 return{panel:mount(CampaignSamples,{props:{language:'en',t}}),capture,cancel};
}
const button=(panel:ReturnType<typeof mount>,label:string)=>panel.findAll('button').find(b=>b.text()===label)!;
it('does not capture on opening and requires a location and a valid region to save',async()=>{
 const {panel,capture}=setup();await flushPromises();expect(capture).not.toHaveBeenCalled();expect(button(panel,'campaignSamples.capture').attributes('disabled')).toBeDefined();
 await panel.findAll('select')[0]!.setValue('1');await panel.findAll('select')[1]!.setValue('g1_2');await button(panel,'campaignSamples.calibrate').trigger('click');await flushPromises();
 expect(capture).toHaveBeenLastCalledWith({areaId:'g1_2',area:undefined,save:false,note:''});
 await button(panel,'campaignSamples.edit.corners').trigger('click');
 const svg=panel.get('svg.sample-preview');vi.spyOn(svg.element,'getBoundingClientRect').mockReturnValue({left:0,top:0,width:1000,height:800} as DOMRect);
 await svg.trigger('click',{clientX:100,clientY:80});await svg.trigger('click',{clientX:900,clientY:720});
 expect(button(panel,'campaignSamples.capture').attributes('disabled')).toBeDefined();await button(panel,'campaignSamples.edit.apply').trigger('click');
 expect(button(panel,'campaignSamples.capture').attributes('disabled')).toBeUndefined();
 await button(panel,'campaignSamples.capture').trigger('click');await flushPromises();expect(capture).toHaveBeenLastCalledWith({areaId:'g1_2',area:region,save:true,note:''});
 expect(panel.text()).toContain('campaignSamples.saved');expect(panel.text()).toContain('sample.png');panel.unmount();
});
it('keeps a failed capture as an error without claiming the sample was saved',async()=>{
 const {panel,capture}=setup(region);await flushPromises();await panel.findAll('select')[0]!.setValue('1');await panel.findAll('select')[1]!.setValue('g1_2');capture.mockResolvedValueOnce(null);
 await button(panel,'campaignSamples.capture').trigger('click');await flushPromises();expect(panel.text()).toContain('campaignSamples.captureError');expect(panel.text()).not.toContain('campaignSamples.saved');panel.unmount();
});
it('cancels a pending capture when the component is closed',async()=>{
 const {panel,capture,cancel}=setup(region);await flushPromises();await panel.findAll('select')[0]!.setValue('1');await panel.findAll('select')[1]!.setValue('g1_2');let complete!:(v:null)=>void;capture.mockImplementationOnce(()=>new Promise(resolve=>{complete=resolve;}));
 await button(panel,'campaignSamples.capture').trigger('click');panel.unmount();expect(cancel).toHaveBeenCalledOnce();complete(null);await flushPromises();
});

it('shows a specific native capture failure instead of the generic message',async()=>{
 const {panel,capture}=setup(region);await flushPromises();await panel.findAll('select')[0]!.setValue('1');await panel.findAll('select')[1]!.setValue('g1_2');capture.mockResolvedValueOnce({error:'focus'});
 await button(panel,'campaignSamples.capture').trigger('click');await flushPromises();expect(panel.text()).toContain('campaignSamples.error.focus');expect(panel.text()).not.toContain('campaignSamples.captureError');panel.unmount();
});

it('starts only after an explicit click, pauses on a hidden minimap and stops scheduling',async()=>{
 vi.useFakeTimers();const {panel}=setup(region);const start=vi.fn().mockResolvedValue(true),stop=vi.fn().mockResolvedValue(undefined),collect=vi.fn().mockResolvedValue({error:'minimap-hidden'});window.marketRitual.startCampaignCollection=start;window.marketRitual.stopCampaignCollection=stop;window.marketRitual.collectCampaignFrame=collect;
 try{await flushPromises();await panel.findAll('select')[0]!.setValue('1');await panel.findAll('select')[1]!.setValue('g1_2');expect(collect).not.toHaveBeenCalled();await button(panel,'campaignSamples.collect.start').trigger('click');await flushPromises();expect(start).toHaveBeenCalledOnce();await vi.advanceTimersByTimeAsync(1000);expect(collect).toHaveBeenCalledOnce();expect(panel.text()).toContain('campaignSamples.collect.paused');await button(panel,'campaignSamples.collect.stop').trigger('click');await vi.advanceTimersByTimeAsync(20000);expect(collect).toHaveBeenCalledOnce();expect(stop).toHaveBeenCalled();}finally{panel.unmount();vi.useRealTimers();}
});

it('cancels area edits without changing the saved crop',async()=>{
 const {panel,capture}=setup(region);await flushPromises();await panel.findAll('select')[0]!.setValue('1');await panel.findAll('select')[1]!.setValue('g1_2');await button(panel,'campaignSamples.calibrate').trigger('click');await flushPromises();
 await panel.get('.region-fields input').setValue(200);await button(panel,'campaignSamples.edit.cancel').trigger('click');await button(panel,'campaignSamples.capture').trigger('click');await flushPromises();expect(capture).toHaveBeenLastCalledWith({areaId:'g1_2',area:region,save:true,note:''});panel.unmount();
});
it('applies numeric edits to the next capture',async()=>{
 const {panel,capture}=setup(region);await flushPromises();await panel.findAll('select')[0]!.setValue('1');await panel.findAll('select')[1]!.setValue('g1_2');await button(panel,'campaignSamples.calibrate').trigger('click');await flushPromises();await panel.get('.region-fields input').setValue(150);await button(panel,'campaignSamples.edit.apply').trigger('click');await button(panel,'campaignSamples.capture').trigger('click');await flushPromises();expect(capture.mock.lastCall?.[0].area.left).toBe(.15);panel.unmount();
});

it('moves and resizes the draft with pointer gestures before applying',async()=>{
 const {panel,capture}=setup(region);await flushPromises();await panel.findAll('select')[0]!.setValue('1');await panel.findAll('select')[1]!.setValue('g1_2');await button(panel,'campaignSamples.calibrate').trigger('click');await flushPromises();const svg=panel.get('svg.sample-preview');vi.spyOn(svg.element,'getBoundingClientRect').mockReturnValue({left:0,top:0,width:1000,height:800} as DOMRect);
 await panel.get('.area-move').trigger('pointerdown',{clientX:100,clientY:100});window.dispatchEvent(new PointerEvent('pointermove',{clientX:120,clientY:110}));window.dispatchEvent(new PointerEvent('pointerup'));await flushPromises();await panel.get('.area-resize').trigger('pointerdown',{clientX:900,clientY:720});window.dispatchEvent(new PointerEvent('pointermove',{clientX:850,clientY:680}));window.dispatchEvent(new PointerEvent('pointerup'));await flushPromises();await button(panel,'campaignSamples.edit.apply').trigger('click');await button(panel,'campaignSamples.capture').trigger('click');await flushPromises();expect(capture.mock.lastCall?.[0].area).toEqual({left:.12,top:.1125,width:.75,height:.75,aspect:1.25});panel.unmount();
});

for(const mode of ['limit','processing-error','write-error'] as const)it(`keeps collecting saved originals after mosaic ${mode}`,async()=>{
 vi.useFakeTimers();const {panel}=setup(region);const start=vi.fn().mockResolvedValue(true),stop=vi.fn().mockResolvedValue(undefined),collect=vi.fn().mockResolvedValue({image:'data:image/png;base64,test',sample:{file:'sample.png',meta:{id:'sample-id',areaId:'g1_2',instanceKey:'instance'}}});window.marketRitual.startCampaignCollection=start;window.marketRitual.stopCampaignCollection=stop;window.marketRitual.collectCampaignFrame=collect;window.marketRitual.saveCampaignMosaic=mode==='write-error'?vi.fn().mockRejectedValue(new Error('Disk error')):vi.fn().mockResolvedValue('mosaic.json');
 vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({drawImage:vi.fn(),getImageData:()=>({width:1000,height:800,data:new Uint8ClampedArray(4)})} as unknown as CanvasRenderingContext2D);
 const add=vi.spyOn(CampaignMosaicBuilder.prototype,'add');if(mode==='processing-error')add.mockImplementation(()=>{throw Error('Processing failed');});else add.mockReturnValue({areaId:'g1_2',instanceKey:'instance',frames:14,status:'limit',selected:1,fragments:[]});
 try{await flushPromises();await panel.findAll('select')[0]!.setValue('1');await panel.findAll('select')[1]!.setValue('g1_2');await button(panel,'campaignSamples.collect.start').trigger('click');await flushPromises();await vi.advanceTimersByTimeAsync(1000);expect(collect).toHaveBeenCalledOnce();expect(stop).not.toHaveBeenCalled();expect(panel.text()).toContain('campaignSamples.collect.running');await vi.advanceTimersByTimeAsync(5000);expect(collect).toHaveBeenCalledTimes(2);expect(stop).not.toHaveBeenCalled();await button(panel,'campaignSamples.collect.stop').trigger('click');await vi.advanceTimersByTimeAsync(10000);expect(collect).toHaveBeenCalledTimes(2);}finally{panel.unmount();vi.useRealTimers();}
});

it('requires chapter selection and clears the location when the chapter changes',async()=>{
 const {panel}=setup(region);await flushPromises();expect(panel.findAll('select')[1]!.attributes('disabled')).toBeDefined();await panel.findAll('select')[0]!.setValue('1');expect(panel.findAll('select')[1]!.findAll('option').some(o=>o.attributes('value')==='g1_2')).toBe(true);expect(panel.findAll('select')[1]!.findAll('option').some(o=>o.attributes('value')==='g2_1')).toBe(false);await panel.findAll('select')[1]!.setValue('g1_2');await panel.findAll('select')[0]!.setValue('2');expect((panel.findAll('select')[1]!.element as HTMLSelectElement).value).toBe('');expect(button(panel,'campaignSamples.capture').attributes('disabled')).toBeDefined();expect(panel.findAll('select')[1]!.findAll('option').some(o=>o.attributes('value')==='g2_1')).toBe(true);panel.unmount();
});

it('allows capture with the automatic area without calibration',async()=>{
 const {panel,capture}=setup();await flushPromises();await panel.findAll('select')[0]!.setValue('1');await panel.findAll('select')[1]!.setValue('g1_2');expect(button(panel,'campaignSamples.capture').attributes('disabled')).toBeUndefined();await button(panel,'campaignSamples.capture').trigger('click');await flushPromises();expect(capture.mock.lastCall?.[0]).toMatchObject({save:true,area:{automatic:true}});panel.unmount();
});

it('restores the latest saved scheme on opening without capturing or counting the frame twice',async()=>{
 const state={areaId:'g1_2',instanceKey:'seed',frames:4,fragments:[],sourceSampleId:'sample-id'};const restore=vi.fn().mockResolvedValue(state),read=vi.fn().mockResolvedValue({image:'data:image/png;base64,test',sample:{file:'saved.png',meta:{id:'sample-id',areaId:'g1_2',instanceKey:'seed',captureArea:region,image:{width:1000,height:800}}}});const save=vi.fn().mockResolvedValue('mosaic.json');const {panel,capture}=setup(region,{campaignSampleInfo:vi.fn().mockResolvedValue({folder:'saved',count:4,latest:'sample-id',area:region}),restoreCampaignMosaic:restore,readCampaignSample:read,saveCampaignMosaic:save});
 vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({drawImage:vi.fn(),getImageData:()=>({width:1000,height:800,data:new Uint8ClampedArray(4)})} as unknown as CanvasRenderingContext2D);const add=vi.spyOn(CampaignMosaicBuilder.prototype,'add');await flushPromises();expect(read).toHaveBeenCalledWith('sample-id');expect(restore).toHaveBeenCalledWith('sample-id',expect.any(Object));expect(capture).not.toHaveBeenCalled();expect(add).not.toHaveBeenCalled();expect(save.mock.lastCall?.[1].frames).toBe(4);panel.unmount();
});
