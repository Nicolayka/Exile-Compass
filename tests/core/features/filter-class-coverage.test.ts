import {it,expect} from 'vitest';
import {lootGroups,lootGroupIds} from '../../../src/core/features/loot-filter-groups';
import {capturedFilterGroup,serializeHiddenTypes,readHiddenTypes} from '../../../src/core/features/loot-filter-hidden-types';
import {explainFilter} from '../../../src/core/features/filter-explain';
import ru from '../../../locales/ru.json';
const text=(name:string,lang:'ru'|'en')=>lang==='ru'?`Класс предмета: ${name}\nРедкость: Волшебный\nПредмет\n--------\nНеопознано`:`Item Class: ${name}\nRarity: Magic\nItem\n--------\nUnidentified`;
it('covers every equipment class and isolates its rule from every other class',()=>{
 const all=[...new Set(lootGroups.equipment)];
 for(const cls of all){
  const group=capturedFilterGroup(text(cls,'en'));expect(group,cls).not.toBeNull();
  expect(['weapons','equipment','armour','jewellery'],cls).not.toContain(group);
  for(const show of [true,false]){
   const source='# Original content\n'+(show?'Hide':'Show')+'\n';
   const output=serializeHiddenTypes([{base:'',group:group!,rarity:'Magic',minLevel:40,maxLevel:60,...(show?{show:true}:{})}],source);
   expect(readHiddenTypes(output).source).toBe(source);
   for(const other of all){
    const matches=lootGroups[group!].includes(other);
    expect(explainFilter(output,{Class:other,Rarity:1,ItemLevel:50}).state,cls+' vs '+other).toBe(matches?(show?'shown':'hidden'):(show?'hidden':'shown'));
   }
   for(const [rarity,level] of [[2,50],[1,39],[1,61]])expect(explainFilter(output,{Class:cls,Rarity:rarity!,ItemLevel:level!}).state).toBe(show?'hidden':'shown');
  }
 }
});
it('recognizes localized names of every narrow filter group',()=>{
 for(const group of lootGroupIds.filter(g=>lootGroups[g].length===1)){
  const english=lootGroups[group][0]!;
  const russian=(ru as Record<string,unknown>)['filter.group.'+group];expect(typeof russian,group).toBe('string');
  for(const [lang,name] of [['en',english],['ru',russian as string]] as const){
   const resolved=capturedFilterGroup(text(name,lang));expect(resolved,lang+': '+name).not.toBeNull();expect(lootGroups[resolved!],lang+': '+name).toContain(english);
  }
 }
});
it('recognizes all four shield classes and never treats a focus or quiver as a shield',()=>{
 for(const name of ['Ростовые щиты','Ростовой щит','Баклеры','Баклер','Гребневые щиты','Гребневой щит','Тарчи','Тарч'])expect(capturedFilterGroup(text(name,'ru')),name).toBe('shields');
 for(const name of ['Фокусы','Фокус'])expect(capturedFilterGroup(text(name,'ru')),name).toBe('foci');
 for(const name of ['Колчаны','Колчан'])expect(capturedFilterGroup(text(name,'ru')),name).toBe('quivers');
 for(const name of ['Ловушки','Ловушка'])expect(capturedFilterGroup(text(name,'ru')),name).toBe('traps');
 expect(capturedFilterGroup(text('Новый неизвестный тип','ru'))).toBeNull();
});

it('recognizes Russian crossbow names and keeps the exported rule separate from bows',()=>{
 for(const name of ['Самострел','Самострелы','Арбалет','Арбалеты']){
  const group=capturedFilterGroup(text(name,'ru'));expect(group,name).toBe('crossbows');
  const output=serializeHiddenTypes([{base:'',group:group!,rarity:''}],'Show\n');expect(output).toContain('Class == "Crossbows"');
  expect(explainFilter(output,{Class:'Crossbows'}).state).toBe('hidden');expect(explainFilter(output,{Class:'Bows'}).state).toBe('shown');
 }
});
