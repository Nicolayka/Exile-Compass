import {PassThrough} from 'node:stream';
import {EventEmitter} from 'node:events';
import {afterEach,expect,it,vi} from 'vitest';
const {spawn}=vi.hoisted(()=>({spawn:vi.fn()}));
vi.mock('node:child_process',()=>({spawn}));
import {FarmPauseReader} from '../../src/main/farm-pause-reader';
afterEach(()=>{vi.unstubAllGlobals();vi.clearAllMocks();});
it('reuses a hidden OCR worker and checks only the central map-header region',async()=>{
 vi.stubGlobal('process',{...process,platform:'win32'});
 const child=Object.assign(new EventEmitter(),{stdin:new PassThrough(),stdout:new PassThrough(),stderr:new PassThrough(),kill:vi.fn()});spawn.mockReturnValue(child);
 const reader=new FarmPauseReader('fixture-reader.ps1','trial-map');
 try{
  const first=reader.read(123,{x:100,y:50,width:1000,height:800});
  expect(spawn).toHaveBeenCalledWith('powershell.exe',expect.arrayContaining(['-ReadTrialMap']),{windowsHide:true});
  expect(JSON.parse(child.stdin.read().toString())).toEqual({pid:123,x:340,y:98,width:520,height:208});
  child.stdout.write(JSON.stringify(['Испытание силы'])+'\n');expect(await first).toBe(true);
  const second=reader.read(123,{x:100,y:50,width:1000,height:800});child.stdin.read();child.stdout.write(JSON.stringify(['Пройдите испытание силы'])+'\n');expect(await second).toBe(false);expect(spawn).toHaveBeenCalledOnce();
  const pending=reader.read(123,{x:100,y:50,width:1000,height:800});reader.stop();expect(await pending).toBeNull();expect(child.kill).toHaveBeenCalledOnce();
 }finally{reader.stop();}
});
