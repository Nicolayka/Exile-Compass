import { it, expect } from 'vitest';
import { defaultLootRule, renderLootRule } from '../../../src/core/features/loot-filter';
import { readLootFilter, serializeLootFilter } from '../../../src/core/features/loot-filter-document';
import { renderHiddenType, readHiddenTypes, serializeHiddenTypes, type HiddenItemType } from '../../../src/core/features/loot-filter-hidden-types';
import { explainFilter } from '../../../src/core/features/filter-explain';

it('round-trips multiple rarities in base and grouped rules, including nonadjacent rarities', () => {
  for (const grouped of [false,true]) {
    const rule = { ...defaultLootRule(),base:'Iron Ring',rarities:['Normal','Rare'] as Array<'Normal'|'Rare'>,show:false,...(grouped?{scope:'groups' as const,groups:['shields' as const]}:{}) };
    const source='# Original\nShow\n';
    const output=serializeLootFilter([rule],source);
    expect(renderLootRule(rule)).toContain('Rarity Normal Rare');
    expect(readLootFilter(output).rules[0]?.rarities).toEqual(['Normal','Rare']);
    expect(readLootFilter(output).source).toBe(source);
    expect(serializeLootFilter(readLootFilter(output).rules,source)).toBe(output);
  }
});
it('preserves selected rarities in sample rules and does not hide unselected rarities', () => {
  const entry:HiddenItemType={base:'Iron Ring',rarity:'',rarities:['Normal','Rare']};
  const output=serializeHiddenTypes([entry],'Show\n');
  expect(readHiddenTypes(output).hidden).toEqual([entry]);
  for(const rarity of [0,2])expect(explainFilter(output,{BaseType:'Iron Ring',Rarity:rarity}).state).toBe('hidden');
  for(const rarity of [1,3])expect(explainFilter(output,{BaseType:'Iron Ring',Rarity:rarity}).state).toBe('shown');
  expect(()=>renderHiddenType({...entry,rarities:['invalid'] as never})).toThrow();
});
