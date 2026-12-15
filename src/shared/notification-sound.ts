export const notificationSounds = ['classic', 'bell', 'chime', 'soft'] as const;
export type NotificationSound = typeof notificationSounds[number];
export type NotificationAudio = { enabled: boolean; volume: number; preset?: NotificationSound };
export const validNotificationSound = (value: unknown): value is NotificationSound =>
  notificationSounds.includes(value as NotificationSound);
