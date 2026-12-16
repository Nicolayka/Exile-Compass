// @vitest-environment happy-dom
import {mount} from '@vue/test-utils';
import {h,ref} from 'vue';
import {expect,it} from 'vitest';
import TrialRoomEffects from '../../src/renderer/TrialRoomEffects.vue';
import TrialLive from '../../src/renderer/TrialLive.vue';
it('searches and adds multiple effects, prevents duplicates and removes an effect',async()=>{
 const selection=ref<string[]>([]);
 const w=mount({setup:()=>()=>h(TrialRoomEffects,{language:'ru',t:(k:string)=>k,modelValue:selection.value,'onUpdate:modelValue':v=>{selection.value=v;}})});
 await w.findAll('button').find(b=>b.text()==='sekhema.catalog.affliction')!.trigger('click');await w.get('input').setValue('Тёмная яма');
 await w.get('.trial-catalog-list button').trigger('click');expect(selection.value).toEqual(['affliction:dark-pit']);
 expect(w.get('.trial-catalog-list button').attributes('disabled')).toBeDefined();expect(w.text()).toContain('Урон ловушек увеличивается на 100%');
 await w.get('input').setValue('Быстрые зыбучие');await w.get('.trial-catalog-list button').trigger('click');expect(selection.value).toHaveLength(2);
 await w.get('.trial-effect button').trigger('click');expect(selection.value).toEqual(['affliction:rapid-quicksand']);w.unmount();
});
it('clears only the search when changing catalog tabs and retains selected effects',async()=>{
 const w=mount(TrialRoomEffects,{props:{language:'ru',t:k=>k,modelValue:['affliction:dark-pit']}});
 await w.get('input').setValue('Тёмная яма');
 await w.findAll('button').find(b=>b.text()==='sekhema.catalog.boon')!.trigger('click');
 expect((w.get('input').element as HTMLInputElement).value).toBe('');
 expect(w.findAll('.trial-catalog-list button').length).toBe(48);expect(w.text()).toContain('Тёмная яма');w.unmount();
});
it('shows localized game phrases in the live plan instead of scores',()=>{
 const w=mount(TrialLive,{props:{language:'ru',t:k=>k,rooms:[{id:1,from:'0',name:'',typeId:'room:escape-trial',effects:['affliction:dark-pit'],risk:0,reward:0,blocked:false}]}});
 expect(w.text()).toContain('Испытание побега');expect(w.text()).toContain('Накладывает на вас проклятие при входе: Тёмная яма');expect(w.text()).toContain('Урон ловушек увеличивается на 100%');w.unmount();
});
it('keeps icon actions labelled and toggles room state without mixing actions with effects',async()=>{
 const w=mount(TrialLive,{props:{language:'ru',t:k=>k,rooms:[{id:1,from:'0',name:'',risk:0,reward:0,blocked:false}]}});
 const actions=w.findAll('.trial-room-actions button');expect(actions).toHaveLength(3);
 expect(actions.map(b=>b.attributes('title'))).toEqual(['trialLive.target','trialLive.passed','trialLive.avoid']);
 expect(actions.every(b=>b.attributes('aria-label')===b.attributes('title'))).toBe(true);
 await actions[1]!.trigger('click');expect(w.get('.trial-live-row').classes()).toContain('is-current');
 await actions[2]!.trigger('click');expect(w.get('.trial-live-row').classes()).toContain('is-avoided');w.unmount();
});
