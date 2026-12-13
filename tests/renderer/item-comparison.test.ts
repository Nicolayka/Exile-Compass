// @vitest-environment happy-dom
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
    expect(view.get('[data-metric="property.dps"]').text()).toContain('+12,5');
    expect(view.get('[data-metric="property.int"] .comparison-better').text()).toBe('-10');
    expect(view.get('[data-metric="property.int"]').text()).toContain('Требуемый интеллект');
    expect(view.get('[data-metric="explicit.test"]').text()).toContain('—');
    expect(view.get('footer').text()).toContain('не считается нулём');
    view.unmount();
  });
  it('filters to selected search IDs without changing the compared values',async()=>{
    const view=mount(ItemComparison,{props});
    expect(view.findAll('tbody tr')).toHaveLength(3);
    await view.get('.comparison-controls button').trigger('click');
    expect(view.findAll('tbody tr')).toHaveLength(1);
    expect(view.get('[data-metric="property.dps"]').text()).toContain('+12,5');
    expect(view.get('.comparison-controls button').attributes('aria-pressed')).toBe('true');
    view.unmount();
  });
  it('closes only by an explicit action and disables selection filtering when none is selected',async()=>{
    const view=mount(ItemComparison,{props:{...props,selected:[]}});
    expect(view.get('.comparison-controls button').attributes('disabled')).toBeDefined();
    await view.get('.comparison-header button').trigger('click');
    expect(view.emitted('close')).toHaveLength(1);
    view.unmount();
  });
});
