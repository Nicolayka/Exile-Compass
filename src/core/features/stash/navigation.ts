import type { Point, Rect } from '../../../shared/types';
import type { Offer } from '../offers/book';
import { highlightOffer, validTabButton, type StashTabProfile } from './offer-highlight';

export type StashTarget = { identity: string; bounds: Rect };
export type NavigationResult = { ok: boolean; code: 'ready' | 'not-armed' | 'no-game' | 'no-profile' | 'out-of-grid' | 'recalibrate' | 'target-changed' | 'keys-held' | 'busy' | 'input-error'; expiresAt?: number };
export type NavigationPort = {
  cursor?: () => Point | null;
  target: () => StashTarget | null; keysReleased: () => boolean;
  click: (target: StashTarget, x: number, y: number) => boolean;
  now: () => number; wait: (ms: number) => Promise<void>;
};
const same = (a: StashTarget, b: StashTarget) => a.identity === b.identity && JSON.stringify(a.bounds) === JSON.stringify(b.bounds);
/** Manual, short-lived confirmation. No inference that a stash is open. */
export class StashNavigator {
  private session: { target: StashTarget; expiresAt: number; folder: string } | null = null;
  private busy = false;
  private generation = 0;
  constructor(private readonly port: NavigationPort) {}
  disarm(): void { this.session = null; this.generation++; }
  arm(folder = ''): NavigationResult {
    this.disarm();
    const target = this.port.target();
    if (!target) return { ok: false, code: 'no-game' };
    this.session = { target: { identity: target.identity, bounds: { ...target.bounds } }, expiresAt: this.port.now() + 30000, folder };
    return { ok: true, code: 'ready', expiresAt: this.session.expiresAt };
  }
  observe(): void {
    if (!this.session) return;
    try {
      const current = this.port.target();
      if (!current || !same(current, this.session.target) || this.port.now() >= this.session.expiresAt) this.disarm();
    } catch { this.disarm(); }
  }
  async navigate(offer: Offer, profiles: StashTabProfile[], stillValid: () => boolean = () => true): Promise<NavigationResult> {
    if (this.busy) return { ok: false, code: 'busy' };
    this.observe();
    const session = this.session;
    if (!session) return { ok: false, code: 'not-armed' };
    const profile = profiles.find(p => p.name === offer.section);
    if (!profile || !validTabButton(profile.button)) return { ok: false, code: 'no-profile' };
    const button = profile.button;
    const folder = profile.folder;
    if (folder && !validTabButton(folder.button)) return { ok: false, code: 'no-profile' };
    const buttons = folder ? [folder.button!, button] : [button];
    if (buttons.some(point => session.target.bounds.width !== point.windowWidth || session.target.bounds.height !== point.windowHeight)) return { ok: false, code: 'recalibrate' };
    const check = highlightOffer(session.target.bounds, offer, profiles, offer.section);
    if (check.reason !== 'ready') return { ok: false, code: check.reason === 'out-of-grid' ? 'out-of-grid' : 'no-profile' };
    this.busy = true;
    const generation = this.generation;
    try {
      const deadline = this.port.now() + 1200;
      while (!this.port.keysReleased() && this.port.now() < deadline) await this.port.wait(20);
      if (!this.port.keysReleased()) return { ok: false, code: 'keys-held' };
      const cursor = this.port.cursor?.();
      const route = folder && session.folder !== folder.name ? [folder.button!, button] : [button];
      if (route.length > 1 && this.port.cursor && !cursor) { this.disarm(); return { ok: false, code: 'input-error' }; }
      for (let index = 0; index < route.length; index++) {
        const target = this.port.target();
        const currentCursor = this.port.cursor?.();
        if (index > 0 && cursor && (!currentCursor || Math.hypot(currentCursor.x - cursor.x, currentCursor.y - cursor.y) > 4)) { this.disarm(); return { ok: false, code: 'target-changed' }; }
        if (!stillValid() || generation !== this.generation || !target || !same(target, session.target) || this.port.now() >= session.expiresAt) { this.disarm(); return { ok: false, code: 'target-changed' }; }
        if (!this.port.keysReleased()) { this.disarm(); return { ok: false, code: 'keys-held' }; }
        const point = route[index]!;
        const x = Math.round(target.bounds.x + target.bounds.width * point.x);
        const y = Math.round(target.bounds.y + target.bounds.height * point.y);
        if (!this.port.click(target, x, y)) { this.disarm(); return { ok: false, code: 'input-error' }; }
        if (index < route.length - 1) await this.port.wait(folder?.delayMs ?? 350);
      }
      session.folder = folder?.name ?? '';
      return { ok: true, code: 'ready', expiresAt: session.expiresAt };
    } catch { this.disarm(); return { ok: false, code: 'input-error' }; }
    finally { this.busy = false; }
  }
}
