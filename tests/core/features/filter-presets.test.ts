import { expect, it } from 'vitest';
import { previewFilter } from '../../../src/core/features/filter-presets';
it('previews actual colors, alpha, sizes, conditions and hidden labels in order', () => {
  const text = `Show # first
Class == "Stackable Currency"
BaseType == "Divine Orb"
AreaLevel < 70
SetTextColor 1 2 3
Show
BaseType == "Divine Orb"
SetTextColor 255 0 0
SetBackgroundColor 255 255 255 128
SetBorderColor 0 255 0
SetFontSize 45
Hide
BaseType == "Scroll of Wisdom"`;
  const results = previewFilter(text);
  expect(results.find(sample => sample.en === 'Divine Orb')).toMatchObject({ visible: true, approximate: false, color: 'rgba(255,0,0,1)', border: 'rgba(0,255,0,1)', background: 'rgba(255,255,255,0.5019607843137255)', size: 45 });
  expect(results.find(sample => sample.en === 'Scroll of Wisdom')?.visible).toBe(false);
});
it('preserves Continue actions and marks unsupported conditions as approximate', () => {
  const results = previewFilter('Show\nBaseType == "Iron Ring"\nUnknownProperty True\nShow\nRarity Rare Unique\nSetBorderColor 12 13 14\nContinue\nShow\nBaseType == "Iron Ring"\nSetFontSize 40');
  expect(results.find(sample => sample.en === 'Iron Ring')).toMatchObject({ approximate: true, border: 'rgba(12,13,14,1)', size: 40 });
});
