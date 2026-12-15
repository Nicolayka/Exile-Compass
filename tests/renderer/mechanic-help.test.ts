// @vitest-environment happy-dom
import {it,expect,afterEach} from 'vitest';
import {mount,flushPromises,type VueWrapper} from '@vue/test-utils';
import MechanicHelp from '../../src/renderer/MechanicHelp.vue';
import {tutorialClips} from '../../src/renderer/tutorials';
import ru from '../../locales/ru.json';import en from '../../locales/en.json';
let w:VueWrapper|undefined;
afterEach(()=>{w?.unmount();w=undefined;delete tutorialClips.filter;document.body.innerHTML='';});
const tr=(lang:Record<string,unknown>)=>(key:string)=>typeof lang[key]==='string'?lang[key] as string:key;
it('does not advertise a missing real recording',()=>{w=mount(MechanicHelp,{props:{topic:'filter',t:tr(ru)}});expect(w.find('button').exists()).toBe(false);});
it('shows only a recording matching the application language, outside clipping panels',async()=>{
 tutorialClips.filter={ru:{src:'/tutorials/filter-ru.webm'},en:{src:'/tutorials/filter-en.webm'}};
 w=mount(MechanicHelp,{attachTo:document.body,props:{topic:'filter',t:tr(ru)}});await w.get('button').trigger('mouseenter');await flushPromises();
 expect(document.querySelector('video')?.getAttribute('src')).toBe('/tutorials/filter-ru.webm');expect(document.querySelector('[role=tooltip]')?.parentElement).toBe(document.body);
 await w.setProps({t:tr(en)});await flushPromises();expect(document.querySelector('video')?.getAttribute('src')).toBe('/tutorials/filter-en.webm');expect(document.querySelector('[role=tooltip]')?.textContent).toContain('Loot filter setup');
 document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await flushPromises();expect(document.querySelector('video')).toBeNull();
});
it('hides help instead of displaying a recording in another language',()=>{tutorialClips.filter={ru:{src:'/tutorials/filter-ru.webm'}};w=mount(MechanicHelp,{props:{topic:'filter',t:tr(en)}});expect(w.find('button').exists()).toBe(false);});
