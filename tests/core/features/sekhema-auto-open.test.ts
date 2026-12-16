import {expect,it} from 'vitest';
import {SekhemaAutoOpen,isSekhemaArea,isSekhemaMapText} from '../../../src/core/features/sekhema-auto-open';
import {defaultEndgame,validEndgame} from '../../../src/core/features/endgame';
it('recognizes full map titles without matching objectives or similarly named locations',()=>{
 expect(isSekhemaMapText(['Испытание силы'])).toBe(true);expect(isSekhemaMapText(['TEST OF WILL'])).toBe(true);
 expect(isSekhemaMapText(['Пройдите испытание силы','Планировщик испытания Сехем'])).toBe(false);
 expect(isSekhemaArea('G2_13_Underground')).toBe(true);expect(isSekhemaArea('SanctumFloor1')).toBe(true);
 expect(isSekhemaArea('g3_6_2')).toBe(false);expect(isSekhemaArea('g2_130')).toBe(false);
});
it('waits for two confirmations and opens only once across room changes and repeated map openings',()=>{
 const gate=new SekhemaAutoOpen();expect(gate.update(true,'g2_13',123)).toBe(true);
 expect(gate.sample(true,1000)).toBe(false);expect(gate.sample(true,2500)).toBe(true);
 expect(gate.sample(true,4000)).toBe(false);expect(gate.update(true,'g2_13_underground',123)).toBe(false);
 expect(gate.update(true,'g2_13',123)).toBe(true);expect(gate.sample(true,4100)).toBe(false);expect(gate.sample(true,5600)).toBe(true);
 gate.update(true,'g2_town',123);expect(gate.sample(true,5000)).toBe(false);
 expect(gate.update(true,'g2_13',123)).toBe(true);expect(gate.sample(true,6000)).toBe(false);expect(gate.sample(true,7500)).toBe(true);
});
it('rejects stale/failed samples, resets on disable and process changes and keeps older profiles valid',()=>{
 const gate=new SekhemaAutoOpen();gate.update(false,'g2_13',123);expect(gate.sample(true,0)).toBe(false);
 gate.update(true,'g2_13',123);gate.sample(true,1000);gate.sample(null,2000);expect(gate.sample(true,3000)).toBe(false);
 expect(gate.sample(true,10000)).toBe(false);const epoch=gate.epoch;gate.update(true,'g2_13',456);expect(gate.epoch).toBeGreaterThan(epoch);expect(gate.sample(true,11000)).toBe(false);
 gate.update(false,'g2_13',456);expect(gate.sample(true,13000)).toBe(false);
 expect(validEndgame(defaultEndgame())).toBe(true);expect(validEndgame({...defaultEndgame(),trialAutoOpen:true})).toBe(true);expect(validEndgame({...defaultEndgame(),trialAutoOpen:'yes'})).toBe(false);
});
