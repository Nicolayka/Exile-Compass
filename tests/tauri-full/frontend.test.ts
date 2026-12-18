// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { IpcChannel } from '../../src/shared/ipc';
const native = vi.hoisted(() => ({ invoke: vi.fn(), callback: null as null | ((event: any) => void) }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: native.invoke }));
vi.mock('@tauri-apps/api/event', () => ({ listen: async (_name: string, callback: (event: any) => void) => { native.callback = callback; return () => {}; } }));
vi.mock('electron', async () => import('../../src/tauri/frontend/electron'));
import '../../src/preload/index';
it('exposes every application operation through the original preload API', async () => {
  const api = window.marketRitual;
  const methods = Object.keys(api).filter(name => !name.startsWith('on'));
  for (const name of methods) {
    native.invoke.mockClear();
    await (api as any)[name]('synthetic', 2, 'listing');
    expect(native.invoke, name).toHaveBeenCalledOnce();
    const [command, request] = native.invoke.mock.calls[0]!;
    expect(command).toBe('application_call');
    expect(Object.values(IpcChannel)).toContain(request.channel);
    expect(Array.isArray(request.args)).toBe(true);
  }
  expect(methods.length).toBeGreaterThan(30);
});
it('delivers price results and queue updates with their original payloads', () => {
  const price = vi.fn(); const offers = vi.fn();
  window.marketRitual.onPriceResult(price); window.marketRitual.onOffersUpdate(offers);
  native.callback!({ payload: { channel: IpcChannel.priceCheckResult, payload: { checkId: 'item', searchVersion: 3, appliedStats: 2 } } });
  native.callback!({ payload: { channel: IpcChannel.offersUpdated, payload: { revision: 7 } } });
  expect(price).toHaveBeenCalledWith({ checkId: 'item', searchVersion: 3, appliedStats: 2 });
  expect(offers).toHaveBeenCalledWith({ revision: 7 });
});
it('preserves ordinary offer calls and carries an explicit reply language through JSON', async () => {
  native.invoke.mockClear();
  await window.marketRitual.offerAction('buyer-1', 'thanks');
  expect(JSON.parse(JSON.stringify(native.invoke.mock.calls[0]![1]))).toEqual({ channel: IpcChannel.offersAction, args: ['buyer-1', 'thanks'] });
  await window.marketRitual.offerAction('buyer-1', 'reply-language', 'en');
  expect(JSON.parse(JSON.stringify(native.invoke.mock.calls[1]![1]))).toEqual({ channel: IpcChannel.offersAction, args: ['buyer-1', 'reply-language', 'en'] });
});
it('unsubscribes saved search updates when their panel is closed', () => {
  const changed = vi.fn();
  const stop = window.marketRitual.onFavoritesChanged(changed);
  native.callback!({ payload: { channel: IpcChannel.favoritesChanged, payload: [{ id: 'one' }] } });
  expect(changed).toHaveBeenCalledOnce();
  stop();
  native.callback!({ payload: { channel: IpcChannel.favoritesChanged, payload: [] } });
  expect(changed).toHaveBeenCalledOnce();
});

it('omits the optional map crop for the first scan instead of serializing undefined as null',async()=>{
 native.invoke.mockClear();await window.marketRitual.captureTrialScreen!();
 const full=JSON.parse(JSON.stringify(native.invoke.mock.calls[0]![1]));expect(full).toEqual({channel:IpcChannel.trialScreen,args:[]});
 const area={left:.2,top:.1,width:.6,height:.8,aspect:2};native.invoke.mockClear();await window.marketRitual.captureTrialScreen!(area);
 const cropped=JSON.parse(JSON.stringify(native.invoke.mock.calls[0]![1]));expect(cropped).toEqual({channel:IpcChannel.trialScreen,args:[area]});
});

it('passes campaign sampling through Tauri without changing crop values',async()=>{
 const request={areaId:'g1_2',area:{left:.1,top:.1,width:.8,height:.8,aspect:1.75},save:true,note:'bridge'};
 native.invoke.mockClear();await window.marketRitual.captureCampaignSample!(request);
 expect(JSON.parse(JSON.stringify(native.invoke.mock.calls[0]![1]))).toEqual({channel:IpcChannel.campaignSampleCapture,args:[request]});
 native.invoke.mockClear();await window.marketRitual.campaignSampleInfo!();expect(native.invoke.mock.calls[0]![1]).toEqual({channel:IpcChannel.campaignSampleInfo,args:[]});
});

it('carries temple projection and export operations and releases projection subscriptions',async()=>{const plan={version:1,cells:[],links:[],goal:null} as const;native.invoke.mockClear();await window.marketRitual.projectTemple!(plan as any,'garrison');expect(native.invoke.mock.calls[0]![1]).toEqual({channel:IpcChannel.templeProject,args:[plan,'garrison']});const handler=vi.fn();const stop=window.marketRitual.onTempleProjection!(handler);native.callback!({payload:{channel:IpcChannel.templeProject,payload:{plan}}});expect(handler).toHaveBeenCalledWith({plan});stop();native.callback!({payload:{channel:IpcChannel.templeProject,payload:{plan}}});expect(handler).toHaveBeenCalledOnce();});
