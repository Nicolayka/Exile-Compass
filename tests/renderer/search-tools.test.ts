// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils';
import PriceFilters from '../../src/renderer/PriceFilters.vue';
import SearchToolsManager from '../../src/renderer/SearchToolsManager.vue';
import type { OverlayApi } from '../../src/shared/ipc';
let wrapper: VueWrapper | undefined;
afterEach(() => { wrapper?.unmount(); wrapper = undefined; });
const template = { id: 'one', name: 'Shield upgrade', itemClass: 'Body Armours', filters: [{ id: 'property.es', label: 'Shield', min: 100, max: 200 }] };
function api() {
  const mock = { searchTools: vi.fn().mockResolvedValue({ excluded: ['Seller'], templates: [template] }), changeSearchTools: vi.fn().mockResolvedValue({ excluded: [], templates: [template] }), setPriceInputFocus: vi.fn().mockResolvedValue(undefined), refinePrice: vi.fn().mockResolvedValue({ ok: true }) };
  window.marketRitual = mock as unknown as OverlayApi; return mock;
}
const button = (text: string) => wrapper!.findAll('button').find(b => b.text() === text)!;
function filters() { wrapper = mount(PriceFilters, { props: { language: 'en', t: key => key, view: { state: 'ok', ranAt: 1, checkId: 'check', searchVersion: 3,
  sourceItem: { title: ['Robe'], itemClass: 'Body Armours', rarity: 'rare', properties: [] }, modifiers: [{ key: 7, text: 'Energy Shield: 80', preferredId: 'property.es', candidates: [{ id: 'property.es', text: 'Energy Shield', type: 'property', values: [80] }] }] } } }); }
it('applies template ranges without submitting a search automatically', async () => {
  const mock = api(); filters(); await button('Templates').trigger('click'); await flushPromises();
  await button('Apply').trigger('click');
  expect(wrapper!.get('.price-property-toggle').attributes('aria-pressed')).toBe('true');
  expect(wrapper!.findAll('.price-filter-range input').map(i => (i.element as HTMLInputElement).value)).toEqual(['100', '200']);
  expect(mock.refinePrice).not.toHaveBeenCalled();
});
it('saves the latest selected bounds and the current search version', async () => {
  const mock = api(); filters(); await wrapper!.get('.price-property-toggle').trigger('click');
  await wrapper!.get('.price-filter-range input').setValue('125');
  await button('Save template').trigger('click'); await wrapper!.get('form input').setValue('My template'); await wrapper!.get('form').trigger('submit'); await flushPromises();
  expect(mock.changeSearchTools).toHaveBeenCalledWith({ kind: 'save', checkId: 'check', version: 3, name: 'My template', filters: [{ row: 7, id: 'property.es', min: 125 }] });
});
it('keeps current choices when a template contains unavailable properties', async () => {
  const mock = api(); mock.searchTools.mockResolvedValue({ excluded: [], templates: [{ ...template, filters: [{ id: 'property.ar', label: 'Armour', min: 100 }] }] });
  filters(); await wrapper!.get('.price-property-toggle').trigger('click'); await button('Templates').trigger('click'); await flushPromises(); await button('Apply').trigger('click');
  expect(wrapper!.get('.price-property-toggle').attributes('aria-pressed')).toBe('true'); expect(wrapper!.text()).toContain('Template not applied. Unavailable properties: Armour');
});
it('restores an excluded seller and deletes a template through persistent actions', async () => {
  const mock = api(); wrapper = mount(SearchToolsManager, { props: { language: 'en', itemClass: 'Body Armours' } }); await flushPromises();
  await button('Remove from exclusions').trigger('click'); await flushPromises(); expect(mock.changeSearchTools).toHaveBeenCalledWith({ kind: 'restore', account: 'Seller' }); expect(wrapper.emitted('changed')).toHaveLength(1);
  await button('Delete').trigger('click'); await flushPromises(); expect(mock.changeSearchTools).toHaveBeenCalledWith({ kind: 'delete', id: 'one' });
});
it('opens the dedicated excluded-seller list and removes an account from it', async () => {
  const mock = api(); filters();
  await button('Excluded sellers').trigger('click'); await flushPromises();
  expect(wrapper!.get('.search-tools-manager').text()).toContain('Excluded sellers (1)');
  expect(wrapper!.get('.search-tools-manager').text()).not.toContain('Shield upgrade');
  await button('Remove from exclusions').trigger('click'); await flushPromises();
  expect(mock.changeSearchTools).toHaveBeenCalledWith({ kind: 'restore', account: 'Seller' });
  expect(wrapper!.get('.search-tools-manager').text()).toContain('Excluded sellers (0)');
  expect(wrapper!.emitted('toolsChanged')).toHaveLength(1);
});
