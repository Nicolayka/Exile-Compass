// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils';
import OffersPanel from '../../src/renderer/OffersPanel.vue';
import { OfferBook } from '../../src/core/features/offers/book';
import { parseTradeRequest } from '../../src/core/platform/client-log/trade-line';
import { emptyTrade, gameSnapshot } from './settings-fixtures';
import type { OverlayApi } from '../../src/shared/ipc';
let wrapper: VueWrapper | null = null;
const api = { stashArm: vi.fn(), stashNavigate: vi.fn(), offerAction: vi.fn(), setInteractive: vi.fn() };
const event = parseTradeRequest('@От кого Buyer: хочу купить у вас Шлем за 2 divine в лиге Тест (секция "Продажа"; позиция: 2 столбец, 3 ряд)')!;
beforeEach(() => {
  vi.clearAllMocks(); api.stashArm.mockResolvedValue({ ok: true, code: 'ready', expiresAt: Date.now() + 30000 });
  api.offerAction.mockResolvedValue({ ok: true, code: 'updated' }); api.stashNavigate.mockResolvedValue({ ok: true, code: 'ready' });
  window.marketRitual = api as unknown as OverlayApi;
});
afterEach(() => { wrapper?.unmount(); wrapper = null; });
function view() {
  const book = new OfferBook(); book.ingest(event, 'one', Date.now());
  wrapper = mount(OffersPanel, { props: { trade: { ...emptyTrade(), ...book.snapshot() }, snapshot: gameSnapshot(), viewport: { x: 0, y: 0, width: 1920, height: 1080 }, language: 'ru', t: key => key } });
  return wrapper;
}
describe('stash navigation confirmation UI', () => {
  it('selects without navigation until stash is confirmed, then navigates and highlights the selected offer', async () => {
    const panel = view(); await panel.get('article').trigger('click'); await flushPromises();
    expect(api.stashNavigate).not.toHaveBeenCalled();
    await panel.get('.stash-navigation-controls button').trigger('click'); await flushPromises();
    expect(api.stashArm).toHaveBeenCalledWith(true);
    await panel.get('article').trigger('click'); await flushPromises();
    expect(api.stashNavigate).toHaveBeenCalledWith('offer-1');
    expect(panel.emitted('highlight')?.at(-1)).toEqual([{ id: 'offer-1', tab: 'Продажа' }]);
  });
  it('passes the explicitly selected open folder into stash confirmation', async () => {
    const panel = view(); const snapshot = gameSnapshot();
    snapshot.stashTabs = [{ name: 'Продажа', kind: 'normal', anchor: { originX: .02, originY: .15, cellWidth: .025, cellHeight: .045 }, folder: { name: 'Трейд' } }];
    await panel.setProps({ snapshot }); await flushPromises();
    await panel.get('.stash-navigation-controls select').setValue('Трейд'); await flushPromises();
    await panel.get('.stash-navigation-controls button').trigger('click'); await flushPromises();
    expect(api.stashArm).toHaveBeenLastCalledWith(true, 'Трейд');
    expect(api.stashNavigate).not.toHaveBeenCalled();
  });
  it('clears confirmation and highlight on focus change', async () => {
    const panel = view(); await panel.get('.stash-navigation-controls button').trigger('click'); await flushPromises();
    await panel.setProps({ snapshot: gameSnapshot() }); await flushPromises();
    expect(api.stashArm).toHaveBeenLastCalledWith(true);
    const snapshot = gameSnapshot(); snapshot.windowState.foreground = false;
    await panel.setProps({ snapshot }); await flushPromises();
    expect(api.stashArm).toHaveBeenLastCalledWith(false);
    expect(panel.emitted('highlight')?.at(-1)).toEqual([null]);
  });
  it('shows navigation failures without emitting a highlight', async () => {
    api.stashNavigate.mockResolvedValue({ ok: false, code: 'no-profile' });
    const panel = view(); await panel.get('.stash-navigation-controls button').trigger('click'); await flushPromises();
    await panel.get('article').trigger('click'); await flushPromises();
    expect(panel.text()).toContain('offers.navigate.no-profile');
    expect(panel.emitted('highlight')?.every(event => event[0] === null)).toBe(true);
  });
});
