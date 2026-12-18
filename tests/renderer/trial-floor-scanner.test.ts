import {trialFloorFixture} from '../fixtures/trial-floor';
import {h,ref} from 'vue';
// @vitest-environment happy-dom
import {mount,flushPromises} from '@vue/test-utils';import {afterEach,expect,it,vi} from 'vitest';import TrialFloorScanner from '../../src/renderer/TrialFloorScanner.vue';import type {OverlayApi} from '../../src/shared/ipc';
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
it('shows pending state, exposes cancellation and reports cancellation without a capture error',async()=>{
 let finish!:(value:string|null)=>void;const cancel=vi.fn(()=>{finish('');return Promise.resolve();});
 window.marketRitual={captureTrialScreen:vi.fn(()=>new Promise<string|null>(resolve=>{finish=resolve;})),cancelToolCapture:cancel} as unknown as OverlayApi;
 const w=mount(TrialFloorScanner,{props:{hasPlan:false,t:k=>k}});await w.get('.scan-actions button').trigger('click');expect(w.get('.scan-actions button').attributes('disabled')).toBeDefined();
 await w.findAll('.scan-actions button')[1]!.trigger('click');await flushPromises();expect(cancel).toHaveBeenCalledOnce();expect(w.text()).toContain('endgame.scan.progress.cancelled');expect(w.text()).not.toContain('endgame.scan.captureError');expect(w.get('.scan-actions button').attributes('disabled')).toBeUndefined();w.unmount();
});

it('snaps edited connections, moves endpoints, deletes, undoes and transfers the edited graph',async()=>{
 const frame=trialFloorFixture();
 vi.stubGlobal('Image',class{naturalWidth=frame.width;naturalHeight=frame.height;src='';decode(){return Promise.resolve();}});
 vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({drawImage:vi.fn(),getImageData:()=>frame} as unknown as CanvasRenderingContext2D);
 window.marketRitual={captureTrialScreen:vi.fn().mockResolvedValue('data:image/png;base64,test')} as unknown as OverlayApi;
 const w=mount(TrialFloorScanner,{props:{hasPlan:false,t:k=>k,captureArea:{left:.1,top:.1,width:.8,height:.8,aspect:2}}});
 await w.get('.scan-actions button').trigger('click');await flushPromises();
 const svg=w.get('.scan-preview');vi.spyOn(svg.element,'getBoundingClientRect').mockReturnValue(new DOMRect(10,20,frame.width*2,frame.height*2));
 const point=(id:number)=>{const transform=w.get('[data-room="'+id+'"]').attributes('transform')!;const [x,y]=transform.match(/[\d.]+/g)!.map(Number);return {clientX:10+x!*2,clientY:20+y!*2,pointerId:7};};
 const button=(key:string)=>w.findAll('button').find(b=>b.text()===key)!;
 const drag=async(from:number,to:number)=>{
  await w.get('[data-room="'+from+'"]').trigger('pointerdown',{button:0,...point(from)});
  window.dispatchEvent(new PointerEvent('pointermove',point(to)));window.dispatchEvent(new PointerEvent('pointerup',point(to)));await w.vm.$nextTick();
 };
 await button('endgame.scan.editLinks').trigger('click');await drag(3,5);expect(w.find('[data-link="3-5"]').exists()).toBe(true);
 await w.get('[data-link="3-5"]').trigger('click');
 const endpoint=w.findAll('.trial-link-endpoint').find(e=>Number(e.attributes('cx'))>150)!;
 await endpoint.trigger('pointerdown',{button:0,...point(5)});window.dispatchEvent(new PointerEvent('pointerup',point(4)));await w.vm.$nextTick();
 expect(w.find('[data-link="3-5"]').exists()).toBe(false);expect(w.find('[data-link="3-4"]').exists()).toBe(true);
 await w.get('[data-link="3-4"]').trigger('click');await button('endgame.scan.removeLink').trigger('click');expect(w.find('[data-link="3-4"]').exists()).toBe(false);
 await button('endgame.scan.undoLink').trigger('click');expect(w.find('[data-link="3-4"]').exists()).toBe(true);
 const clickRoom=async(id:number)=>{await w.get('[data-room="'+id+'"]').trigger('pointerdown',{button:0,...point(id)});window.dispatchEvent(new PointerEvent('pointerup',point(id)));await w.vm.$nextTick();};
 await clickRoom(1);await clickRoom(5);expect(w.find('[data-link="1-5"]').exists()).toBe(true);
 await clickRoom(1);await clickRoom(5);expect(w.find('[data-link="1-5"]').exists()).toBe(false);
 const before=w.findAll('.trial-link-hit').length;
 await w.get('[data-room="1"]').trigger('pointerdown',{button:0,...point(1)});window.dispatchEvent(new PointerEvent('pointerup',{clientX:-500,clientY:-500,pointerId:7}));await w.vm.$nextTick();expect(w.findAll('.trial-link-hit')).toHaveLength(before);
 await button('endgame.scan.apply').trigger('click');const result=w.emitted('apply')![0]![0] as import('../../src/core/features/endgame').TrialRoom[];expect(result.find(r=>r.id===4)?.from).toBe('2, 3');
 for(const room of result){expect(room.projection!.x).toBeCloseTo(.1+room.position!.x/frame.width*.8);expect(room.projection!.y).toBeCloseTo(.1+room.position!.y/frame.height*.8);expect(room.projection!.aspect).toBe(2);expect(room.projection!.radius).toBeGreaterThan(0);}
 w.unmount();
});

it('sends only the configured normalized crop and allows selecting a different area',async()=>{
 const capture=vi.fn().mockResolvedValue('');window.marketRitual={captureTrialScreen:capture} as unknown as OverlayApi;
 const area={left:.2,top:.1,width:.6,height:.8,aspect:2};const w=mount(TrialFloorScanner,{props:{hasPlan:false,t:k=>k,captureArea:area}});
 await w.get('.scan-actions button').trigger('click');await flushPromises();expect(capture).toHaveBeenLastCalledWith(area);
 await w.findAll('button').find(b=>b.text()==='endgame.scan.changeArea')!.trigger('click');await flushPromises();expect(capture).toHaveBeenLastCalledWith(undefined);expect(w.emitted('update:captureArea')).toBeUndefined();w.unmount();
});

it('uses the confirmed crop immediately with a parent-controlled model and displays only that crop',async()=>{
 let images=0;vi.stubGlobal('Image',class{naturalWidth=images++===0?400:220;naturalHeight=this.naturalWidth===400?200:160;src='';decode(){return Promise.resolve();}});
 vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockImplementation(function(this:HTMLCanvasElement){const canvas=this;return {drawImage:vi.fn(),getImageData:()=>({width:canvas.width,height:canvas.height,data:new Uint8ClampedArray(canvas.width*canvas.height*4)})} as unknown as CanvasRenderingContext2D;});
 const capture=vi.fn().mockResolvedValue('data:image/png;base64,test');window.marketRitual={captureTrialScreen:capture} as unknown as OverlayApi;
 const areaModel=ref<import('../../src/core/features/trial-capture-area').TrialCaptureArea>();
 const w=mount({setup:()=>()=>h(TrialFloorScanner,{hasPlan:false,t:(k:string)=>k,captureArea:areaModel.value,'onUpdate:captureArea':value=>{areaModel.value=value;}})});await w.get('.scan-actions button').trigger('click');await flushPromises();
 const screen=w.get('.scan-preview');vi.spyOn(screen.element,'getBoundingClientRect').mockReturnValue(new DOMRect(0,0,400,200));
 await screen.trigger('click',{clientX:20,clientY:20});await screen.trigger('click',{clientX:300,clientY:180});
 expect(w.find('.trial-area-frame').exists()).toBe(true);expect(capture).toHaveBeenCalledOnce();expect(w.emitted('update:captureArea')).toBeUndefined();
 await w.get('.trial-area-position').trigger('pointerdown',{button:0,pointerId:9,clientX:100,clientY:100});
 window.dispatchEvent(new PointerEvent('pointermove',{pointerId:9,clientX:110,clientY:110}));window.dispatchEvent(new PointerEvent('pointerup',{pointerId:9}));await w.vm.$nextTick();
 expect(w.get('.trial-area-position').attributes('x')).toBe('30');
 await w.get('[data-area-field="width"]').setValue(220);
 await w.get('.trial-area-apply').trigger('click');await flushPromises();expect(capture).toHaveBeenCalledTimes(2);
 expect(capture).toHaveBeenLastCalledWith({left:.075,top:.15,width:.55,height:.8,aspect:2});expect(areaModel.value).toEqual({left:.075,top:.15,width:.55,height:.8,aspect:2});expect(w.get('.scan-preview').attributes('viewBox')).toBe('0 0 220 160');expect(w.get('.scan-preview image').attributes('width')).toBe('220');w.unmount();
});

it('detects rooms immediately after the third calibration click with a parent-controlled model',async()=>{
 const frame=trialFloorFixture();
 vi.stubGlobal('Image',class{naturalWidth=frame.width;naturalHeight=frame.height;src='';decode(){return Promise.resolve();}});
 vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({drawImage:vi.fn(),getImageData:()=>frame} as unknown as CanvasRenderingContext2D);
 window.marketRitual={captureTrialScreen:vi.fn().mockResolvedValue('data:image/png;base64,test')} as unknown as OverlayApi;
 const calibration=ref<import('../../src/core/features/trial-scan').FloorCalibration>();
 const area={left:.2,top:.1,width:.6,height:.8,aspect:2};
 const w=mount({setup:()=>()=>h(TrialFloorScanner,{hasPlan:false,t:(k:string)=>k,captureArea:area,calibration:calibration.value,'onUpdate:calibration':value=>{calibration.value=value;}})});
 await w.get('.scan-actions button').trigger('click');await flushPromises();
 expect(calibration.value).toBeUndefined();expect(w.findAll('.scan-preview g circle')).toHaveLength(5);expect(w.text()).toContain('endgame.scan.detected');
 const screen=w.get('.scan-preview');vi.spyOn(screen.element,'getBoundingClientRect').mockReturnValue(new DOMRect(0,0,frame.width,frame.height));
 await w.findAll('button').find(b=>b.text()==='endgame.scan.calibrate')!.trigger('click');
 for(const [x,y] of [[34,70],[44,70],[68,53]])await screen.trigger('click',{clientX:x,clientY:y});
 await flushPromises();expect(calibration.value).toBeDefined();expect(w.findAll('.scan-preview g circle')).toHaveLength(5);expect(w.text()).toContain('endgame.scan.detected');
 const apply=w.findAll('button').find(b=>b.text()==='endgame.scan.apply')!;expect(apply.exists()).toBe(true);await apply.trigger('click');
 const rooms=w.findComponent(TrialFloorScanner).emitted('apply')?.[0]?.[0] as import('../../src/core/features/endgame').TrialRoom[];
 expect(rooms.map(room=>room.from)).toEqual(['0','1','1','2','?']);w.unmount();
});
