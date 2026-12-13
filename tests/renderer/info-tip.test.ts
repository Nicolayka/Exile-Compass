// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils';
import InfoTip from '../../src/renderer/InfoTip.vue';
let view:VueWrapper|null=null;
afterEach(()=>{view?.unmount();view=null;document.body.innerHTML='';vi.useRealTimers();});
function show(){view=mount(InfoTip,{attachTo:document.body,props:{text:'Полное пояснение к поиску',label:'Справка'}});return view;}
describe('compact help popover',()=>{
 it('keeps the explanation out of layout until hover and renders it outside clipping panels',async()=>{
  const panel=show();expect(document.querySelector('[role="tooltip"]')).toBeNull();
  await panel.get('button').trigger('mouseenter');await flushPromises();
  const popup=document.querySelector<HTMLElement>('[role="tooltip"]')!;
  expect(popup.textContent).toBe('Полное пояснение к поиску');
  expect(popup.parentElement).toBe(document.body);
  expect(popup.style.visibility).toBe('visible');
  expect(panel.get('button').attributes('aria-describedby')).toBe(popup.id);
  expect(panel.get('button').attributes('aria-label')).toBe('Справка');
 });
 it('pins on click, dismisses outside or by Escape, and closes on unmount',async()=>{
  const panel=show();await panel.get('button').trigger('click');await flushPromises();
  expect(panel.get('button').attributes('aria-expanded')).toBe('true');
  document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await flushPromises();
  expect(document.querySelector('[role="tooltip"]')).toBeNull();
  await panel.get('button').trigger('click');await flushPromises();
  document.body.dispatchEvent(new Event('pointerdown',{bubbles:true}));await flushPromises();
  expect(document.querySelector('[role="tooltip"]')).toBeNull();
  await panel.get('button').trigger('focus');await flushPromises();
  expect(document.querySelector('[role="tooltip"]')).not.toBeNull();
  panel.unmount();view=null;expect(document.querySelector('[role="tooltip"]')).toBeNull();
 });
 it('allows crossing from the icon to the popup without closing it',async()=>{
  vi.useFakeTimers();const panel=show();
  await panel.get('button').trigger('mouseenter');await flushPromises();
  await panel.get('button').trigger('mouseleave');
  document.querySelector('[role="tooltip"]')!.dispatchEvent(new Event('mouseenter'));
  await vi.advanceTimersByTimeAsync(200);
  expect(document.querySelector('[role="tooltip"]')).not.toBeNull();
  document.querySelector('[role="tooltip"]')!.dispatchEvent(new Event('mouseleave'));
  await vi.advanceTimersByTimeAsync(200);
  expect(document.querySelector('[role="tooltip"]')).toBeNull();
 });
});
