// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils';
import UpdateNotice from '../../src/renderer/UpdateNotice.vue';
import type { OverlayApi } from '../../src/shared/ipc';
import type { UpdateState } from '../../src/core/features/updates/github-releases';
let view: VueWrapper | null=null;
afterEach(()=>{view?.unmount();view=null;});
function setup(state:UpdateState,compact=true) {
  let listener:((state:UpdateState)=>void)|undefined;
  const api={updates:vi.fn().mockResolvedValue(state),checkUpdates:vi.fn().mockResolvedValue(state),openUpdate:vi.fn().mockResolvedValue(undefined),setInteractive:vi.fn(),onUpdateAvailable:vi.fn((callback)=>{listener=callback;})};
  window.marketRitual=api as unknown as OverlayApi;
  view=mount(UpdateNotice,{props:{compact,t:(key,vars)=>key+(vars?.version??'')}});
  return {api,notify:(state:UpdateState)=>listener!(state)};
}
it('offers a newer version and opens releases only after the user clicks',async()=>{
  const {api}=setup({status:'available',currentVersion:'0.1.0',latestVersion:'0.2.0'});await flushPromises();
  expect(view!.get('section').classes()).toEqual(expect.arrayContaining(['settings-group','update-notice--settings']));expect(view!.get('header strong').text()).toContain('updates.available0.2.0');expect(view!.get('.tool-description').text()).toBe('updates.hint');expect(view!.text()).toContain('updates.available0.2.0');expect(api.openUpdate).not.toHaveBeenCalled();
  await view!.findAll('button')[0]!.trigger('click');expect(api.openUpdate).toHaveBeenCalledOnce();
  await view!.findAll('button')[1]!.trigger('click');expect(view!.find('section').exists()).toBe(false);
});
it('does not interrupt the user for errors or an up-to-date version',async()=>{
  const {notify}=setup({status:'error',currentVersion:'0.1.0'});await flushPromises();expect(view!.find('section').exists()).toBe(false);
  notify({status:'current',currentVersion:'0.1.0'});await flushPromises();expect(view!.find('section').exists()).toBe(false);
});
it('supports checking manually from About',async()=>{
  const {api}=setup({status:'current',currentVersion:'0.1.0'},false);await flushPromises();
  await view!.get('button').trigger('click');await flushPromises();expect(api.checkUpdates).toHaveBeenCalledOnce();
});
it('releases overlay mouse interaction when the notification is dismissed',async()=>{
  const {api}=setup({status:'available',currentVersion:'0.1.0',latestVersion:'0.2.0'});
  await view!.setProps({overlay:true}); await flushPromises();expect(view!.get('section').classes()).toContain('update-notice--overlay');expect(view!.get('section').classes()).not.toContain('settings-group');
  await view!.get('section').trigger('mouseenter'); expect(api.setInteractive).toHaveBeenLastCalledWith(true);
  await view!.findAll('button')[1]!.trigger('click');await flushPromises();
  expect(api.setInteractive).toHaveBeenLastCalledWith(false);
});
