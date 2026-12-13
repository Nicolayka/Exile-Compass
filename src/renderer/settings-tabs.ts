export const settingsTabs = ['general', 'price', 'overlay', 'stash', 'trading', 'game', 'about'] as const;
export type SettingsTab = typeof settingsTabs[number];
