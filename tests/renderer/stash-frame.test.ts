// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import StashFrameOverlay from '../../src/renderer/StashFrameOverlay.vue';
import StashFrameFields from '../../src/renderer/StashFrameFields.vue';
const anchor = { originX: .1, originY: .2, cellWidth: .025, cellHeight: .025 };
const size = { width: 1000, height: 800 };
let view: VueWrapper | null = null;
afterEach(() => { view?.unmount(); view = null; });
describe('stash frame controls', () => {
  it('shows full-grid numeric values and converts edited width into cell geometry', async () => {
    view = mount(StashFrameFields, { props: { modelValue: anchor, kind: 'normal', size, label: 'Sale', t: key => key } });
    expect((view.get('[data-frame-field="width"]').element as HTMLInputElement).value).toBe('300');
    await view.get('[data-frame-field="width"]').setValue('360');
    const result = view.emitted('update:modelValue')?.at(-1)?.[0] as typeof anchor;
    expect(result.originX).toBeCloseTo(.1); expect(result.cellWidth).toBeCloseTo(.03); expect(result.cellHeight).toBeCloseTo(.025);
  });
  it('offers a provisional frame for an uncalibrated tab without saving it automatically', async () => {
    view = mount(StashFrameFields, { props: { modelValue: { ...anchor, cellWidth: 0, cellHeight: 0 }, kind: 'quad', size, label: 'Sale', t: key => key } });
    await view.findAll('button').find(button => button.text() === 'stashFrame.edit')!.trigger('click');
    expect(view.emitted('edit')?.[0]?.[0]).toMatchObject({ originX: .05, originY: .15 });
    expect(view.emitted('update:modelValue')).toBeUndefined();
  });
  it('changes position and size as separate fixed-corner steps and applies only on request', async () => {
    window.marketRitual = { setInteractive: vi.fn() } as never;
    view = mount(StashFrameOverlay, { props: { session: { id: 1, editable: true, draft: { label: 'Sale', kind: 'normal', anchor } }, viewport: size, t: key => key } });
    const button = (text: string) => view!.findAll('button').find(button => button.text() === text)!;
    await button('→').trigger('click');
    expect((view.get('.stash-grid-frame').element as HTMLElement).style.left).toBe('105px');
    await button('2. stashFrame.size').trigger('click');
    expect(view.get('.stash-grid-handle').classes()).toContain('size');
    await view.get('.stash-grid-handle').trigger('pointerdown', { button: 0, pointerId: 1, clientX: 405, clientY: 400 });
    await view.get('.stash-grid-handle').trigger('pointermove', { pointerId: 1, clientX: 422, clientY: 387 });
    expect((view.get('.stash-grid-frame').element as HTMLElement).style.width).toBe('315px');
    expect((view.get('.stash-grid-frame').element as HTMLElement).style.top).toBe('160px');
    expect(view.emitted('finish')).toBeUndefined();
    await button('3. stashFrame.apply').trigger('click');
    const result = view.emitted('finish')?.[0]?.[0] as typeof anchor;
    expect(result.originX).toBeCloseTo(.105); expect(result.originY).toBeCloseTo(.2); expect(result.cellWidth).toBeCloseTo(.02625); expect(result.cellHeight).toBeCloseTo(.0234375);
  });
  it('draws a click-through preview without editing controls', () => {
    view = mount(StashFrameOverlay, { props: { session: { id: 2, editable: false, draft: { label: 'Quad', kind: 'quad', anchor } }, viewport: size, t: key => key } });
    expect(view.find('.stash-grid-handle').exists()).toBe(false); expect(view.find('.stash-frame-tools').exists()).toBe(false);
    expect(view.text()).toContain('24 × 24');
    expect((view.get('.stash-grid-frame').element as HTMLElement).style.width).toBe('600px');
  });
});
