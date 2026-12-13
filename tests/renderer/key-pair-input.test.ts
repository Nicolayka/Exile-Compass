// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import KeyPairInput from '../../src/renderer/KeyPairInput.vue';
const t = (key: string) => key;

describe('two-key shortcut recording', () => {
  it('records two ordinary keys in either order without requiring a modifier', async () => {
    const view = mount(KeyPairInput, { props: { modelValue: 'Shift+E', t } });
    await view.get('button').trigger('click');
    await view.get('.key-pair-capture').trigger('keydown', { code: 'KeyQ' });
    expect(view.emitted('update:modelValue')).toBeUndefined();
    await view.get('.key-pair-capture').trigger('keydown', { code: 'KeyE' });
    expect(view.emitted('update:modelValue')).toEqual([['Q+E']]);
    expect(view.find('.key-pair-capture').exists()).toBe(false);
    view.unmount();
  });
  it('ignores repeated keys and permits Shift+Space when settings use another shortcut', async () => {
    const view = mount(KeyPairInput, { props: { modelValue: 'Shift+E', t } });
    await view.get('button').trigger('click');
    await view.get('.key-pair-capture').trigger('keydown', { code: 'ShiftLeft' });
    await view.get('.key-pair-capture').trigger('keydown', { code: 'ShiftLeft', repeat: true });
    expect(view.emitted('update:modelValue')).toBeUndefined();
    await view.get('.key-pair-capture').trigger('keydown', { code: 'Space' });
    expect(view.emitted('update:modelValue')).toEqual([['Shift+Space']]);
    view.unmount();
  });
});
