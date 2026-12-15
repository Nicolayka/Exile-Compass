import type { NotificationSound } from '../shared/notification-sound';

const melodies: Record<NotificationSound, number[]> = {
  classic: [740], bell: [1047, 784], chime: [659, 831, 988], soft: [440, 554],
};
let context: AudioContext | undefined;
let generation = 0;
const active = new Set<OscillatorNode>();
export function stopNotificationSound(): void {
  generation++;
  for (const oscillator of active) { try { oscillator.stop(); } catch { /* Already ended. */ } }
  active.clear();
}
export async function playNotificationSound(volume: number, preset: NotificationSound = 'classic'): Promise<void> {
  stopNotificationSound();
  if (!Number.isFinite(volume) || volume <= 0) return;
  const token = generation;
  try {
    context ??= new AudioContext();
    await context.resume();
    if (token !== generation) return;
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
