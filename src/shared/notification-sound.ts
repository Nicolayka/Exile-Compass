export const notificationSounds = ['classic', 'bell', 'chime', 'soft'] as const;
export type BuiltinNotificationSound = typeof notificationSounds[number];
export type NotificationSound = BuiltinNotificationSound|'custom';
export type NotificationSoundAsset={name:string;data:string};
export type NotificationAudio = { enabled: boolean; volume: number; preset?: NotificationSound;custom?:NotificationSoundAsset };
export const validNotificationSound = (value: unknown): value is NotificationSound =>value==='custom'||notificationSounds.includes(value as BuiltinNotificationSound);
export function validNotificationAsset(value:unknown):value is NotificationSoundAsset{if(!value||typeof value!=='object')return false;const a=value as NotificationSoundAsset;return typeof a.name==='string'&&a.name.length>0&&a.name.length<=120&&!/[\/\\\x00-\x1f]/u.test(a.name)&&typeof a.data==='string'&&a.data.length<=1333400&&/^data:audio\/(?:mpeg|wav|ogg);base64,[A-Za-z0-9+/]+={0,2}$/u.test(a.data);}
