// @vitest-environment happy-dom
import fs from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import PriceFilters from '../../src/renderer/PriceFilters.vue';
let view: VueWrapper | null = null;
afterEach(() => { view?.unmount(); document.body.innerHTML = ''; document.head.innerHTML = ''; });
it('isolates the main item header ornaments from tooltip-specific transforms', () => {
  window.marketRitual = { setPriceInputFocus: vi.fn() } as never;
  const sheet = document.createElement('style'); sheet.textContent = fs.readFileSync('src/renderer/styles.css', 'utf8'); document.head.append(sheet);
  view = mount(PriceFilters, { attachTo: document.body, props: { view: { state: 'empty', ranAt: 1, checkId: 'item', sourceItem: { title: ['Rare Name', 'Base'], rarity: 'rare', itemClass: 'Body Armours', properties: [] } }, t: key => key } });
  const ornaments = view.findAll('.price-item-header svg');
  expect(view.get('.price-item-header').classes()).toContain('item-name-frame');
  expect(getComputedStyle(ornaments[0]!.element).height).toBe('100%');
  expect(getComputedStyle(ornaments[0]!.element).top).toBe(getComputedStyle(ornaments[1]!.element).top);
  const before = getComputedStyle(ornaments[0]!.element).transform;
  expect(getComputedStyle(ornaments[1]!.element).transform.replace(/\s*scaleX\(-1\)/, '').trim()).toBe(before);
  const override = document.createElement('style'); override.textContent = '.item-tooltip .item-frame-ornament { transform: translateY(-200px); top: 0; }'; document.head.append(override);
  expect(getComputedStyle(ornaments[0]!.element).transform).toBe(before);
  expect(getComputedStyle(view.get('.price-item-header').element).overflow).toBe('hidden');
});
