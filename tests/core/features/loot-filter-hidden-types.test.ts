import {it,expect} from 'vitest';
import {capturedFilterGroup,capturedFilterType,addHiddenType,renderHiddenType,readHiddenTypes,serializeHiddenTypes,type HiddenItemType} from '../../../src/core/features/loot-filter-hidden-types';
import {readLootFilter,serializeLootFilter} from '../../../src/core/features/loot-filter-document';
import {defaultLootRule} from '../../../src/core/features/loot-filter';
import {explainFilter} from '../../../src/core/features/filter-explain';
const item='Класс предмета: Кольца\nРедкость: Редкий\nТестовое кольцо\nЖелезное кольцо\n--------\nУровень предмета: 80';
const entry:HiddenItemType={base:'Iron Ring',rarity:'Rare'};
it('recognizes the unidentified Russian flourished longsword without needing any affix information',()=>{
 const text=`Класс предмета: Двуручные мечи
Редкость: Волшебный
Расцвеченный длинный меч
--------
Физический урон: 45-60
Шанс крит. попадания: 5.00%
Атак в секунду: 1.20
--------
Требуется: 39 Сила, 29 (unmet) Ловк
--------
Уровень предмета: 50
--------
Дарует умение: Парирование
--------
Неопознано`;
 const entry=capturedFilterType(text);
 expect(entry).toEqual({base:'Flourished Longsword',rarity:'Magic'});
 expect(capturedFilterGroup(text)).toBe('twoHandSwords');
 const output=serializeHiddenTypes([entry!],'Show\n');
 expect(explainFilter(output,{BaseType:'Flourished Longsword',Rarity:1}).state).toBe('hidden');
 expect(explainFilter(output,{BaseType:'Flourished Longsword',Rarity:2}).state).toBe('shown');
});
it('hides all shield classes and allows higher-priority rarity and level exceptions without touching the source',()=>{
 expect(capturedFilterGroup('Класс предмета: Ростовые щиты\nРедкость: Волшебный\nРостовой щит предков')).toBe('shields');
 const hide:HiddenItemType={base:'',group:'shields',rarity:''};
 const show:HiddenItemType={...hide,show:true,rarity:'Rare',minLevel:50,maxLevel:80};
 const source='Show\n';
 const entries=addHiddenType(addHiddenType([],hide),show);
 const output=serializeHiddenTypes(entries,source);
 for(const cls of ['Tower Shields','Bucklers','Crest Shields','Targes']){
  expect(explainFilter(output,{Class:cls,Rarity:1,ItemLevel:60}).state).toBe('hidden');
  expect(explainFilter(output,{Class:cls,Rarity:2,ItemLevel:60}).state).toBe('shown');
  expect(explainFilter(output,{Class:cls,Rarity:2,ItemLevel:49}).state).toBe('hidden');
 }
 expect(explainFilter(output,{Class:'Gloves',Rarity:1,ItemLevel:60}).state).toBe('shown');
 expect(readHiddenTypes(output)).toEqual({source,hidden:entries});
 expect(()=>renderHiddenType({...show,minLevel:81,maxLevel:80})).toThrow();
 expect(()=>renderHiddenType({...show,minLevel:1.5})).toThrow();
});
it('resolves a magic ancestor tower shield from its Russian name and hides only the matching base and rarity',()=>{
 const text=`Класс предмета: Ростовые щиты
Редкость: Волшебный
Крепкий Ростовой щит предков жаровни
--------
Шанс блока: 26%
Броня: 160
--------
Требуется: Уровень 50, 71 (unmet) Сила
--------
Уровень предмета: 51
--------
Дарует умение: Поднять щит
--------
{ Префикс "Крепкий" (Уровень: 11) — Здоровье }
+16(10-19) к максимуму здоровья
{ Суффикс "жаровни" (Уровень: 4) — Стихийный, Огонь, Сопротивление }
+30(26-30)% к сопротивлению огню`;
 const result=capturedFilterType(text);
 expect(result).toEqual({base:'Ancestor Tower Shield',rarity:'Magic'});
 const source='Show\n    Class "Tower Shields"\n';
 const output=serializeHiddenTypes([result!],source);
 expect(output.endsWith(source)).toBe(true);
 expect(explainFilter(output,{BaseType:'Ancestor Tower Shield',Rarity:1}).state).toBe('hidden');
 expect(explainFilter(output,{Class:'Tower Shields',BaseType:'Ancestor Tower Shield',Rarity:2}).state).toBe('shown');
 expect(explainFilter(output,{Class:'Tower Shields',BaseType:'Stone Tower Shield',Rarity:1}).state).toBe('shown');
});
it('resolves the English base and copied rarity, refusing ambiguous or arbitrary names',()=>{
 expect(capturedFilterType(item)).toEqual(entry);
 expect(capturedFilterType('Item Class: Rings\nRarity: Magic\nIron Ring\n--------\nItem Level: 80')).toEqual({...entry,rarity:'Magic'});
 expect(capturedFilterType('Item Class: Rings\nRarity: Rare\nName\nUnknown Future Base')).toBeNull();
 expect(capturedFilterType('anything')).toBeNull();
});
it('puts exact Hide ahead of any Show while leaving other types and rarities alone',()=>{
 const source='# Base license\nShow\n    BaseType "Iron Ring" "Gold Ring"\n    SetTextColor 1 2 3\n';
 const output=serializeHiddenTypes([entry],source);
 expect(output.indexOf('Hide')).toBeLessThan(output.indexOf('\nShow'));
 expect(output).toContain('BaseType == "Iron Ring"');
 expect(explainFilter(output,{BaseType:'Iron Ring',Rarity:2}).state).toBe('hidden');
 expect(explainFilter(output,{BaseType:'Gold Ring',Rarity:2}).state).toBe('shown');
 expect(explainFilter(output,{BaseType:'Iron Ring',Rarity:3}).state).toBe('shown');
 expect(output).not.toContain('Continue\n# Exile');
});
it('preserves arbitrary original content byte for byte, including imports, comments, CRLF and blank preface',()=>{
 const source='\r\n\r\n# Author license\r\nImport "other.filter" Optional\r\nShow\r\n    Class "Rings"\r\n    SetTextColor 123 200 11 150\r\n    CustomAlertSound "original.mp3" 120\r\n    Continue\r\n';
 const output=serializeHiddenTypes([entry],source);expect(output.endsWith(source)).toBe(true);
 expect(readHiddenTypes(output)).toEqual({source,hidden:[entry]});
 expect(readLootFilter(readHiddenTypes(output).source).source).toBe(source);
 expect(serializeHiddenTypes([],source)).toBe(source);
});
it('round-trips managed hides with existing custom rules and a single BOM without duplicates',()=>{
 const source='\uFEFF# Author\r\nShow\r\n    BaseType "Gold Ring"\r\n';
 const own=[{...defaultLootRule(),base:'Scroll of Wisdom'}];
 const body=serializeLootFilter(own,source),output=serializeHiddenTypes([entry],body);
 expect(output.startsWith('\uFEFF# Exile')).toBe(true);expect([...output.matchAll(/\uFEFF/gu)]).toHaveLength(1);
 const hidden=readHiddenTypes(output);const rest=readLootFilter(hidden.source);
 expect(rest.rules).toEqual(own);expect(rest.source).toBe(source);
 expect(serializeHiddenTypes(hidden.hidden,serializeLootFilter(rest.rules,rest.source))).toBe(output);
 const crlf=output.replace(/\r?\n/gu,'\r\n');expect(readHiddenTypes(crlf).hidden).toEqual([entry]);
});
it('deduplicates equivalent rules and allows explicitly hiding every rarity',()=>{
 let hidden=addHiddenType([],entry);hidden=addHiddenType(hidden,entry);expect(hidden).toHaveLength(1);
 hidden=addHiddenType(hidden,{...entry,rarity:''});expect(hidden).toEqual([{...entry,rarity:''}]);
 expect(addHiddenType(hidden,entry)).toEqual(hidden);expect(renderHiddenType(hidden[0]!)).not.toContain('Rarity');
 expect(()=>renderHiddenType({...entry,base:'Iron Ring"\nShow'})).toThrow();
});
it('does not remove changed or unknown generated blocks from imported files',()=>{
 const original=serializeHiddenTypes([entry],'# original\nShow');
 const changed=original.replace('Rarity Rare','Rarity Unique');
 expect(readHiddenTypes(changed)).toEqual({source:changed,hidden:[]});
 const future=original.replace('types v1','types v2');expect(readHiddenTypes(future)).toEqual({source:future,hidden:[]});
});

it('applies body-armour rules by type or by base name without changing the source',()=>{
 const sample='Класс предмета: Нательные доспехи\nРедкость: Волшебный\nЗдравая Куртка контрабандиста заблудшего\n--------\nУровень предмета: 51';
 expect(capturedFilterGroup(sample)).toBe('body');
 const source='# Original rules\nShow\n';
 const byType=serializeHiddenTypes([{base:'',group:'body',rarity:'Magic',minLevel:50,maxLevel:70}],source);
 expect(byType).toContain('Class == "Body Armours"');expect(byType).not.toContain('BaseType');
 for(const base of ['Smuggler Coat','Chieftain Cuirass'])expect(explainFilter(byType,{Class:'Body Armours',BaseType:base,Rarity:1,ItemLevel:51}).state).toBe('hidden');
 expect(explainFilter(byType,{Class:'Gloves',Rarity:1,ItemLevel:51}).state).toBe('shown');
 expect(explainFilter(byType,{Class:'Body Armours',Rarity:2,ItemLevel:51}).state).toBe('shown');
 const base=capturedFilterType(sample)!;expect(base).not.toBeNull();
 const byName=serializeHiddenTypes([base],source);expect(byName).toContain('BaseType ==');expect(byName).not.toContain('Class ==');
 expect(explainFilter(byName,{Class:'Body Armours',BaseType:'Chieftain Cuirass',Rarity:1,ItemLevel:51}).state).toBe('shown');
 const showType=serializeHiddenTypes([{base:'',group:'body',rarity:'Magic',show:true}], 'Hide\n');expect(explainFilter(showType,{Class:'Body Armours',Rarity:1}).state).toBe('shown');expect(explainFilter(showType,{Class:'Gloves',Rarity:1}).state).toBe('hidden');
 expect(readHiddenTypes(byType).source).toBe(source);
});
it('does not broaden a weapon type to every weapon',()=>{
 const sample='Item Class: Two Hand Swords\nRarity: Normal\nFlourished Longsword';
 const group=capturedFilterGroup(sample)!;expect(group).toBe('twoHandSwords');
 const result=serializeHiddenTypes([{base:'',group,rarity:''}],'Show\n');
 expect(explainFilter(result,{Class:'Two Hand Swords'}).state).toBe('hidden');expect(explainFilter(result,{Class:'Bows'}).state).toBe('shown');
});

it('keeps every weapon class separate in Russian and English, including singular UI names',()=>{
 const pairs=[['Одноручные булавы','Одноручная булава','One Hand Maces'],['Двуручные булавы','Двуручная булава','Two Hand Maces'],['Одноручные мечи','Одноручный меч','One Hand Swords'],['Двуручные мечи','Двуручный меч','Two Hand Swords'],['Одноручные топоры','Одноручный топор','One Hand Axes'],['Двуручные топоры','Двуручный топор','Two Hand Axes'],['Цепы','Цеп','Flails'],['Боевые посохи','Боевой посох','Quarterstaves'],['Луки','Лук','Bows'],['Арбалеты','Арбалет','Crossbows'],['Копья','Копьё','Spears'],['Кинжалы','Кинжал','Daggers'],['Жезлы','Жезл','Wands'],['Скипетры','Скипетр','Sceptres'],['Посохи','Посох','Staves'],['Талисманы','Талисман','Talismans'],['Ловушки','Ловушка','Traps'],['Удочки','Удочка','Fishing Rods']] as const;
 for(const [plural,singular,english] of pairs)for(const cls of [plural,singular,english]){
  const sample=`${cls===english?'Item Class':'Класс предмета'}: ${cls}\n${cls===english?'Rarity: Magic':'Редкость: Волшебный'}\n${cls===english?'Jade Club':'Нефритовая дубинка'}\n--------\n${cls===english?'Unidentified':'Неопознано'}`;
  const group=capturedFilterGroup(sample);expect(group,cls).not.toBeNull();expect(group,cls).not.toBe('weapons');
  const result=serializeHiddenTypes([{base:'',group:group!,rarity:''}],'Show\n');expect(result,cls).toContain('Class == "'+english+'"');
  for(const other of pairs.map(p=>p[2]))expect(explainFilter(result,{Class:other}).state,cls+' vs '+other).toBe(other===english?'hidden':'shown');
 }
 expect(capturedFilterGroup('Item Class: Weapons\nRarity: Magic\nUnknown')).toBeNull();
});
