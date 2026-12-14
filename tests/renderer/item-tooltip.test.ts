// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import ItemTooltip from '../../src/renderer/ItemTooltip.vue';
import { buildTooltip } from '../../src/core/features/price-check/tooltip';

const tooltip = buildTooltip({
  name: 'Скорбная кожа', typeLine: 'Наряд из перьев', frameTypeId: 'Rare',
  properties: [{ name: 'Нательный доспех', values: [] }, { name: 'Энергетический щит', values: [['58', 1]] }],
  requirements: [{ name: 'Уровень', values: [['8', 0]] }],
  explicitMods: [{ description: '+23 к максимуму энергетического щита' }, { description: '<b>+12 к интеллекту</b>' }],
}, null, 'ru');

describe('item tooltip presentation', () => {
  it('keeps both title lines in the header and groups properties and modifiers', () => {
    const view = mount(ItemTooltip, { props: { tooltip, x: 100, y: 100, viewport: { width: 1920, height: 1080 } } });
    expect(view.get('header').text()).toContain('Скорбная кожа');
    expect(view.get('header').text()).toContain('Наряд из перьев');
    expect(view.findAll('.section-property')).toHaveLength(1);
    expect(view.findAll('.section-mod .line')).toHaveLength(2);
    expect(view.get('.item-text-augmented').text()).toBe('58');
    expect(view.get('.section-requirement .item-text-value').text()).toBe('Уровень 8');
    expect(view.find('.section-mod b').exists()).toBe(false);
    expect(view.get('.section-mod').text()).toContain('<b>+12 к интеллекту</b>');
    view.unmount();
  });
  it('keeps the card within a narrow viewport at the bottom right corner', () => {
    const view = mount(ItemTooltip, { props: { tooltip, x: 315, y: 230, viewport: { width: 320, height: 240 } } });
    const element = view.element as HTMLElement;
    const width = parseFloat(element.style.width);
    const left = parseFloat(element.style.left);
    const top = parseFloat(element.style.top);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(left + width).toBeLessThanOrEqual(320);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top + parseFloat(element.style.maxHeight)).toBeLessThanOrEqual(240);
    view.unmount();
  });
});

it.each(['Rare', 'Unique', 'Magic', 'Currency', 'Gem'])('uses a distinct %s frame without changing the original title', frameType => {
  const model = buildTooltip({ typeLine: 'Original Name', frameTypeId: frameType, sockets: [{}, {}] }, null, 'ru');
  const view = mount(ItemTooltip, { props: { tooltip: model, language: 'ru', x: 10, y: 10, viewport: { width: 1000, height: 800 } } });
  expect(view.classes()).toContain('tone-' + frameType.toLowerCase());
  expect(view.get('header').text()).toContain('Original Name');
  expect(view.get('header').classes()).toContain('item-name-frame');
  expect(view.findAll('.gem-socket')).toHaveLength(frameType === 'Gem' ? 2 : 0);
  if (frameType === 'Gem') expect(view.get('.gem-sockets').attributes('title')).toBe('Гнёзда поддержки: 2');
  view.unmount();
});

it('marks unmet level, strength, dexterity and intelligence in a search result tooltip', () => {
  const tooltip = buildTooltip({ typeLine: 'Sceptre', frameTypeId: 'Rare', requirements: [
    { name: 'Уровень', values: [['8', 0]] }, { name: 'Сил', values: [['12', 0]] }, { name: 'Ловк', values: [['20', 0]] }, { name: 'Инт', values: [['12', 0]] },
  ] }, null, 'ru');
  const view = mount(ItemTooltip, { props: { tooltip, characterStats: { level: 7, strength: 11, dexterity: 20, intelligence: 10 }, x: 10, y: 10, viewport: { width: 1000, height: 800 } } });
  expect(view.findAll('.item-text-unmet').map(span => span.text())).toEqual(['8', '12', '12']);
  expect(view.get('.section-requirement').text()).toContain('Ловк 20'); view.unmount();
});
