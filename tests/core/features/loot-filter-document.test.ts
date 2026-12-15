import { expect, it } from 'vitest';
import { defaultLootRule } from '../../../src/core/features/loot-filter';
import { readLootFilter, serializeLootFilter, scanFilterBlocks, editFilterBlock } from '../../../src/core/features/loot-filter-document';
it('restores legacy editor rules and preserves the original filter and its license', () => {
  const rule = { ...defaultLootRule(), base: 'Scroll of Wisdom', size: 40, text: '#aabbcc', sound: 6, volume: 160 };
  const second = { ...defaultLootRule(), base: 'Exalted Orb', text: '#112233' };
  const source = '# NeverSink copyright\n# License: MIT\nShow\n    BaseType "Divine Orb"\n    SetFontSize 45\n';
  const exported = serializeLootFilter([rule,second],source);
  const parsed = readLootFilter(exported);
  expect(parsed.rules).toEqual([rule,second]);
  expect(parsed.source).toBe(source);
  expect(serializeLootFilter(parsed.rules,parsed.source)).toBe(exported);
  const repeated = readLootFilter(exported.replace(/\n/gu,'\r\n'));
  expect(repeated.rules).toHaveLength(2);
  expect(readLootFilter(serializeLootFilter(repeated.rules,repeated.source)).rules).toHaveLength(2);
});
it('retains unsupported blocks and global imports instead of silently rewriting them', () => {
  const own = { ...defaultLootRule(), base: 'Scroll of Wisdom' };
  const source = 'Import "Extra.filter"\n# Author license\nShow\nBaseType "Divine Orb"\nSetFontSize 45';
  expect(readLootFilter(serializeLootFilter([own],source)).source).toBe(source);
  const complex = '# Exile Compass rule 1\nShow\nBaseType == "Scroll of Wisdom"\nUnknownCondition True\nSetFontSize 40';
  expect(readLootFilter(complex)).toEqual({ rules: [], source: complex });
});
it('edits source appearance without changing shared targets, conditions or alpha', () => {
  const source = 'Show # currency group\n    Class == "Stackable Currency"\n    BaseType == "Scroll of Wisdom" "Transmutation Shard"\n    AreaLevel <= 65\n    SetTextColor 10 20 30 128 # text note\n    SetFontSize 35\n    PlayAlertSound 2 90\n    PlayEffect Yellow\n# Next group\nHide\nBaseType "Gold"';
  const block = scanFilterBlocks(source)[0]!;
  const edited = editFilterBlock(block,{ ...block.settings, text: '#ff0000', size: 42, sound: 7, volume: 120 });
  expect(edited).toContain('BaseType == "Scroll of Wisdom" "Transmutation Shard"');
  expect(edited).toContain('AreaLevel <= 65');
  expect(edited).toContain('SetTextColor 255 0 0 128 # text note');
  expect(edited).toContain('SetFontSize 42');
  expect(edited).toContain('PlayAlertSound 7 120');
  expect(edited).toContain('PlayEffect Yellow');
  expect(edited.match(/SetFontSize/gu)).toHaveLength(1);
  const file = source.slice(0,block.start) + edited + source.slice(block.end);
  expect(file).toContain('# Next group\nHide\nBaseType "Gold"');
});
it('retains a custom optional sound and its fallback when only volume changes', () => {
  const block = scanFilterBlocks('Show\nBaseType "Gold"\nPlayAlertSound 2 50\nCustomAlertSoundOptional "sounds/coin.mp3" 80')[0]!;
  const edited = editFilterBlock(block,{ ...block.settings, volume: 120 });
  expect(edited).toContain('PlayAlertSound 2 50');
  expect(edited).toContain('CustomAlertSoundOptional "sounds/coin.mp3" 120');
});
