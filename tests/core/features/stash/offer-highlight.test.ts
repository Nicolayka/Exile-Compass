import { describe, expect, it } from 'vitest';
import { highlightOffer, validTabProfile, type StashTabProfile } from '../../../../src/core/features/stash/offer-highlight';
import { OfferBook } from '../../../../src/core/features/offers/book';
import { parseTradeRequest } from '../../../../src/core/platform/client-log/trade-line';

const event = parseTradeRequest('@От кого Buyer: хочу купить у вас Шлем за 2 divine в лиге Тест (секция "Продажа"; позиция: 2 столбец, 3 ряд)')!;
const offer = new OfferBook().ingest(event, 'a', 1)!.offer;
const profile: StashTabProfile = { name: 'Продажа', kind: 'normal', anchor: { originX: 0.02, originY: 0.15, cellWidth: 0.025, cellHeight: 0.045 } };
const window = { x: 900, y: 30, width: 1920, height: 1000 };

describe('highlighting the requested item in the seller stash', () => {
  it('requires explicit confirmation of the correct open tab', () => {
    expect(highlightOffer(window, offer, [profile], null)).toMatchObject({ rect: null, reason: 'confirm-tab' });
    expect(highlightOffer(window, offer, [profile], 'Другая')).toMatchObject({ rect: null });
    expect(highlightOffer(window, offer, [profile], 'Продажа')).toEqual({ reason: 'ready', rect: { x: 986.4, y: 270, width: 48, height: 45 } });
  });
  it('uses the calibrated quad grid and follows game moves and resizing', () => {
    const quad: StashTabProfile = { ...profile, kind: 'quad', anchor: { ...profile.anchor, cellWidth: 0.0125, cellHeight: 0.0225 } };
    const request = { ...offer, column: 24, row: 24 };
    const result = highlightOffer({ x: -1600, y: 0, width: 1600, height: 900 }, request, [quad], 'Продажа');
    expect(result.reason).toBe('ready');
    expect(result.rect?.width).toBe(20);
    expect(result.rect?.x).toBeCloseTo(-1108);
  });
  it('does not invent a grid for missing, special or misconfigured tabs', () => {
    expect(highlightOffer(window, offer, [], 'Продажа').reason).toBe('no-profile');
    expect(highlightOffer(window, { ...offer, row: 13 }, [profile], 'Продажа').reason).toBe('out-of-grid');
    expect(highlightOffer(null, offer, [profile], 'Продажа').reason).toBe('no-window');
    expect(validTabProfile({ ...profile, kind: 'currency' })).toBe(false);
    expect(validTabProfile({ ...profile, anchor: { ...profile.anchor, originX: 0.99 } })).toBe(false);
    expect(validTabProfile({ ...profile, name: '' })).toBe(false);
  });
});
