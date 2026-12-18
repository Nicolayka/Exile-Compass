import {afterEach,expect,it,vi} from 'vitest';
import {trialCaptureSession} from '../../src/main/trial-capture-session';
afterEach(()=>vi.useRealTimers());
function setup(){const restore=vi.fn(),capture=vi.fn().mockResolvedValue('data:image/png;base64,test');return {restore,capture,ports:{hideSettings:vi.fn(()=>restore),showOverlay:vi.fn(),progress:vi.fn(),authorized:()=>true,capture}};}
it('hides settings, emits a full countdown and removes the overlay before capturing',async()=>{
 vi.useFakeTimers();const {ports,capture,restore}=setup();const pending=trialCaptureSession(ports);
 expect(ports.hideSettings).toHaveBeenCalledOnce();expect(capture).not.toHaveBeenCalled();
 await vi.advanceTimersByTimeAsync(2999);expect(capture).not.toHaveBeenCalled();await vi.runAllTimersAsync();
 expect(await pending).toBe('data:image/png;base64,test');
 expect(ports.progress.mock.calls.map(([state])=>state.phase==='countdown'?state.seconds:state.phase)).toEqual([3,2,1,'reading','done']);
 expect(ports.showOverlay.mock.calls.map(([visible])=>visible)).toEqual([true,false,true]);expect(restore).toHaveBeenCalledOnce();
});
it('cancels without taking a screenshot and restores settings',async()=>{
 vi.useFakeTimers();const {ports,capture,restore}=setup();let allowed=true;const pending=trialCaptureSession({...ports,authorized:()=>allowed});allowed=false;await vi.runAllTimersAsync();expect(await pending).toBe('');expect(capture).not.toHaveBeenCalled();expect(restore).toHaveBeenCalledOnce();expect(ports.progress).toHaveBeenLastCalledWith({kind:'trial',phase:'cancelled'});
});
it('restores settings and publishes an error if capture fails',async()=>{
 const {ports,capture,restore}=setup();capture.mockRejectedValue(Error('Focus lost'));expect(await trialCaptureSession({...ports,delay:async()=>{}})).toBeNull();expect(restore).toHaveBeenCalledOnce();expect(ports.progress).toHaveBeenLastCalledWith({kind:'trial',phase:'error'});
});

it('preserves the original error for the caller while restoring the settings window',async()=>{
 const {ports,capture,restore}=setup(),error=new Error('EXILE_CAPTURE_GAME_FOCUS'),onError=vi.fn();capture.mockRejectedValue(error);
 expect(await trialCaptureSession({...ports,onError,delay:async()=>{}})).toBeNull();expect(onError).toHaveBeenCalledWith(error);expect(restore).toHaveBeenCalledOnce();
});
