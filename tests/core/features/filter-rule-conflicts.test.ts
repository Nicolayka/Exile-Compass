import {it,expect} from 'vitest';
import {filterRuleConflicts} from '../../../src/core/features/filter-rule-conflicts';
const pair=(a:string,b:string)=>filterRuleConflicts(a+'\n\n'+b).conflicts;
it('finds opposite sword rules in game order and distinguishes a valid exception',()=>{
 expect(pair('Hide\nClass == "One Hand Swords"','Show\nClass == "One Hand Swords"')[0]).toMatchObject({first:0,second:1,kind:'shadowed'});
 expect(pair('Show\nClass == "One Hand Swords"\nRarity Rare','Hide\nClass == "One Hand Swords" "Two Hand Maces"')[0]?.kind).toBe('exception');
});
it('rejects disjoint classes, rarities, levels, tiers and boolean states',()=>{
 for(const [a,b] of [['Class == "Bows"','Class == "Crossbows"'],['Rarity Normal Magic','Rarity Rare Unique'],['ItemLevel <= 50','ItemLevel >= 51'],['UnidentifiedItemTier 1','UnidentifiedItemTier 2'],['Identified True','Identified False']])expect(pair('Show\n'+a,'Hide\n'+b)).toEqual([]);
});
it('intersects repeated constraints and recognises partial overlap',()=>{
 expect(pair('Show\nItemLevel >= 20\nItemLevel <= 60','Hide\nItemLevel >= 40\nItemLevel <= 80')[0]?.kind).toBe('overlap');
 expect(pair('Show\nItemLevel >= 60\nItemLevel <= 20','Hide')).toEqual([]);
});
it('does not present Continue, unknown conditions, substrings or imports as proven shadowing',()=>{
 expect(pair('Show\nContinue','Hide')).toEqual([]);
 for(const a of ['Show\nUnknownCondition True','Show\nClass "Swords"','Import "extra.filter"\nShow'])expect(pair(a,'Hide')[0]?.kind).toBe('possible');
 expect(pair('Show\nBaseType == "Iron Ring"','Hide\nClass == "Bows"')[0]?.kind).toBe('possible');
});
it('supports focused own/base analysis and explicitly reports a capped result',()=>{
 const text='Show\nClass == "Bows"\nHide\nClass == "Bows"\nShow\nClass == "Bows"';
 expect(filterRuleConflicts(text,new Set([2])).conflicts).toHaveLength(1);
 expect(filterRuleConflicts(text,undefined,1)).toMatchObject({truncated:true,conflicts:[{first:0,second:1}]});
 expect(pair('Show\nClass == "Bows"','Show\nClass == "Bows"')).toEqual([]);
});
