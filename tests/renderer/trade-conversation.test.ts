// @vitest-environment happy-dom
import { mount } from '@vue/test-utils';
import { it, expect } from 'vitest';
import TradeConversation from '../../src/renderer/TradeConversation.vue';
import { I18n } from '../../src/core/platform/i18n';
import ru from '../../locales/ru.json';
import en from '../../locales/en.json';
const messages = [{ id: 'one', direction: 'received' as const, text: '<img src=x onerror=alert(1)> wait for me', at: Date.now() }, { id: 'two', direction: 'sent' as const, text: 'Хорошо', at: Date.now() }];
it.each(['ru', 'en'] as const)('shows a compact localized disclosure with safely rendered text (%s)', language => {
  const i18n = new I18n({ ru, en }, language);
  const panel = mount(TradeConversation, { props: { messages, player: 'Buyer', language, t: key => i18n.t(key) } });
  expect(panel.get('details').attributes('open')).toBeUndefined();
  expect(panel.get('summary').text()).toContain(language === 'ru' ? 'Переписка' : 'Conversation');
  expect(panel.get('summary').text()).toContain('2');
  expect(panel.get('li.sent').text()).toContain(language === 'ru' ? 'Вы' : 'You');
  expect(panel.get('li.received').text()).toContain('Buyer');
  expect(panel.find('img').exists()).toBe(false);
  expect(panel.get('li.received p').text()).toBe(messages[0]!.text);
  expect(panel.findAll('time')).toHaveLength(2);
  panel.unmount();
});
it('does not add an empty disclosure to every request', () => {
  const panel = mount(TradeConversation, { props: { player: 'Buyer', language: 'en', t: key => key } });
  expect(panel.find('details').exists()).toBe(false);
  panel.unmount();
});
