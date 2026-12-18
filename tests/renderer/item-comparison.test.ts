// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import ItemComparison from '../../src/renderer/ItemComparison.vue';
import type { ComparisonItem } from '../../src/core/features/price-check/comparison';
import { I18n, type Dictionary } from '../../src/core/platform/i18n';
import ru from '../../locales/ru.json';
const i18n=new I18n({ru:ru as Dictionary},'ru');
const own:ComparisonItem={title:['Ваш редкий предмет','Основа'],rarity:'rare',metrics:[{id:'property.dps',label:'УВС',values:[50]},{id:'property.int',label:'Инт',values:[30]},{id:'explicit.test',label:'Неполное свойство',values:[12]}]};
const found:ComparisonItem={title:['Найденный предмет'],rarity:'unique',metrics:[{id:'property.dps',label:'УВС',values:[62.5]},{id:'property.int',label:'Инт',values:[20]}]};
const props={own,found,selected:[{row:0,id:'property.dps',min:100}],language:'ru' as const,t:(key:string,vars?:Record<string,string|number>)=>i18n.t(key,vars)};
afterEach(()=>vi.restoreAllMocks());
describe('comparison table',()=>{
  it('replaces an old placeholder size and saves a deliberate resize',async()=>{
    const view=mount(ItemComparison,{props:{...props,position:{x:12,y:12,size:{width:420,height:180}}}});
    expect(parseFloat((view.element as HTMLElement).style.width)).toBeGreaterThan(420);
    expect(parseFloat((view.element as HTMLElement).style.height)).toBeGreaterThan(180);
    const before=parseFloat((view.element as HTMLElement).style.width);
    await view.get('.comparison-resize-grip').trigger('pointerdown',{button:0,pointerId:22,clientX:900,clientY:500});
    window.dispatchEvent(new PointerEvent('pointermove',{pointerId:22,clientX:800,clientY:450}));
    await view.vm.$nextTick();
    expect(parseFloat((view.element as HTMLElement).style.width)).toBe(before-100);
    window.dispatchEvent(new PointerEvent('pointerup',{pointerId:22}));
    expect(view.emitted('resize')?.[0]?.[0]).toMatchObject({size:{width:before-100,height:550}});
    await view.get('.panel-pin').trigger('click');
    expect(view.find('.comparison-resize-grip').exists()).toBe(false);
    await view.get('.panel-pin').trigger('click');
    view.unmount();
  });
  it('uses the rarity color for the centered title and label despite the card text style', () => {
    const sheet = document.createElement('style');
    sheet.textContent = readFileSync('src/renderer/styles.css', 'utf8');
    document.head.append(sheet);
    const view = mount(ItemComparison, { props, attachTo: document.body });
    try {
      for (const [rarity, color] of [['rare', '#ffdf71'], ['unique', '#dc9a56']] as const) {
        const probe = document.createElement('span');
        probe.style.color = color;
        document.body.append(probe);
        const expected = getComputedStyle(probe).color;
        probe.remove();
        const title = getComputedStyle(view.get(`.rarity-${rarity} .comparison-title`).element);
        expect(title.color).toBe(expected);
        expect(title.textAlign).toBe('center');
        expect(view.get(`.rarity-${rarity} .comparison-item-name`).findAll('.item-frame-ornament')).toHaveLength(0);
        expect(getComputedStyle(view.get(`.comparison-table .comparison-rarity.rarity-${rarity}`).element).color).toBe(expected);
      }
    } finally {
      view.unmount();
      sheet.remove();
    }
  });
  it('drags by the header in client coordinates and emits the final position',async()=>{
    const view=mount(ItemComparison,{props:{...props,position:{x:100,y:80}}});
    expect(view.get('.comparison-drag-handle').text()).toBe('⠿');
    vi.spyOn(view.element,'getBoundingClientRect').mockReturnValue(new DOMRect(100,80,400,300));
    window.dispatchEvent(new Event('resize'));await view.vm.$nextTick();
    await view.get('.comparison-header').trigger('pointerdown',{button:0,pointerId:7,clientX:150,clientY:100});
    window.dispatchEvent(new PointerEvent('pointermove',{pointerId:7,clientX:240,clientY:180}));await view.vm.$nextTick();
    expect((view.element as HTMLElement).style.left).toBe('190px');
    expect((view.element as HTMLElement).style.top).toBe('160px');
    window.dispatchEvent(new PointerEvent('pointerup',{pointerId:7}));
    expect(view.emitted('move')).toEqual([[{x:190,y:160}]]);
    window.dispatchEvent(new PointerEvent('pointermove',{pointerId:7,clientX:900,clientY:900}));await view.vm.$nextTick();
    expect((view.element as HTMLElement).style.left).toBe('190px');
    view.unmount();
  });
  it('clamps a moved window and handles pointer cancellation',async()=>{
    const view=mount(ItemComparison,{props:{...props,position:{x:100,y:80}}});
    vi.spyOn(view.element,'getBoundingClientRect').mockReturnValue(new DOMRect(100,80,400,300));
    window.dispatchEvent(new Event('resize'));await view.vm.$nextTick();
    await view.get('.comparison-header').trigger('pointerdown',{button:0,pointerId:3,clientX:110,clientY:90});
    window.dispatchEvent(new PointerEvent('pointermove',{pointerId:3,clientX:9000,clientY:9000}));await view.vm.$nextTick();
    expect((view.element as HTMLElement).style.left).toBe(Math.max(0,window.innerWidth-400)+'px');
    expect((view.element as HTMLElement).style.top).toBe(Math.max(0,window.innerHeight-300)+'px');
    window.dispatchEvent(new PointerEvent('pointercancel',{pointerId:3}));
    expect(view.emitted('move')).toHaveLength(1);
    view.unmount();
  });
  it('does not drag from the close button or the right mouse button',async()=>{
    const view=mount(ItemComparison,{props});
    await view.get('.comparison-header .close').trigger('pointerdown',{button:0,pointerId:2,clientX:30,clientY:30});
    await view.get('.comparison-header').trigger('pointerdown',{button:2,pointerId:2,clientX:30,clientY:30});
    window.dispatchEvent(new PointerEvent('pointerup',{pointerId:2}));
    expect(view.emitted('move')).toBeUndefined();
    view.unmount();
  });
  it('shows item names/rarities and listing-minus-own values, independently of filter bounds',()=>{
    const view=mount(ItemComparison,{props});
    expect(view.get('.rarity-rare').text()).toContain('Ваш редкий предмет');
    expect(view.get('.rarity-unique').text()).toContain('Найденный предмет');
    expect(view.find('.comparison-titles .comparison-rarity').exists()).toBe(false);
    expect(view.get('[data-metric="property.rarity"] .rarity-rare').text()).toBe('Редкий');
    expect(view.get('[data-metric="property.rarity"] .rarity-unique').text()).toBe('Уникальный');
    expect(view.get('[data-metric="property.dps"]').text()).toContain('+12,5');
    expect(view.get('[data-metric="property.int"] .comparison-better').text()).toBe('-10');
    expect(view.get('[data-metric="property.int"]').text()).toContain('Требуемый интеллект');
    expect(view.get('[data-metric="explicit.test"]').text()).toContain('—');
    expect(view.get('footer').text()).toContain('не считается нулём');
    view.unmount();
  });
  it('places each change under its listing value without a separate difference column', () => {
    const view = mount(ItemComparison, { props: {
      ...props, seller: 'First seller', additional: [{
        id: 'second', seller: 'Second seller',
        item: { ...found, metrics: [{ id: 'property.dps', label: 'УВС', values: [40] }] },
      }],
    } });
    expect(view.get('thead th').text()).toBe('Характеристика');
    expect(view.findAll('thead .comparison-card-meta > span').map(header=>header.text())).toEqual(['Ваш предмет','First seller','Second seller']);
    expect(view.find('.comparison-titles').exists()).toBe(false);
    const cells = view.findAll('[data-metric="property.dps"] td');
    expect(cells[0]!.find('.comparison-delta').exists()).toBe(false);
    expect(cells[1]!.get('.comparison-value').text()).toBe('62,5');
    expect(cells[1]!.get('.comparison-delta.comparison-better').text()).toBe('+12,5');
    expect(cells[2]!.get('.comparison-value').text()).toBe('40');
    expect(cells[2]!.get('.comparison-delta.comparison-worse').text()).toBe('-10');
    expect(view.findAll('[data-metric="property.rarity"] td')).toHaveLength(3);
    view.unmount();
  });
  it('filters to selected search IDs without changing the compared values',async()=>{
    const view=mount(ItemComparison,{props});
    expect(view.findAll('tbody tr')).toHaveLength(4);
    await view.get('.comparison-controls button').trigger('click');
    expect(view.findAll('tbody tr')).toHaveLength(1);
    expect(view.get('[data-metric="property.dps"]').text()).toContain('+12,5');
    expect(view.get('.comparison-controls button').attributes('aria-pressed')).toBe('true');
    view.unmount();
  });
  it('groups affixes once and preserves the colour of each item when affix groups differ', async () => {
    const view = mount(ItemComparison, { props: {
      ...props,
      own: { ...own, metrics: [
        { id: 'explicit.stat_1', label: 'Damage', values: [47], affix: 'prefix', tier: 3 },
        { id: 'explicit.stat_2', label: 'Strength', values: [5], affix: 'suffix', tier: 8 },
        { id: 'explicit.stat_3', label: 'Mana', values: [20], affix: 'prefix' },
      ] },
      found: { ...found, metrics: [{ id: 'desecrated.stat_1', label: 'Damage', values: [57], affix: 'suffix', tier: 12 }] },
      selected: [{ row: 0, id: 'explicit.stat_1' }],
    } });
    expect(view.get('.comparison-group-prefix .comparison-group-heading').text()).toBe('Префиксы');
    expect(view.findAll('.comparison-group-prefix [data-metric]')).toHaveLength(2);
    expect(view.get('.comparison-group-suffix .comparison-group-heading').text()).toBe('Суффиксы');
    const damage = view.get('[data-metric="explicit.stat_1"]');
    expect(damage.get('.comparison-affix-prefix .comparison-value').text()).toBe('47');
    expect(damage.get('.comparison-affix-suffix .comparison-value').text()).toBe('57');
    expect(damage.get('td.comparison-affix-prefix .comparison-tier').text()).toBe('T3');
    expect(damage.get('td.comparison-affix-prefix .comparison-tier').attributes('title')).toBe('Ваш предмет');
    expect(damage.get('td.comparison-affix-suffix .comparison-tier').text()).toBe('T12');
    expect(view.get('[data-metric="explicit.stat_2"] td .comparison-tier').text()).toBe('T8');
    expect(view.find('[data-metric="explicit.stat_3"] .comparison-tier').exists()).toBe(false);
    expect(damage.find('th .comparison-affix-tiers').exists()).toBe(false);
    expect(damage.text()).toContain('+10');
    await view.get('.comparison-controls button').trigger('click');
    expect(view.find('.comparison-group-suffix').exists()).toBe(false);
    view.unmount();
  });
  it('displays the bounds of a damage range with a dash', () => {
    const metric = { id: 'explicit.stat_1', label: 'Урон от огня', template: 'Добавляет от # до # урона от огня', values: [1, 4] };
    const view = mount(ItemComparison, { props: {
      ...props, own: { ...own, metrics: [metric] }, found: { ...found, metrics: [{ ...metric, values: [2, 6] }] },
    } });
    expect(view.findAll('.comparison-value').map(cell => cell.text())).toEqual(['1 - 4', '2 - 6']);
    expect(view.get('.comparison-neutral').text()).toBe('+1 · +2');
    view.unmount();
  });
  it('closes only by an explicit action and disables selection filtering when none is selected',async()=>{
    const view=mount(ItemComparison,{props:{...props,selected:[]}});
    expect(view.get('.comparison-controls button').attributes('disabled')).toBeDefined();
    await view.get('.comparison-header .close').trigger('click');
    expect(view.emitted('close')).toHaveLength(1);
    view.unmount();
  });
});

it('opens the complete item preview above the table and removes it when scrolling or changing items',async()=>{
 const tooltip={frameType:'Rare',width:null,height:null,lines:[{kind:'name' as const,text:'Полное название'},{kind:'mod' as const,text:'Свойство, которого нет в поисковых метриках'}]};
 const view=mount(ItemComparison,{props:{...props,own:{...own,tooltip},baseId:'base','data-overlay-panel':'comparison'}});
 try{
  expect(view.get('section.item-comparison').attributes('data-overlay-panel')).toBe('comparison');
  await view.findAll('.comparison-item-trigger')[0]!.trigger('mouseenter');
  expect(document.body.querySelector('[role="tooltip"]')?.textContent).toContain('Свойство, которого нет в поисковых метриках');
  expect(view.findAll('.comparison-item-trigger')[0]!.attributes('aria-describedby')).toBeTruthy();
  await view.get('.comparison-body').trigger('scroll');expect(document.body.querySelector('[role="tooltip"]')).toBeNull();
  await view.findAll('.comparison-item-trigger')[0]!.trigger('focus');expect(document.body.querySelector('[role="tooltip"]')).not.toBeNull();
  await view.findAll('.comparison-item-trigger')[0]!.trigger('keydown',{key:'Escape'});expect(view.emitted('close')).toBeUndefined();expect(document.body.querySelector('[role="tooltip"]')).toBeNull();
  await view.findAll('.comparison-item-trigger')[0]!.trigger('mouseenter');await view.setProps({own:{...own,title:['Новый предмет']}});expect(document.body.querySelector('[role="tooltip"]')).toBeNull();
 }finally{view.unmount();}
});
it('keeps five compact item headers in the same table as their value columns',()=>{
 const view=mount(ItemComparison,{props:{...props,primaryId:'primary',additional:[1,2,3].map(i=>({id:'extra-'+i,item:found,seller:'Продавец '+i}))}});
 try{expect(view.findAll('thead .comparison-column-header')).toHaveLength(5);expect(view.findAll('[data-metric="property.dps"] td')).toHaveLength(5);expect(view.findAll('col')).toHaveLength(6);expect(view.get('table').attributes('style')).toContain('min-width');}finally{view.unmount();}
});
