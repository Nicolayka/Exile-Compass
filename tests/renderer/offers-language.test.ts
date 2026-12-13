// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils';
import OffersPanel from '../../src/renderer/OffersPanel.vue';
import { I18n, type Dictionary } from '../../src/core/platform/i18n';
import ru from '../../locales/ru.json';
import type { OverlayApi, TradeState } from '../../src/shared/ipc';
let panel: VueWrapper | null = null;
const api = { offerAction: vi.fn(), setInteractive: vi.fn(), stashArm: vi.fn() };
const translator = new I18n({ru:ru as Dictionary},'ru');
const model = (requestLanguage: 'ru' | 'en' | null = 'en'): TradeState => ({active:[{id:'one',buyer:'Покупатель',item:'Ring',amount:2,currency:'exalted',league:'Standard',section:'Trade',column:1,row:2,requestLanguage,receivedAt:Date.now(),lastReceivedAt:Date.now(),repeats:1,status:'pending'}],history:[],selectedId:'one',overflow:0,revision:1,logStatus:'reading',doNotDisturb:false,sound:{enabled:false,volume:0},notify:false});
function show(state=model()) {
  panel=mount(OffersPanel,{props:{trade:state,snapshot:null,viewport:{x:0,y:0,width:1280,height:900},language:'ru',t:(key:string,vars?:Record<string,string|number>)=>translator.t(key,vars)}});
  return panel;
}
beforeEach(()=>{
  vi.clearAllMocks();
  api.offerAction.mockResolvedValue({ok:true,code:'updated'});
  api.setInteractive.mockResolvedValue(undefined);
  api.stashArm.mockResolvedValue({ok:true});
  window.marketRitual=api as unknown as OverlayApi;
});
afterEach(()=>{panel?.unmount();panel=null;});
describe('buyer reply language selector',()=>{
  it('shows detected English in a Russian interface and changes only the requested card',async()=>{
    const view=show();
    const select=view.get('.offer-reply-language select');
    expect(select.text()).toContain('Авто — Английский (по запросу)');
    await select.setValue('ru'); await flushPromises();
    expect(api.offerAction.mock.calls).toEqual([['one','reply-language','ru']]);
    const state=model();state.active[0]!.replyLanguage='ru';
    await view.setProps({trade:state});
    expect((select.element as HTMLSelectElement).value).toBe('ru');
    await select.setValue('auto'); await flushPromises();
    expect(api.offerAction).toHaveBeenLastCalledWith('one','reply-language','auto');
  });
  it('shows English fallback for an unknown language',()=>{
    expect(show(model(null)).get('.offer-reply-language select').text()).toContain('Английский (по умолчанию)');
  });
  it('restores the saved selection if the main process rejects the change',async()=>{
    api.offerAction.mockResolvedValue({ok:false,code:'not-found'});
    const view=show(model('ru')); const select=view.get('.offer-reply-language select');
    await select.setValue('en'); await flushPromises();
    expect((select.element as HTMLSelectElement).value).toBe('auto');
    expect(view.text()).toContain('Действие не выполнено');
  });
});
