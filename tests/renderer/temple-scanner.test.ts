// @vitest-environment happy-dom
import {mount,flushPromises} from '@vue/test-utils';import {it,expect,vi,afterEach} from 'vitest';
import TempleScanner from '../../src/renderer/TempleScanner.vue';
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
it('captures one frame with temple progress, learns only labelled samples and requires review before transfer',async()=>{
 const capture=vi.fn().mockResolvedValue('data:image/png;base64,test');window.marketRitual={captureTrialScreen:capture} as any;
 vi.stubGlobal('Image',class{src='';naturalWidth=400;naturalHeight=400;decode=async()=>{}});
 const data=new Uint8ClampedArray(400*400*4);for(let y=0;y<400;y++)for(let x=0;x<400;x++){const i=(y*400+x)*4;data[i]=data[i+1]=data[i+2]=(x*17+y*23)%256;data[i+3]=255;}
 vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({drawImage:vi.fn(),getImageData:()=>({width:400,height:400,data})} as any);
 const w=mount(TempleScanner,{props:{language:'en',t:(key:string)=>key}});const button=(key:string)=>w.findAll('button').find(b=>b.text()===key)!;
 await button('temple.scan.capture').trigger('click');await flushPromises();expect(capture).toHaveBeenCalledWith(undefined,'temple');expect(w.emitted('apply')).toBeUndefined();
 const svg=w.get('svg');vi.spyOn(svg.element,'getBoundingClientRect').mockReturnValue({left:0,top:0,width:400,height:400} as DOMRect);
 for(const [clientX,clientY] of [[60,60],[340,60],[60,340]])await svg.trigger('pointerdown',{clientX,clientY});
 expect(w.emitted('profile')).toHaveLength(1);expect(w.findAll('svg circle')).toHaveLength(84);
 await w.findAll('svg circle')[40]!.trigger('pointerdown');await button('temple.scan.learn').trigger('click');expect(w.emitted('profile')).toHaveLength(2);expect(w.emitted('apply')).toBeUndefined();
 expect(button('temple.scan.apply').attributes('disabled')).toBeUndefined();await button('temple.scan.apply').trigger('click');expect((w.emitted('apply')![0]![0] as unknown[]).length).toBeGreaterThan(0);w.unmount();
});
it('shows capture failure and ignores a pending result after cancellation',async()=>{let complete!:(s:string|null)=>void;const capture=vi.fn().mockResolvedValueOnce(null).mockImplementationOnce(()=>new Promise(resolve=>complete=resolve));const cancel=vi.fn();window.marketRitual={captureTrialScreen:capture,cancelToolCapture:cancel} as any;const w=mount(TempleScanner,{props:{language:'en',t:(key:string)=>key}});await w.findAll('button')[0]!.trigger('click');await flushPromises();expect(w.text()).toContain('temple.progress.error');await w.findAll('button')[0]!.trigger('click');await w.findAll('button').find(b=>b.text()==='capture.cancel')!.trigger('click');complete(null);await flushPromises();expect(w.text()).toContain('temple.progress.cancelled');expect(cancel).toHaveBeenCalledOnce();w.unmount();});
