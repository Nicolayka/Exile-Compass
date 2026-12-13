// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import fs from 'node:fs';
import catalog from '../../data/currencies.json';
import CurrencyIcon from '../../src/renderer/CurrencyIcon.vue';
it('uses real bundled PNG files for every catalog currency', () => {
  for (const entry of catalog.entries) {
    const bytes = fs.readFileSync('src/renderer/assets/currency/' + entry.id + '.png');
    expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(entry.image).toMatch(/^https:\/\/www.pathofexile.com\/gen\/image\//);
  }
});
it('shows localized icon titles and falls back to text when unknown or unavailable', async () => {
  const view = mount(CurrencyIcon, { props: { currency: 'alch', language: 'ru' } });
  expect(view.get('img').attributes('alt')).toBe(catalog.entries.find(entry => entry.id === 'alch')!.ru);
  await view.get('img').trigger('error'); expect(view.text()).toBe('alch');
  await view.setProps({ currency: 'regal', language: 'en' });
  expect(view.get('img').attributes('alt')).toBe('Regal Orb');
  await view.setProps({ currency: 'unknown-currency' }); expect(view.text()).toBe('unknown-currency');
  view.unmount();
});
