// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import HotkeyInput from '../../src/renderer/HotkeyInput.vue';
it('records a shortcut without typing and offers dropdown selection', async () => {
  const view = mount(HotkeyInput, { props: { modelValue: 'Shift+Space', t: key => key } });
  expect(view.find('input').exists()).toBe(false);
  await view.findAll('select')[0]!.setValue('Ctrl');
  expect(view.emitted('update:modelValue')?.[0]).toEqual(['Ctrl+Space']);
  await view.get('button').trigger('click');
  await view.get('.key-pair-capture').trigger('keydown', { code: 'ControlLeft', ctrlKey: true });
  await view.get('.key-pair-capture').trigger('keydown', { code: 'KeyQ', ctrlKey: true, shiftKey: true });
  expect(view.emitted('update:modelValue')?.at(-1)).toEqual(['Ctrl+Shift+Q']);
  expect(view.find('.key-pair-capture').exists()).toBe(false);
  view.unmount();
});
