import {it,expect} from 'vitest';
import {copiedUnidentifiedTier} from '../../../src/core/features/filter-unidentified-tier';
import {addHiddenType,renderHiddenType,serializeHiddenTypes,readHiddenTypes,type HiddenItemType} from '../../../src/core/features/loot-filter-hidden-types';
import {filterFacts,explainFilter} from '../../../src/core/features/filter-explain';
import {defaultLootRule,renderLootRule} from '../../../src/core/features/loot-filter';
import {serializeLootFilter,readLootFilter} from '../../../src/core/features/loot-filter-document';
import {previewFilter} from '../../../src/core/features/filter-presets';
const sample=`Класс предмета: Копья
Редкость: Волшебный
Крестообразное копьё
--------
Физический урон: 26-53
Шанс крит. попадания: 5.00%
Атак в секунду: 1.55
--------
Требуется: 26 Сила, 63 (unmet) Ловк
--------
Уровень предмета: 51
--------
{ Собственное свойство }
Предотвращает +7(3-7)% урона от отклоненных ударов
--------
Дарует умение: Бросок копья
--------
Неопознано (2 уровень)`;
it('extracts the reported tier separately from ilvl and modifier tiers',()=>{
 expect(copiedUnidentifiedTier(sample)).toBe(2);expect(filterFacts(sample)).toMatchObject({ItemLevel:51,UnidentifiedItemTier:2,Identified:false,Class:'Spears'});
 expect(copiedUnidentifiedTier(sample.replace('Неопознано (2 уровень)','Неопознано'))).toBeNull();
 expect(copiedUnidentifiedTier('Item Level: 51\n{ Prefix Modifier "X" (Tier: 2) }')).toBeNull();
 for(let n=1;n<=5;n++)expect(copiedUnidentifiedTier('Unidentified (Tier '+n+')')).toBe(n);
});
it('matches only the chosen unidentified tier for Show and Hide, retaining rarity and ilvl',()=>{
 for(let tier=1;tier<=5;tier++)for(const show of [true,false]){
  const entry:HiddenItemType={base:'',group:'spears',rarity:'Magic',unidentifiedTier:tier,minLevel:50,maxLevel:60,...(show?{show:true}:{})};
  const source='# Original\n'+(show?'Hide':'Show')+'\n',output=serializeHiddenTypes([entry],source);
  expect(output).toContain('Identified False\n    UnidentifiedItemTier == '+tier);expect(readHiddenTypes(output)).toEqual({source,hidden:[entry]});
  for(let actual=1;actual<=5;actual++)expect(explainFilter(output,{...filterFacts(sample),UnidentifiedItemTier:actual}).state).toBe(actual===tier?(show?'shown':'hidden'):(show?'hidden':'shown'));
  expect(explainFilter(output,{...filterFacts(sample),Identified:true,UnidentifiedItemTier:tier}).state).toBe(show?'hidden':'shown');
 }
});
it('keeps tier-specific rules distinct and allows a tier-specific Show exception above a general Hide',()=>{
 const base:HiddenItemType={base:'',group:'spears',rarity:''};
 let rules=addHiddenType([],base);rules=addHiddenType(rules,{...base,unidentifiedTier:2,show:true});rules=addHiddenType(rules,{...base,unidentifiedTier:3,show:true});expect(rules).toHaveLength(3);
 const output=serializeHiddenTypes(rules,'Show\n');expect(explainFilter(output,{...filterFacts(sample),UnidentifiedItemTier:1}).state).toBe('hidden');expect(explainFilter(output,filterFacts(sample)).state).toBe('shown');
 expect(()=>renderHiddenType({...base,unidentifiedTier:0})).toThrow();expect(()=>renderHiddenType({...base,unidentifiedTier:2.5})).toThrow();
});
it('restores a tier condition in ordinary base and group rules, and previews the tiered sample',()=>{
 for(const scope of ['base','groups'] as const){
  const rule={...defaultLootRule(),base:'Crossblade Spear',scope,groups:['spears' as const],unidentifiedTier:2};
  const text=serializeLootFilter([rule],'# Original\nShow\n');expect(readLootFilter(text).rules[0]).toMatchObject({unidentifiedTier:2});expect(readLootFilter(text).source).toBe('# Original\nShow\n');
  expect(renderLootRule(rule)).toContain('UnidentifiedItemTier == 2');
 }
 expect(previewFilter('Hide\n    Class == "Spears"\n    Identified False\n    UnidentifiedItemTier == 2').find(item=>item.en==='Crossblade Spear')?.visible).toBe(false);
});
