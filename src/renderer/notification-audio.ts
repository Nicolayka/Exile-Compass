import {validNotificationAsset,type NotificationSoundAsset,type BuiltinNotificationSound,type NotificationSound } from '../shared/notification-sound';

const melodies: Record<BuiltinNotificationSound, number[]> = {
  classic: [740], bell: [1047, 784], chime: [659, 831, 988], soft: [440, 554],
};
let context: AudioContext | undefined;
let generation = 0;
const active = new Set<OscillatorNode|AudioBufferSourceNode>();
export function stopNotificationSound(): void {
  generation++;
  for (const oscillator of active) { try { oscillator.stop(); } catch { /* Already ended. */ } }
  active.clear();
}
let decoded:{data:string;buffer:AudioBuffer}|undefined;
export async function notificationSoundBuffer(asset:NotificationSoundAsset):Promise<AudioBuffer>{
 if(!validNotificationAsset(asset))throw Error('Invalid sound');if(decoded?.data===asset.data)return decoded.buffer;
 context??=new AudioContext();const source=atob(asset.data.split(',')[1]!);const bytes=Uint8Array.from(source,c=>c.charCodeAt(0));const buffer=await context.decodeAudioData(bytes.buffer);if(!Number.isFinite(buffer.duration)||buffer.duration<=0||buffer.duration>15)throw Error('Sound too long');decoded={data:asset.data,buffer};return buffer;
}
export async function playNotificationSound(volume: number, preset: NotificationSound = 'classic',custom?:NotificationSoundAsset): Promise<void> {
  stopNotificationSound();
  if (!Number.isFinite(volume) || volume <= 0) return;
  const token = generation;
  try {
    context ??= new AudioContext();
    await context.resume();
    if (token !== generation) return;
    if(preset==='custom'){
      if(!custom)return;const buffer=await notificationSoundBuffer(custom);if(token!==generation)return;
      const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;gain.gain.value=Math.min(1,volume);source.connect(gain);gain.connect(context.destination);active.add(source);source.onended=()=>{active.delete(source);source.disconnect();gain.disconnect();};source.start();return;
    }
    for (const [index, frequency] of melodies[preset].entries()) {
      const oscillator = context.createOscillator(), gain = context.createGain();
      const start = context.currentTime + index * 0.13;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(Math.min(1, volume) * 0.12, start);
      gain.gain.linearRampToValueAtTime(0, start + 0.16);
      oscillator.connect(gain); gain.connect(context.destination);
      active.add(oscillator);
      oscillator.onended = () => { active.delete(oscillator); oscillator.disconnect(); gain.disconnect(); };
      oscillator.start(start); oscillator.stop(start + 0.16);
    }
  } catch { /* Audio availability must not block settings or trade. */ }
}
