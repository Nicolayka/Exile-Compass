export const settingsTabs = ['general', 'price', 'market', 'overlay', 'stash', 'trading', 'campaign', 'game', 'about', 'changelog'] as const;
export type SettingsTab = typeof settingsTabs[number];
