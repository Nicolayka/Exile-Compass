import { expect, it } from 'vitest';
import { emptyCharacterStats, highlightRequirements, validCharacterStats } from '../../../../src/core/features/price-check/requirements';
import { itemTextSegments } from '../../../../src/core/features/price-check/item-text';
it('highlights only insufficient level and attributes in Russian and English', () => {
  const stats = { level: 7, strength: 10, dexterity: 20, intelligence: 11 };
  for (const text of ['Требуется: Уровень 8, Сил 12, Ловк 20, Инт 12', 'Requires: Level 8, 12 Str, 20 Dex, 12 Int']) {
    const result = highlightRequirements(itemTextSegments(text), stats);
    expect(result.filter(segment => segment.tone === 'unmet').map(segment => segment.text)).toEqual(['8', '12', '12']);
    expect(result.map(segment => segment.text).join('')).toBe(text);
  }
});
it('does not guess unknown stats and retains the game-provided unmet flag', () => {
  const result = highlightRequirements(itemTextSegments('Requires: Level 8, 12 (unmet) Int'), emptyCharacterStats());
  expect(result.filter(segment => segment.tone === 'unmet').map(segment => segment.text)).toEqual(['12']);
  expect(highlightRequirements(itemTextSegments('Requires: Level 8, 12 Int'), emptyCharacterStats()).some(segment => segment.tone === 'unmet')).toBe(false);
});
it('validates character values without treating empty and zero as the same', () => {
  expect(validCharacterStats(emptyCharacterStats())).toBe(true);
  expect(validCharacterStats({ level: 100, strength: 0, dexterity: 0, intelligence: 0 })).toBe(true);
  for (const level of [0, 101, 2.5, '8']) expect(validCharacterStats({ ...emptyCharacterStats(), level })).toBe(false);
});
