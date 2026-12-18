import {it,expect} from 'vitest';
import {inspectCraft} from '../../../src/core/features/crafting';
import {lootGroups} from '../../../src/core/features/loot-filter-groups';
import {bundledStats,matchItemStats} from '../../../src/core/features/market-api/stat-catalog';
import {parseItemString} from '../../../src/core/features/price-check/item-parser';
import {marketCategories} from '../../../src/core/features/market-api/manual-search';
import {bundledCatalog} from '../../../src/core/features/market-api/base-catalog';
import {capturedFilterType} from '../../../src/core/features/loot-filter-hidden-types';
import ru from '../../../locales/ru.json';
it('uses the same exact equipment classes in crafting as in filtering, including new shields and weapons',()=>{
 for(const cls of lootGroups.equipment)expect(inspectCraft(`Item Class: ${cls}\nRarity: Normal\nTest Base\n--------\nItem Level: 70`)?.action,cls).toBe('craft.transmute');
 for(const group of ['traps','talismans','quarterstaves','shields','crossbows'] as const){
  const cls=ru[('filter.group.'+group) as keyof typeof ru];if(group==='shields')continue;
  if(typeof cls!=='string')throw Error('Missing class label');
  expect(inspectCraft(`Класс предмета: ${cls}\nРедкость: Обычный\nПредмет\n--------\nУровень предмета: 70`)?.action,cls).toBe('craft.transmute');
 }
 for(const cls of ['Ростовые щиты','Баклеры','Гребневые щиты','Тарчи'])expect(inspectCraft(`Класс предмета: ${cls}\nРедкость: Обычный\nПредмет\n--------\nУровень предмета: 70`)?.action,cls).toBe('craft.transmute');
 expect(inspectCraft('Item Class: Imaginary Swords\nRarity: Normal\nTest Base')?.action).toBe('craft.inspect');
});
it('uses the current fixed-value Igniferis stat instead of the removed variable-value ID',()=>{
 const catalog=bundledStats('en');expect(catalog.entries.some(e=>e.id==='explicit.stat_175767143')).toBe(false);
 const entry=catalog.entries.find(e=>e.id==='explicit.stat_2262081212')!;
 expect(entry.text).toContain('every 0.5 Life Recovery');
 const rows=matchItemStats(parseItemString('Item Class: Amulets\nRarity: Unique\nIgniferis\nCrimson Amulet\n--------\n{ Unique Modifier }\n'+entry.text));
 expect(rows.flatMap(r=>r.candidates).some(c=>c.id===entry.id)).toBe(true);
});
it('exposes the three new official shield categories and the current base names offline',()=>{
 for(const id of ['armour.towershield','armour.targe','armour.crestshield'])expect(marketCategories.some(c=>c.id===id)).toBe(true);
 for(const base of ['Sanguar Resin','Runeforged Array Buckler','Winged Dagger'])expect(bundledCatalog('en').types).toContain(base);
 expect(capturedFilterType('Класс предмета: Кинжалы\nРедкость: Обычный\nКрылатый кинжал\n--------\nУровень предмета: 60')?.base).toBe('Winged Dagger');
});
