import fs from 'node:fs';import {it,expect} from 'vitest';
import {parseItemString} from '../../../../src/core/features/price-check/item-parser';import {matchItemStats,validateSelectedStats} from '../../../../src/core/features/market-api/stat-catalog';import {buildSearchQuery} from '../../../../src/core/features/market-api/query';
it('combines the reported standalone and hybrid energy shield contributions into one searchable total',()=>{
 const item=parseItemString(fs.readFileSync('tests/fixtures/aggregate-es-ru.txt','utf8')),rows=matchItemStats(item);const shield=rows.filter(r=>r.candidates.some(c=>c.id==='explicit.stat_4015621042'));
 expect(shield).toHaveLength(1);const row=shield[0]!;expect(row.text).toBe('51% увеличение энергетического щита');expect(row.contributions?.map(c=>c.affix.tier)).toEqual([7,5]);expect(row.contributions?.map(c=>c.text)).toEqual(['34(27-42)% увеличение энергетического щита','17(14-20)% увеличение энергетического щита']);
 const filters=validateSelectedStats(rows,[{row:row.key,id:'explicit.stat_4015621042',min:51}]);const query=buildSearchQuery(item,{selectedStats:filters}).body.query;expect(query.stats?.flatMap(g=>g.filters).filter(f=>f.id==='explicit.stat_4015621042')).toEqual([{id:'explicit.stat_4015621042',value:{min:51,max:undefined},disabled:false}]);
 expect(rows.find(r=>r.text.includes('максимуму здоровья'))?.candidates[0]?.values).toEqual([15]);
});
it('adds flat armour and evasion, preserving the distinct percentage modifier',()=>{
 const rows=matchItemStats(parseItemString(fs.readFileSync('tests/fixtures/aggregate-defences-ru.txt','utf8')));expect(rows.find(r=>r.contributions&&r.text.includes('броне'))?.text).toBe('+95 к броне');expect(rows.find(r=>r.contributions&&r.text.includes('уклонению'))?.text).toBe('+88 к уклонению');expect(rows.filter(r=>r.text.includes('повышение брони и уклонения'))).toHaveLength(1);
});
it('makes every actual modifier in both reported body armours selectable',()=>{
 for(const name of ['aggregate-es-ru.txt','aggregate-defences-ru.txt']){
  const rows=matchItemStats(parseItemString(fs.readFileSync('tests/fixtures/'+name,'utf8')));
  expect(rows.filter(r=>r.affix&&!r.candidates.length).map(r=>r.text),name).toEqual([]);
 }
});
it('groups duplicate crit choices by source without mixing crafted/fractured alternatives',()=>{
 const item=parseItemString('Класс предмета: Шлемы\nРедкость: Редкий\nШлем\n--------\n{ Суффикс "теста" (Уровень: 5) }\n11(10-14)% повышение шанса критического удара');const row=matchItemStats(item).find(r=>r.text.includes('шанса критического'))!;
 expect(row.candidates.filter(c=>c.type==='explicit')).toHaveLength(1);expect(row.candidates.find(c=>c.type==='explicit')?.alternativeIds).toHaveLength(2);expect(row.candidates.filter(c=>c.type==='fractured')).toHaveLength(1);
 const explicit=row.candidates.find(c=>c.type==='explicit')!;const filters=validateSelectedStats([row],[{row:row.key,id:explicit.id,min:11}]);expect(buildSearchQuery(item,{selectedStats:filters}).body.query.stats?.[0]?.type).toBe('count');expect(()=>buildSearchQuery(item,{selectedStats:filters,statMatch:'count',minStatMatches:1})).toThrow('cannot be counted independently');
});
