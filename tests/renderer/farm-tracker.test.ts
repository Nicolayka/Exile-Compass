// @vitest-environment happy-dom
import {mount} from '@vue/test-utils';
import {it,expect,vi} from 'vitest';
import FarmJournal from '../../src/renderer/FarmJournal.vue';
it('shows unavailable metrics honestly and filters history without sending game commands',async()=>{
 window.marketRitual={farmAction:vi.fn().mockResolvedValue(true)} as any;
 const base={area:'mapworldsbeach',level:75,startedAt:1000,durationMs:5000,deaths:1,levelUps:0,bossConfirmations:0};
 const w=mount(FarmJournal,{props:{language:'en',t:key=>key,view:{current:{...base,id:'one',activity:'atlas'},history:[{...base,id:'two',area:'expeditionlogbook',activity:'expedition'}],opacity:90,runningSince:null}}});
 expect(w.text()).toContain('farm.noData');await w.findAll('.farm-tabs button')[1]!.trigger('click');
 expect(w.findAll('tbody tr')).toHaveLength(2);await w.get('.farm-filters select').setValue('expedition');expect(w.findAll('tbody tr')).toHaveLength(1);
 expect(w.find('tbody').text()).toContain('expeditionlogbook');w.unmount();
});
