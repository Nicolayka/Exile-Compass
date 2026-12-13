export const settingsTabs = ['general', 'price', 'game', 'overlay', 'stash', 'trading', 'about'] as const;
export type SettingsTab = typeof settingsTabs[number];
