import { it, expect } from 'vitest';
import { defaultSettings, mergeSettings } from '../../src/core/platform/settings';
it('preserves the conversation preference and migrates older settings with display enabled', () => {
  expect(defaultSettings().showTradeConversation).toBe(true);
  expect(mergeSettings({}).settings.showTradeConversation).toBe(true);
  const saved = mergeSettings({ showTradeConversation: false }).settings;
  expect(saved.showTradeConversation).toBe(false);
  expect(mergeSettings(JSON.parse(JSON.stringify(saved))).settings.showTradeConversation).toBe(false);
  expect(mergeSettings({ showTradeConversation: 'false' }).settings.showTradeConversation).toBe(true);
});
