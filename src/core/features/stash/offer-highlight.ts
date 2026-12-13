import type { Rect } from '../../../shared/types';
import type { Offer } from '../offers/book';
import { cellScreenRect, type StashAnchor } from './highlight';

export type TabButton = { x: number; y: number; windowWidth: number; windowHeight: number };
export function validTabButton(value: unknown): value is TabButton {
  const p = value as TabButton | undefined;
  return !!p && [p.x, p.y, p.windowWidth, p.windowHeight].every(Number.isFinite) && p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1 && p.windowWidth > 0 && p.windowHeight > 0;
}
export type StashFolder = { name: string; button?: TabButton; delayMs?: number };
export type StashTabProfile = { name: string; kind: 'normal' | 'quad'; anchor: StashAnchor; button?: TabButton; folder?: StashFolder };
export type HighlightResult = { rect: Rect | null; reason: 'ready' | 'no-window' | 'confirm-tab' | 'no-profile' | 'out-of-grid' };

export function validTabProfile(value: unknown): value is StashTabProfile {
  if (!value || typeof value !== 'object') return false;
  const profile = value as StashTabProfile;
  if (typeof profile.name !== 'string' || !profile.name.trim() || profile.name.length > 200 || /[\r\n]/.test(profile.name)) return false;
  if (profile.kind !== 'normal' && profile.kind !== 'quad') return false;
  if (profile.button !== undefined && !validTabButton(profile.button)) return false;
  if (profile.folder !== undefined) {
    const folder = profile.folder;
    if (!folder || typeof folder.name !== 'string' || !folder.name.trim() || folder.name.length > 200 || /[\r\n]/.test(folder.name)) return false;
    if (folder.button !== undefined && !validTabButton(folder.button)) return false;
    if (folder.delayMs !== undefined && (!Number.isInteger(folder.delayMs) || folder.delayMs < 100 || folder.delayMs > 2000)) return false;
  }
  const a = profile.anchor;
  if (!a || ![a.originX, a.originY, a.cellWidth, a.cellHeight].every(Number.isFinite)) return false;
  const size = profile.kind === 'quad' ? 24 : 12;
  return a.originX >= 0 && a.originY >= 0 && a.cellWidth > 0 && a.cellHeight > 0 &&
    a.originX + a.cellWidth * size <= 1.00001 && a.originY + a.cellHeight * size <= 1.00001;
}

/** Highlights the first occupied cell only: a whisper does not contain item dimensions. */
export function highlightOffer(window: Rect | null, offer: Offer, profiles: StashTabProfile[], confirmedTab: string | null): HighlightResult {
  if (!window) return { rect: null, reason: 'no-window' };
  if (confirmedTab !== offer.section) return { rect: null, reason: 'confirm-tab' };
  const profile = profiles.find(tab => tab.name === offer.section);
  if (!profile || !validTabProfile(profile)) return { rect: null, reason: 'no-profile' };
  const size = profile.kind === 'quad' ? 24 : 12;
  if (!Number.isInteger(offer.column) || !Number.isInteger(offer.row) || offer.column < 1 || offer.row < 1 || offer.column > size || offer.row > size) return { rect: null, reason: 'out-of-grid' };
  return { rect: cellScreenRect(window, profile.anchor, offer.column, offer.row), reason: 'ready' };
}
