export const settingsTabs = ['general', 'price', 'market', 'overlay', 'stash', 'trading', 'campaign', 'game', 'changelog', 'about'] as const;
export type SettingsTab = typeof settingsTabs[number];
