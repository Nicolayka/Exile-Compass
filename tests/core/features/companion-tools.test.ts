import {describe,it,expect} from 'vitest';
import {explainFilter,filterFacts,testFilterCondition} from '../../../src/core/features/filter-explain';
import {emotionRequirements,validEmotionInventory,instillingCatalog} from '../../../src/core/features/instilling';
import {readTribute} from '../../../src/core/features/ritual';
describe('filter explanations',()=>{
 it('respects first match, exact strings, negation and known false clauses',()=>{
  const facts={Class:'Rings',Rarity:0,ItemLevel:12};
  expect(explainFilter('Show\nClass == "Rings"\nHide\nRarity Normal',facts)).toMatchObject({state:'shown',line:1});
  expect(explainFilter('Show\nClass == "Amulets"\nUnsupported True\nHide\nRarity Normal',facts)).toMatchObject({state:'hidden',line:4,unknown:[]});
  expect(testFilterCondition('Class != "Rings"',facts)).toBe(false);
  expect(testFilterCondition('Rarity <= Magic',facts)).toBe(true);
 });
 it('does not invent missing area, import or unsupported facts',()=>{
  expect(explainFilter('Show\nAreaLevel >= 80\nHide\nRarity Normal',{Rarity:0}).state).toBe('unknown');
  expect(explainFilter('Import "external.filter"\nHide',{}).state).toBe('unknown');
  expect(explainFilter('Show\nHasExplicitMod "test"',{}).state).toBe('unknown');
  expect(explainFilter('Hide\nClass "Rings"\nImport "later.filter"',{Class:'Rings'}).state).toBe('hidden');
 });
 it('supports Continue without skipping the later visibility decision',()=>{
  expect(explainFilter('Show\nClass "Rings"\nContinue\nHide\nItemLevel < 20',{Class:'Rings',ItemLevel:10})).toMatchObject({state:'hidden',matched:[1,4]});
 });
 it('resolves Russian bases and known copied values without inventing DropLevel',()=>{
  const facts=filterFacts('Класс предмета: Кольца\nРедкость: Обычный\nЖелезное кольцо\n--------\nУровень предмета: 12\n--------\nОсквернено');
  expect(facts).toMatchObject({Class:'Rings',BaseType:'Iron Ring',Rarity:0,ItemLevel:12,Corrupted:true});
  expect(facts.DropLevel).toBeUndefined();
 });
});
describe('instilling inventory',()=>{
 it('counts repeated ingredients and clamps missing amounts',()=>{
  expect(emotionRequirements(['a','a','b'],{a:1,b:20})).toEqual([{id:'a',required:2,have:1,missing:1},{id:'b',required:1,have:20,missing:0}]);
 });
 it('validates persisted quantities and catalog integrity',()=>{
  const first=instillingCatalog.emotions[0]!.id;
  expect(validEmotionInventory({[first]:10})).toBe(true);
  for(const value of [{bad:1},{[first]:-1},{[first]:1.2},[]])expect(validEmotionInventory(value)).toBe(false);
  expect(instillingCatalog.entries.length).toBeGreaterThan(900);
  expect(new Set(instillingCatalog.entries.map(e=>e.id)).size).toBe(instillingCatalog.entries.length);
  for(const entry of instillingCatalog.entries){expect(entry.ingredients).toHaveLength(3);for(const id of entry.ingredients)expect(instillingCatalog.emotions.some(e=>e.id===id)).toBe(true);expect(entry.ru).toBeTruthy();}
 });
});
it('reads only a labelled tribute value, not level or arbitrary numbers',()=>{
 expect(readTribute(['Уровень предмета: 80','Стоимость: 1 250'])).toBe(1250);
 expect(readTribute(['2,400 Tribute'])).toBe(2400);
 expect(readTribute(['Tribute Cost: 1200'])).toBe(1200);
 expect(readTribute(['Item Level: 80','Mana Cost: 30','4/4'])).toBe(null);
});
