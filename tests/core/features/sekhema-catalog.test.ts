import { expect, it } from 'vitest';
import { sekhemaCatalog, sekhemaEntry, sekhemaRoomText, sekhemaScores, validSekhemaSelection } from '../../../src/core/features/sekhema-catalog';
import { defaultEndgame, trialRoute, validEndgame, type TrialRoom } from '../../../src/core/features/endgame';
it('contains all active paired source effects with actual Russian descriptions',()=>{
  expect(new Set(sekhemaCatalog.map(e=>e.id)).size).toBe(sekhemaCatalog.length);
  for(const [category,count] of [['boon',48],['affliction',52],['pledge',18],['reward',15]] as const)expect(sekhemaCatalog.filter(e=>e.category===category)).toHaveLength(count);
  expect(sekhemaCatalog.every(e=>e.en.name&&e.ru.name&&!e.en.name.includes('UNUSED'))).toBe(true);
  expect(sekhemaRoomText(sekhemaEntry('affliction:dark-pit')!,'ru')).toEqual({name:'Накладывает на вас проклятие при входе: Тёмная яма',description:'Урон ловушек увеличивается на 100%'});
  expect(sekhemaEntry('affliction:rapid-quicksand')?.ru.description).toBe('Ловушки действуют быстрее');
  expect(sekhemaRoomText(sekhemaEntry('pledge:pledge-to-the-guileful')!,'ru').description).not.toContain('{0}');
});
it('preserves old plans and validates selections without discarding unknown future IDs',()=>{
  const room:TrialRoom={id:1,from:'0',name:'',risk:4,reward:2,blocked:false};
  expect(validEndgame({...defaultEndgame(),trialRooms:[room]})).toBe(true);
  expect(trialRoute([room],1).route).toMatchObject({risk:4,reward:2});
  expect(validEndgame({...defaultEndgame(),trialRooms:[{...room,typeId:'room:escape-trial',effects:['affliction:dark-pit','boon:future-entry']}]})).toBe(true);
  expect(validSekhemaSelection(['affliction:dark-pit','affliction:dark-pit'])).toBe(false);
  expect(validSekhemaSelection(Array(25).fill('boon:test'))).toBe(false);
  expect(validEndgame({...defaultEndgame(),trialRooms:[{...room,effects:[2]}]})).toBe(false);
  expect(trialRoute([{...room,effects:[]}],1).route).toMatchObject({risk:0,reward:0});
  expect(sekhemaScores(['affliction:dark-pit','affliction:dark-pit'])).toEqual({risk:1,reward:0});
});
