import { it, expect } from 'vitest';
import en from '../../../data/item-bases.en.json';
import ru from '../../../data/item-bases.ru.json';
import names from '../../../data/filter-base-names.json';
import {currentFilterBase} from '../../../src/core/features/filter-compatibility';
import { capturedFilterCandidates, capturedFilterType } from '../../../src/core/features/loot-filter-hidden-types';
const text=(name:string,language:'ru'|'en')=>language==='ru'
 ? `Класс предмета: Предметы\nРедкость: Обычный\n${name}\n--------\nУровень предмета: 50`
 : `Item Class: Items\nRarity: Normal\n${name}\n--------\nItem Level: 50`;
it('covers every player-visible English and Russian base in the bundled trade catalog',()=>{
 const missing:string[]=[];
 for(const [language,catalog] of [['ru',ru],['en',en]] as const){
  for(const name of new Set(catalog.groups.flatMap(group=>group.types))){
   if(name.startsWith('[DNT]'))continue;
   if(!capturedFilterCandidates(text(name,language)).length)missing.push(`${language}: ${name}`);
  }
 }
 expect(missing).toEqual([]);
});
it('uses only catalog-backed translations and requires a choice for ambiguous Russian names',()=>{
 const english=new Set(en.groups.flatMap(g=>g.types).map(s=>s.trim()));
 const russian=new Set(ru.groups.flatMap(g=>g.types).map(s=>s.trim()));
 const invalid:string[]=[];
 for(const entry of names.entries){
  if(!english.has(entry.en)||!russian.has(entry.ru.trim()))invalid.push(JSON.stringify(entry));
  const sample=text(entry.ru,'ru'),candidates=capturedFilterCandidates(sample);
  if(!candidates.includes(currentFilterBase(entry.en)))invalid.push(entry.ru);
  if(candidates.length>1){
   expect(capturedFilterType(sample)).toBeNull();
   expect(capturedFilterType(sample,currentFilterBase(entry.en))?.base).toBe(currentFilterBase(entry.en));
  }
 }
 expect(invalid).toEqual([]);
});
it('recognizes every equipment base inside a magic item title rather than treating affixes as the base',()=>{
 const failures:string[]=[];
 for(const group of ru.groups.filter(g=>['accessory','armour','weapon','flask','jewel'].includes(g.id))){
  for(const name of group.types){
   const bare=capturedFilterCandidates(text(name,'ru'));
   const magic=`Класс предмета: Предметы\nРедкость: Волшебный\nТестовый ${name.trim()} теста\n--------\nУровень предмета: 50`;
   if(JSON.stringify(capturedFilterCandidates(magic))!==JSON.stringify(bare))failures.push(name);
  }
 }
 expect(failures).toEqual([]);
});

it('recognizes the reported normal Chieftain Cuirass with unmet strength',()=>{
 const sample=`Класс предмета: Нательные доспехи\nРедкость: Обычный\nДоспех вождя\n--------\nБроня: 390\n--------\nТребуется: Уровень 50, 80 (unmet) Сила\n--------\nУровень предмета: 50`;
 expect(capturedFilterType(sample)).toEqual({base:'Chieftain Cuirass',rarity:'Normal'});
});
