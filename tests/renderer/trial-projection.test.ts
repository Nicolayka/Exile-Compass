// @vitest-environment happy-dom
import { mount } from '@vue/test-utils';
import { it, expect } from 'vitest';
import TrialProjection from '../../src/renderer/TrialProjection.vue';
import TrialLive from '../../src/renderer/TrialLive.vue';
import { initialTrialLiveState } from '../../src/core/features/trial-projection';
import { interactiveRegions } from '../../src/tauri/frontend/interactive-regions';
const rooms=[{id:1,from:'0',name:'',risk:0,reward:0,blocked:false,projection:{x:.2,y:.3,aspect:2}}];
it('registers no native mouse regions and draws only captured positions',()=>{
 const w=mount(TrialProjection,{attachTo:document.body,props:{rooms,state:initialTrialLiveState(),viewport:{width:1200,height:600}}});
 expect(w.get('g').attributes('transform')).toBe('translate(240 180)');
 expect(interactiveRegions()).toEqual([]);w.unmount();
});
it('toggles projection separately from manual target, passed and avoided marks',async()=>{
 const w=mount(TrialLive,{props:{rooms,t:key=>key,projectionReady:true}});
 await w.get('.trial-projection-controls button').trigger('click');expect(w.emitted('projection')).toHaveLength(1);
 await w.get('button[title="trialLive.passed"]').trigger('click');
 expect(w.emitted('state')!.at(-1)![0]).toMatchObject({current:1,passed:[1]});
 await w.get('button[title="trialLive.avoid"]').trigger('click');
 expect(w.emitted('state')!.at(-1)![0]).toMatchObject({avoided:[1]});
 await w.setProps({projectionEnabled:true});expect(w.find('input[type="range"]').exists()).toBe(true);
 await w.setProps({projectionEnabled:false,projectionReady:false});expect(w.get('.trial-projection-controls button').attributes('disabled')).toBeDefined();w.unmount();
});
