import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StashNavigator, type NavigationPort, type StashTarget } from '../../../../src/core/features/stash/navigation';
import { validTabProfile, type StashTabProfile } from '../../../../src/core/features/stash/offer-highlight';
import { mergeSettings } from '../../../../src/core/platform/settings';
import { OfferBook } from '../../../../src/core/features/offers/book';
import { parseTradeRequest } from '../../../../src/core/platform/client-log/trade-line';
const offer = new OfferBook().ingest(parseTradeRequest('@От кого Buyer: хочу купить у вас Шлем за 2 divine в лиге Тест (секция "Продажа"; позиция: 2 столбец, 3 ряд)')!, 'one', 0)!.offer;
const profile: StashTabProfile = { name: 'Продажа', kind: 'normal', anchor: { originX: .02, originY: .15, cellWidth: .025, cellHeight: .045 }, button: { x: .1, y: .1, windowWidth: 1920, windowHeight: 1000 } };
let time: number, target: StashTarget | null, held: boolean, port: NavigationPort, nav: StashNavigator;
beforeEach(() => {
  time = 0; held = false; target = { identity: 'game', bounds: { x: -1920, y: 30, width: 1920, height: 1000 } };
  port = { target: () => target, keysReleased: () => !held, click: vi.fn(() => true), now: () => time, wait: async ms => { time += ms; } };
  nav = new StashNavigator(port);
});
describe('manually armed stash navigation', () => {
  it('requires explicit confirmation and sends one calibrated click in native screen coordinates', async () => {
    expect((await nav.navigate(offer, [profile])).code).toBe('not-armed');
    expect(port.click).not.toHaveBeenCalled();
    expect(nav.arm()).toEqual({ ok: true, code: 'ready', expiresAt: 30000 });
    expect((await nav.navigate(offer, [profile])).ok).toBe(true);
    expect(port.click).toHaveBeenCalledExactlyOnceWith(target, -1728, 130);
  });
  it('rejects unknown profiles, missing buttons and wrong grid coordinates without clicking', async () => {
    nav.arm();
    expect((await nav.navigate(offer, [])).code).toBe('no-profile');
    expect((await nav.navigate(offer, [{ ...profile, button: undefined }])).code).toBe('no-profile');
    expect((await nav.navigate({ ...offer, row: 25 }, [profile])).code).toBe('out-of-grid');
    expect(port.click).not.toHaveBeenCalled();
  });
  it('expires and disarms when focus or window bounds change', async () => {
    nav.arm(); time = 30000; expect((await nav.navigate(offer, [profile])).code).toBe('not-armed');
    time = 0; nav.arm(); target = null; nav.observe();
    expect((await nav.navigate(offer, [profile])).code).toBe('not-armed');
    expect(nav.arm().code).toBe('no-game');
    expect(port.click).not.toHaveBeenCalled();
  });
  it('requires fresh confirmation after window movement and recalibration after resizing', async () => {
    nav.arm(); target!.bounds = { ...target!.bounds, x: 1 }; nav.observe();
    expect((await nav.navigate(offer, [profile])).code).toBe('not-armed');
    target!.bounds = { ...target!.bounds, width: 1600 }; nav.arm();
    expect((await nav.navigate(offer, [profile])).code).toBe('recalibrate');
    expect(port.click).not.toHaveBeenCalled();
  });
  it('waits for the initiating mouse button to be released and prevents concurrent clicks', async () => {
    nav.arm(); held = true;
    let release!: () => void;
    port.wait = () => new Promise(resolve => { release = () => { held = false; resolve(); }; });
    const pending = nav.navigate(offer, [profile]);
    expect((await nav.navigate(offer, [profile])).code).toBe('busy');
    release(); expect((await pending).ok).toBe(true);
    expect(port.click).toHaveBeenCalledTimes(1);
  });
  it('does not click when keys remain held, or after cancellation during release waiting', async () => {
    nav.arm(); held = true;
    expect((await nav.navigate(offer, [profile])).code).toBe('keys-held');
    nav.arm(); port.wait = async () => { held = false; nav.disarm(); };
    expect((await nav.navigate(offer, [profile])).code).toBe('target-changed');
    expect(port.click).not.toHaveBeenCalled();
  });
  it('cancels a request removed or changed while waiting for mouse release', async () => {
    nav.arm(); held = true;
    port.wait = async () => { held = false; };
    expect((await nav.navigate(offer, [profile], () => false)).code).toBe('target-changed');
    expect(port.click).not.toHaveBeenCalled();
  });
  it('opens the calibrated parent folder before the nested tab and remembers it within the confirmation', async () => {
    const nested = { ...profile, folder: { name: 'Трейд', button: { ...profile.button!, x: .2, y: .05 }, delayMs: 400 } };
    nav.arm();
    expect((await nav.navigate(offer, [nested])).ok).toBe(true);
    expect(vi.mocked(port.click).mock.calls.map(call => call.slice(1))).toEqual([[-1536, 80], [-1728, 130]]);
    expect(time).toBe(400);
    vi.mocked(port.click).mockClear();
    expect((await nav.navigate(offer, [nested])).ok).toBe(true);
    expect(port.click).toHaveBeenCalledTimes(1);
  });
  it('skips the folder button when the user confirms that folder is already open', async () => {
    const nested = { ...profile, folder: { name: 'Трейд', button: { ...profile.button!, x: .2 } } };
    nav.arm('Трейд'); await nav.navigate(offer, [nested]);
    expect(port.click).toHaveBeenCalledExactlyOnceWith(target, -1728, 130);
  });
  it('does not click a nested tab after focus loss during the folder delay', async () => {
    const nested = { ...profile, folder: { name: 'Трейд', button: { ...profile.button!, x: .2 } } };
    nav.arm(); port.wait = async () => { target = null; };
    expect((await nav.navigate(offer, [nested])).code).toBe('target-changed');
    expect(port.click).toHaveBeenCalledTimes(1);
  });
  it('cancels the second click if the pointer moves during the folder delay', async () => {
    const nested = { ...profile, folder: { name: 'Трейд', button: { ...profile.button!, x: .2 } } };
    let pointer = { x: 100, y: 200 }; port.cursor = () => pointer;
    port.wait = async () => { pointer = { x: 130, y: 200 }; };
    nav.arm(); expect((await nav.navigate(offer, [nested])).code).toBe('target-changed');
    expect(port.click).toHaveBeenCalledTimes(1);
  });
  it('rejects missing folder calibration and mismatched folder resolution before any click', async () => {
    nav.arm();
    expect((await nav.navigate(offer, [{ ...profile, folder: { name: 'Трейд' } }])).code).toBe('no-profile');
    expect((await nav.navigate(offer, [{ ...profile, folder: { name: 'Трейд', button: { ...profile.button!, windowWidth: 100 } } }])).code).toBe('recalibrate');
    expect(port.click).not.toHaveBeenCalled();
  });
  it('persists folder calibration and validates the optional delay', () => {
    const nested = { ...profile, folder: { name: 'Трейд', button: profile.button, delayMs: 350 } };
    expect(mergeSettings({ stashTabs: [nested] }).settings.stashTabs[0]?.folder).toEqual(nested.folder);
    expect(validTabProfile({ ...nested, folder: { ...nested.folder, delayMs: 0 } })).toBe(false);
  });
  it('clears confirmation on input failure', async () => {
    nav.arm(); vi.mocked(port.click).mockReturnValue(false);
    expect((await nav.navigate(offer, [profile])).code).toBe('input-error');
    expect((await nav.navigate(offer, [profile])).code).toBe('not-armed');
  });
  it('persists optional calibration and rejects malformed coordinates', () => {
    expect(validTabProfile(profile)).toBe(true);
    expect(validTabProfile({ ...profile, button: { ...profile.button, x: NaN } })).toBe(false);
    expect(validTabProfile({ ...profile, button: { ...profile.button, x: 1 } })).toBe(false);
    expect(mergeSettings({ stashTabs: [profile] }).settings.stashTabs[0]?.button).toEqual(profile.button);
  });
});
