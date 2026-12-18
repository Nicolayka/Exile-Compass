import {it,expect,vi,beforeEach} from 'vitest';
const mock=vi.hoisted(()=>({run:vi.fn()}));
vi.mock('node:child_process',async()=>{const {promisify}=await import('node:util');const execFile=Object.assign(()=>{},{[promisify.custom]:mock.run});return{execFile};});
import {captureTrialScreen,savedCampaignPreview} from '../../src/main/trial-screen';
beforeEach(()=>{mock.run.mockReset();mock.run.mockResolvedValue({stdout:'iVBORw0KGgoAAAA',stderr:''});});
it('bounds the initial map preview before any crop has been selected',async()=>{
 await captureTrialScreen('capture.ps1',1,{x:0,y:0,width:3840,height:2160},false,{maxWidth:1000,maxHeight:700});
 const [,args,options]=mock.run.mock.calls[0]!;
 expect(args).toContain('-MaxWidth');expect(args).toContain('1000');expect(args).toContain('-MaxHeight');expect(args).toContain('700');expect(args).not.toContain('-OriginalSize');expect(args).not.toContain('-OutputPath');expect(options.maxBuffer).toBe(12_000_000);
});
it('writes the original crop to a file while stdout carries only the bounded preview',async()=>{
 const result=await captureTrialScreen('capture.ps1',1,{x:100,y:100,width:3000,height:1800},false,{maxWidth:1000,maxHeight:700,outputPath:'sample.png'});
 const [,args]=mock.run.mock.calls[0]!;expect(args).toContain('-OutputPath');expect(args).toContain('sample.png');expect(args).not.toContain('-OriginalSize');expect(result).toBe('data:image/png;base64,iVBORw0KGgoAAAA');
});
it('preserves existing screenshot defaults for other callers',async()=>{
 await captureTrialScreen('capture.ps1',1,{x:0,y:0,width:1920,height:1080});const [,args,options]=mock.run.mock.calls[0]!;expect(args).not.toContain('-MaxWidth');expect(args).not.toContain('-OutputPath');expect(options.maxBuffer).toBe(6_000_000);
});

it('rebuilds a preview from a local file without requesting a screenshot',async()=>{await savedCampaignPreview('preview.ps1','saved.png');const [,args]=mock.run.mock.calls[0]!;expect(args).toContain('-SourcePath');expect(args).toContain('saved.png');expect(args).not.toContain('-GameProcessId');});
