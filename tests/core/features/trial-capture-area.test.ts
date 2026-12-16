import {expect,it} from 'vitest';
import {trialAreaFromPoints,trialCaptureBounds,validTrialCaptureArea,optionalTrialCaptureArea} from '../../../src/core/features/trial-capture-area';
import {defaultEndgame,validEndgame} from '../../../src/core/features/endgame';
it('remembers a map selection and crops relative to the current game window',()=>{
 const area=trialAreaFromPoints(1200,600,{x:900,y:500},{x:300,y:100})!;
 expect(area).toEqual({left:.25,top:1/6,width:.5,height:2/3,aspect:2});
 expect(trialCaptureBounds({x:900,y:30,width:1920,height:960},area)).toEqual({x:1380,y:190,width:960,height:640});
 expect(validEndgame({...defaultEndgame(),trialCaptureArea:area})).toBe(true);
});
it('rejects invalid and tiny selections and detects a changed window aspect',()=>{
 expect(trialAreaFromPoints(1200,600,{x:0,y:0},{x:10,y:15})).toBeNull();
 const area={left:.2,top:.1,width:.6,height:.8,aspect:2};
 expect(validTrialCaptureArea({...area,width:2})).toBe(false);expect(validTrialCaptureArea({...area,aspect:NaN})).toBe(false);
 expect(()=>trialCaptureBounds({x:0,y:0,width:1920,height:1080},area)).toThrow('reselection');
 expect(trialCaptureBounds({x:-1920,y:0,width:1920,height:960})).toEqual({x:-1920,y:0,width:1920,height:960});
});

it('accepts a missing crop after JSON IPC serialization and still rejects malformed areas',()=>{
 expect(optionalTrialCaptureArea(undefined)).toBeUndefined();
 expect(optionalTrialCaptureArea(JSON.parse(JSON.stringify([undefined]))[0])).toBeUndefined();
 expect(()=>optionalTrialCaptureArea({width:1})).toThrow('Invalid');
});
