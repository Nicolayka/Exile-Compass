import { expect, it } from 'vitest';
import { cloneLootRule, defaultLootRule, lootRuleTemplate, renderLootRule } from '../../../src/core/features/loot-filter';
import { readLootFilter, scanFilterBlocks, serializeLootFilter } from '../../../src/core/features/loot-filter-document';
function result(text: string, type: string, rarity = 'Normal') {
  return scanFilterBlocks(text).find(block => {
    const classes = block.conditions.find(line => line.startsWith('Class '));
    const expected = block.conditions.find(line => line.startsWith('Rarity '))?.slice(7);
    return !!classes?.includes('"' + type + '"') && (!expected || expected === rarity);
  })?.settings.show;
}
it('hides normal equipment while force-showing rings, belts and amulets', () => {
  const text = renderLootRule(lootRuleTemplate('hide-white-keep-jewellery'));
  for (const type of ['Rings','Belts','Amulets']) expect(result(text,type)).toBe(true);
  for (const type of ['Body Armours','Quarterstaves','Targes','Foci','Quivers']) expect(result(text,type)).toBe(false);
  for (const type of ['Stackable Currency','Skill Gems','Waystones','Jewels']) expect(result(text,type)).toBeUndefined();
  expect(result(text,'Body Armours','Magic')).toBeUndefined();
  expect(text.indexOf('Show')).toBeLessThan(text.indexOf('Hide'));
});
it('lets exceptions inherit the original filter and ignores exceptions outside the target', () => {
  const rule = lootRuleTemplate('hide-white-keep-jewellery');
  rule.showExcluded = false;
  expect(result(renderLootRule(rule),'Rings')).toBeUndefined();
  expect(result(renderLootRule(rule),'Body Armours')).toBe(false);
  rule.groups = ['weapons']; rule.showExcluded = true;
  expect(renderLootRule(rule)).not.toContain('"Rings"');
  expect(result(renderLootRule(rule),'Bows')).toBe(false);
});
it('round-trips logical multi-block rules together with existing base rules in priority order', () => {
  const grouped = lootRuleTemplate('hide-white-keep-jewellery');
  const single = { ...defaultLootRule(), base: 'Scroll of Wisdom', size: 40 };
  const source = '# Original license\nShow\nBaseType "Divine Orb"';
  const serialized = serializeLootFilter([single,grouped],source);
  const read = readLootFilter(serialized);
  expect(read.rules).toEqual([single,grouped]);
  expect(read.source).toBe(source);
  expect(serializeLootFilter(read.rules,read.source)).toBe(serialized);
  expect(readLootFilter(serialized.replace(/\n/gu,'\r\n')).rules).toEqual([single,grouped]);
  const modified = serialized.replace('Rarity Normal','Rarity Magic');
  expect(readLootFilter(modified).source).toContain('# Exile Compass group');
  const copy = cloneLootRule(grouped); copy.groups!.push('rings');
  expect(grouped.groups).toEqual(['equipment']);
});
it('rejects unknown and empty scopes and generates the other templates', () => {
  const rule = lootRuleTemplate('hide-white-weapons');
  expect(result(renderLootRule(rule),'Daggers')).toBe(false);
  expect(result(renderLootRule(lootRuleTemplate('hide-magic-keep-jewellery')),'Body Armours','Magic')).toBe(false);
  expect(result(renderLootRule(lootRuleTemplate('show-white-jewellery')),'Amulets')).toBe(true);
  expect(() => renderLootRule({ ...rule, groups: [] })).toThrow();
  expect(() => renderLootRule({ ...rule, excludedGroups: ['weapons'] })).toThrow();
  expect(() => renderLootRule({ ...rule, groups: ['arbitrary' as never] })).toThrow();
});
import {toggleExcludedGroup,excludedGroupSelected} from '../../../src/core/features/loot-filter-groups';
it('keeps multiple excluded types and preserves siblings when a parent selection is refined',()=>{
 let selected=toggleExcludedGroup([],'jewellery');expect(selected).toEqual(['rings','belts','amulets']);
 selected=toggleExcludedGroup(selected,'rings');expect(selected).toEqual(['belts','amulets']);expect(excludedGroupSelected(selected,'jewellery')).toBe(false);
 selected=toggleExcludedGroup(selected,'boots');expect(selected).toEqual(['boots','belts','amulets']);
 selected=toggleExcludedGroup(selected,'rings');expect(excludedGroupSelected(selected,'jewellery')).toBe(true);expect(selected).toContain('boots');
 selected=toggleExcludedGroup(selected,'armour');expect(excludedGroupSelected(selected,'armour')).toBe(true);
 selected=toggleExcludedGroup(selected,'shields');expect(selected).toContain('boots');expect(selected).toContain('body');expect(excludedGroupSelected(selected,'armour')).toBe(false);
});
