import {it,expect} from 'vitest';
import {gearBonusCatalog,gearBonusValue,gearBonusTotals,itemGearBonusIds,upgradeSearch} from '../../../src/core/features/gear-planner';
import {emptyCompanion,changeCompanion,validateCompanion} from '../../../src/core/features/companion';
const item=(value:number)=>`Item Class: Rings\nRarity: Rare\nExample\nIron Ring\n--------\nItem Level: 80\n--------\n{ Prefix Modifier "Example" (Tier: 1) }\n+${value} to maximum Mana`;
it('totals a chosen extra modifier, includes the removed slot and sends its actual catalog ID',()=>{
 const mana=gearBonusCatalog('en').find(e=>e.type==='explicit'&&/^\+?# to maximum Mana$/u.test(e.text))!;expect(mana).toBeDefined();
 expect(gearBonusValue(item(20),mana.id)).toBe(20);
 const s=emptyCompanion();s.gear={ring1:item(20),ring2:item(30)};s.targets=[{id:mana.id,label:mana.text,value:75}];
 expect(gearBonusTotals(s.gear,[mana.id])[mana.id]).toBe(50);
 expect(upgradeSearch(s,'ring1','ru').filters).toEqual([{id:mana.id,min:45}]);
 const ru=gearBonusCatalog('ru').find(e=>e.id===mana.id)!;expect(ru.text).toContain('маны');
});
it('handles item properties without applying their local modifiers a second time',()=>{
 const text='Item Class: Helmets\nRarity: Magic\nHat\n--------\nEnergy Shield: 80 (augmented)\n--------\nItem Level: 20\n--------\n50% increased Energy Shield';
 expect(gearBonusValue(text,'property.es')).toBe(80);
 expect(gearBonusTotals({},['missing.stat'])['missing.stat']).toBeNull();
});
it('saves an explicitly empty bonus list and preserves it when older callers save targets',()=>{
 const s=emptyCompanion();validateCompanion(s);
 const saved=changeCompanion(s,{type:'targets',targets:[],budget:s.budget,visible:[]},'id');
 expect(saved.gearBonusIds).toEqual([]);
 expect(changeCompanion(saved,{type:'targets',targets:[],budget:s.budget},'id').gearBonusIds).toEqual([]);
 expect(()=>validateCompanion({...saved,gearBonusIds:['gear.life','gear.life']})).toThrow();
 expect(()=>upgradeSearch({...s,targets:[{id:'missing.stat',label:'Old bonus',value:1}]},'ring1','en')).toThrow('gear.unknownBonus');
});
it('derives only present bonuses, excludes requirements and avoids duplicate raw resistance rows',()=>{
 const text='Item Class: Helmets\nRarity: Rare\nExample\nIron Hat\n--------\nEnergy Shield: 40\n--------\nRequires: Level 10, 30 Intelligence\n--------\nItem Level: 80\n--------\n{ Prefix Modifier "Example" (Tier: 1) }\n+20 to maximum Mana\n+25% to Fire Resistance';
 const ids=itemGearBonusIds(text),mana=gearBonusCatalog('en').find(e=>e.type==='explicit'&&/^\+?# to maximum Mana$/u.test(e.text))!;
 expect(ids).toEqual(['property.es',mana.id,'gear.fire']);
 expect(ids).not.toContain('gear.int');expect(ids).not.toContain('gear.cold');expect(ids).not.toContain('property.ilvl');
 expect(itemGearBonusIds('Item Class: Rings\nRarity: Normal\nIron Ring')).toEqual([]);
});
