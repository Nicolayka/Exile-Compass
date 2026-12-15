export const settingsTabs = ['general', 'overlay', 'trading', 'campaign', 'tools', 'game', 'changelog', 'about'] as const;
export type SettingsTab = typeof settingsTabs[number];
