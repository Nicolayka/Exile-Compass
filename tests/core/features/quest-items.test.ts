import coverage from '../../fixtures/poe2-quest-items-coverage.json';
import {it,expect,vi} from 'vitest';import {parseItemString} from '../../../src/core/features/price-check/item-parser';import {sourceItemView} from '../../../src/core/features/price-check/source-item-view';import {questItemHint} from '../../../src/core/features/quest-items';import {runPriceCheck} from '../../../src/core/features/price-check/price-check';import {defaultSettings,mergeSettings} from '../../../src/core/platform/settings';import catalog from '../../../data/quest-items.json';
it('shows a verified location/recipient in the copied item language and never guesses an unknown destination',()=>{
 for(const entry of catalog.entries)for(const locale of ['ru','en'] as const){const name=entry.names[locale==='ru'?0:1]!;const item=parseItemString(locale==='ru'?`Класс предмета: Вещи для заданий\nРедкость: Предмет задания\n${name}\n--------`:`Item Class: Quest Items\nRarity: Quest\n${name}\n--------`);expect(questItemHint(item)?.verified,name).toBe(entry.status==='verified');expect(sourceItemView(item).questHint?.location).toBe(entry.location[locale==='ru'?0:1]);}
 const unknown=parseItemString('Item Class: Quest Items\nRarity: Quest\nUnknown Quest Item\n--------\nBring this to a named shrine.');expect(questItemHint(unknown)).toMatchObject({verified:false,action:'Bring this to a named shrine.'});expect(questItemHint(unknown)?.location).toBeUndefined();
 expect(questItemHint(parseItemString('Item Class: Rings\nRarity: Normal\nIron Ring'))).toBeUndefined();
});
it('does not send quest items to trade, whether a known hint exists or not',async()=>{
 const search=vi.fn(),listings=vi.fn();for(const name of ["Una's Lute",'Unknown Quest Item']){const result=await runPriceCheck({client:{search,listings},readClipboard:()=>`Item Class: Quest Items\nRarity: Quest\n${name}\n--------`,now:()=>1});expect(result.kind).toBe('quest-item');}expect(search).not.toHaveBeenCalled();
});
it('preserves the quest preference with old settings migration and strict booleans',()=>{expect(defaultSettings().showQuestHints).toBe(true);expect(mergeSettings({}).settings.showQuestHints).toBe(true);expect(mergeSettings({showQuestHints:false}).settings.showQuestHints).toBe(false);expect(mergeSettings({showQuestHints:'false'}).settings.showQuestHints).toBe(true);});

it('explains where to return the reported Knights Sword',()=>{const item=parseItemString('Класс предмета: Вещи для заданий\nРедкость: Предмет задания\nРыцарский меч\n--------\nОн жаждет возвращения законному владельцу.');expect(questItemHint(item)).toMatchObject({verified:true,location:'Кладбище Вечных (Акт 1)',recipient:'Могила рыцаря — статуя у могилы'});expect(questItemHint(item)?.action).toContain('Вернуть меч');});

it('covers the current quest and instance-local catalogue with explicit verification states',()=>{
 const expected=[...coverage.questItems,...coverage.instanceLocalItems].sort();
 expect(catalog.entries.map(e=>e.names[1]).sort()).toEqual(expected);
 const seen=new Map<string,string>();
 for(const entry of catalog.entries){
  expect(entry.names).toHaveLength(2);expect(entry.location).toHaveLength(2);expect(entry.action).toHaveLength(2);
  expect(entry.source).toMatch(/^https:\/\//);expect(['verified','legacy','unverified']).toContain(entry.status);
  for(const name of entry.names){expect(name.trim()).not.toBe('');const key=name.toLocaleLowerCase();if(seen.has(key))expect(seen.get(key)).toBe(entry.names[1]);seen.set(key,entry.names[1]!);}
  for(const instruction of entry.action)expect(instruction.length).toBeGreaterThan(15);
 }
});
it('shows local item usage even when its rarity is normal, without making a trade request',async()=>{
 const search=vi.fn(),listings=vi.fn();
 for(const [itemClass,rarity,name]of [['Instance Local Items','Normal','Chapel Key'],['Местные предметы области','Обычный','Малое Ядро душ']]){
  const text=(itemClass==='Instance Local Items'?'Item Class: '+itemClass+'\nRarity: '+rarity:'Класс предмета: '+itemClass+'\nРедкость: '+rarity)+'\n'+name+'\n--------';
  const item=parseItemString(text);expect(questItemHint(item)).toMatchObject({instanceLocal:true,verified:true});
  expect((await runPriceCheck({client:{search,listings},readClipboard:()=>text,now:()=>1})).kind).toBe('quest-item');
 }
 expect(search).not.toHaveBeenCalled();expect(listings).not.toHaveBeenCalled();
});
it('keeps archive and unconfirmed records distinct from verified destinations',()=>{
 for(const [name,status]of [["Yoon's Barya",'legacy'],['Empty Decanter Djinnus','unverified']]){const hint=questItemHint(parseItemString('Item Class: Quest Items\nRarity: Quest\n'+name));expect(hint).toMatchObject({status,verified:false});expect(hint?.recipient).toBeUndefined();}
 expect(questItemHint(parseItemString('Item Class: Quest Items\nRarity: Quest\nKnight’s Sword'))?.recipient).toContain('Knight');
 expect(questItemHint(parseItemString('Item Class: Wands\nRarity: Normal\nKnight’s Sword'))).toBeUndefined();
});
