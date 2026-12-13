import { describe, expect, it } from 'vitest';
import { KeyPairDetector, parseKeyPair, keyCodes, isSettingsPair } from '../../../src/core/platform/hotkeys/key-pair';
import { mergeSettings } from '../../../src/core/platform/settings';

describe('exactly two arbitrary keys', () => {
  it('accepts letters, function keys, punctuation and two modifiers but rejects one, three or duplicate keys', () => {
    for (const raw of ['Q+E', 'F2+F3', 'Comma+Period', 'Ctrl+Alt', 'Shift+E']) expect(parseKeyPair(raw)).not.toBeNull();
    for (const raw of ['E', 'Ctrl+Alt+E', 'Q+Q', 'Unknown+E']) expect(parseKeyPair(raw)).toBeNull();
    expect(isSettingsPair(parseKeyPair('Space+Shift')!)).toBe(true);
  });
  it('fires once per press, accepts reversed order and never fires for three held keys', () => {
    const detector = new KeyPairDetector(['Q', 'E']);
    expect(detector.keyDown(keyCodes.E![0]!)).toBe(false);
    expect(detector.keyDown(keyCodes.Q![0]!)).toBe(true);
    expect(detector.keyDown(keyCodes.Q![0]!)).toBe(false);
    detector.keyUp(keyCodes.Q![0]!);
    expect(detector.keyDown(keyCodes.Q![0]!)).toBe(true);
    detector.reset();
    detector.keyDown(keyCodes.Shift![0]!);
    detector.keyDown(keyCodes.Q![0]!);
    expect(detector.keyDown(keyCodes.E![0]!)).toBe(false);
  });
  it('ignores background typing and handles the right Shift key', () => {
    const detector = new KeyPairDetector(['Shift', 'E']);
    detector.keyDown(keyCodes.ShiftRight![0]!, false);
    expect(detector.keyDown(keyCodes.E![0]!, false)).toBe(false);
    expect(detector.keyDown(keyCodes.ShiftRight![0]!)).toBe(false);
    expect(detector.keyDown(keyCodes.E![0]!)).toBe(true);
  });
  it('requires both explicit Shift keys for a two-modifier physical pair', () => {
    const detector = new KeyPairDetector(['Shift', 'ShiftRight']);
    expect(detector.keyDown(keyCodes.ShiftRight![0]!)).toBe(false);
    expect(detector.keyDown(keyCodes.Shift![0]!)).toBe(true);
    detector.reset();
    const functions = new KeyPairDetector(['F2', 'F3']);
    expect(functions.keyDown(keyCodes.F2![0]!)).toBe(false);
    expect(functions.keyDown(keyCodes.F3![0]!)).toBe(true);
  });
  it('loads two-key profiles and migrates legacy three-key shortcuts', () => {
    expect(mergeSettings({ overlayHotkeys: { priceCheck: 'Q+E' } }).settings.overlayHotkeys.priceCheck).toBe('Q+E');
    expect(mergeSettings({ overlayHotkeys: { priceCheck: 'CommandOrControl+Alt+C' } }).settings.overlayHotkeys.priceCheck).toBe('Shift+E');
    expect(mergeSettings({ overlayHotkeys: { priceCheck: 'Shift+Space' } }).settings.overlayHotkeys.priceCheck).toBe('Shift+E');
    expect(mergeSettings({}).settings.overlayHotkeys.openSettings).toBe('Shift+Space');
  });
});

it('preserves a custom settings shortcut and resolves price collisions regardless of key order', () => {
  const settings = mergeSettings({ overlayHotkeys: { openSettings: 'Ctrl+F2', priceCheck: 'Shift+Space' } }).settings;
  expect(settings.overlayHotkeys.openSettings).toBe('CommandOrControl+F2');
  expect(settings.overlayHotkeys.priceCheck).toBe('Shift+Space');
  expect(mergeSettings({ overlayHotkeys: { openSettings: 'Shift+E', priceCheck: 'E+Shift' } }).settings.overlayHotkeys.priceCheck).toBe('Q+E');
});
