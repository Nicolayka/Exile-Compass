// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils';
import OffersPanel from '../../src/renderer/OffersPanel.vue';
import { I18n, type Dictionary } from '../../src/core/platform/i18n';
import ru from '../../locales/ru.json';
import type { OverlayApi, TradeState } from '../../src/shared/ipc';
let panel: VueWrapper | null = null;
const api = { offerAction: vi.fn(), tradePlayerAction: vi.fn(), removeTradeRequest: vi.fn(), setInteractive: vi.fn(), stashArm: vi.fn() };
const translator = new I18n({ru:ru as Dictionary},'ru');
const model = (requestLanguage: 'ru' | 'en' | null = 'en'): TradeState => ({active:[{id:'one',buyer:'Покупатель',item:'Ring',amount:2,currency:'exalted',league:'Standard',section:'Trade',column:1,row:2,requestLanguage,receivedAt:Date.now(),lastReceivedAt:Date.now(),repeats:1,status:'pending'}],history:[],outgoing:[],selectedId:'one',overflow:0,revision:1,logStatus:'reading',doNotDisturb:false,sound:{enabled:false,volume:0},notify:false});
function show(state=model()) {
  panel=mount(OffersPanel,{props:{trade:state,snapshot:null,viewport:{x:0,y:0,width:1280,height:900},language:'ru',t:(key:string,vars?:Record<string,string|number>)=>translator.t(key,vars)}});
  return panel;
}
it('keeps conversations inside the matching incoming, outgoing and historical request without selecting or sending', async () => {
  const state = model();
  const conversation = [{ id: 'm1', direction: 'received' as const, text: 'I am at the portal', at: Date.now() }];
  state.active[0]!.conversation = conversation;
  state.outgoing = [{ id: 'sent', recipient: 'Seller', item: 'Ring', amount: 1, currency: 'divine', sentAt: Date.now(), conversation: [{ ...conversation[0]!, id: 'm2', text: 'Outgoing conversation' }] }];
  state.history = [{ ...state.active[0]!, id: 'history', status: 'sold', conversation: [{ ...conversation[0]!, id: 'm3', text: 'Historical conversation' }] }];
  const view = show(state);
  await view.setProps({ trade: { ...state, showTradeConversation: false } });
  expect(view.find('.trade-conversation').exists()).toBe(false);
  await view.setProps({ trade: { ...state, showTradeConversation: true } });
  expect(view.get('.offer.selected .trade-conversation').text()).toContain('I am at the portal');
  await view.get('.trade-conversation summary').trigger('click');
  expect(api.offerAction).not.toHaveBeenCalled();
  expect(api.tradePlayerAction).not.toHaveBeenCalled();
  await view.get('[data-trade-tab="outgoing"]').trigger('click');
  expect(view.get('.trade-conversation').text()).toContain('Outgoing conversation');
  expect(view.text()).not.toContain('I am at the portal');
  await view.get('[data-trade-tab="history"]').trigger('click');
  expect(view.get('.trade-conversation').text()).toContain('Historical conversation');
  await view.setProps({ trade: { ...state, showTradeConversation: false } });
  expect(view.find('.trade-conversation').exists()).toBe(false);
});
beforeEach(()=>{
  vi.clearAllMocks();
  api.offerAction.mockResolvedValue({ok:true,code:'updated'});
  api.tradePlayerAction.mockResolvedValue({ok:true,code:'sent'});
  api.removeTradeRequest.mockResolvedValue(true);
  api.setInteractive.mockResolvedValue(undefined);
  api.stashArm.mockResolvedValue({ok:true});
  window.marketRitual=api as unknown as OverlayApi;
});

it('shows only item and price in outgoing cards, with dates for older requests and actions for that recipient', async () => {
  const state = model();
  const old = Date.now() - 36 * 3600000;
  state.outgoing = [{ id: 'sent-2', recipient: 'Продавец', item: 'Скипетр', amount: 2, currency: 'divine', sentAt: old,
    tooltip: { frameType: 'Rare', width: 1, height: 1, lines: [{ kind: 'mod', text: '+40 к максимуму маны' }] } }];
  state.incomingMessages = [{ id: 'received-3', sender: 'Покупатель', item: 'Перчатки', amount: 1, currency: 'exalted', receivedAt: Date.now() }];
  state.history = [{ ...state.active[0]!, id: 'history-4', item: 'Шлем', status: 'sold' }];
  const view = show(state);
  expect(view.get('.offers-title').text()).toContain('Торговля');
  expect(view.get('.offer-message-area').text()).not.toContain('Скипетр');
  expect(view.get('.offer.selected').text()).toContain('Вкладка «Trade»');
  expect(view.get('.offer-message').text()).toContain('Перчатки · 1');
  expect(view.get('.offer-message .offer-price img').attributes('title')).toBe('Сфера возвышения (exalted)');
  expect(view.get('.offer-message .offer-time').text()).toMatch(/^\d{2}:\d{2}$/u);
  const remove = view.get('.offer.selected button[title="Удалить запрос"]');
  expect(remove.text()).toBe('🗑️ Убрать');
  await remove.trigger('click');
  await flushPromises();
  expect(api.removeTradeRequest).toHaveBeenLastCalledWith('one');
  await view.get('[data-trade-tab="history"]').trigger('click');
  expect(view.get('.offer-message-area').text()).toContain('Шлем');
  const outgoing = view.get('[data-trade-tab="outgoing"]');
  expect(outgoing.text()).toContain('📤');
  expect(outgoing.text()).toContain(translator.t('offers.outgoingTab'));
  expect(outgoing.text()).toMatch(/1$/u);
  expect(outgoing.attributes('title')).toBe('Исходящие');
  await outgoing.trigger('click');
  expect(view.get('.offer-heading strong').text()).toBe('Скипетр · 2');
  expect(view.get('.offer-price img').attributes('title')).toBe('Божественная сфера (divine)');
  const name = view.get('.offer-item-name');
  expect(name.classes()).toContain('tone-rare');
  await name.trigger('pointerenter');
  expect(document.body.querySelector('.offer-item-preview')?.textContent).toContain('+40 к максимуму маны');
  await name.trigger('pointerleave');
  expect(document.body.querySelector('.offer-item-preview')).toBeNull();
  expect(view.get('.offer-time').text()).toBe(new Intl.DateTimeFormat('ru', { dateStyle: 'short', timeStyle: 'short' }).format(old));
  await view.get('.offer button').trigger('click');
  await flushPromises();
  expect(api.tradePlayerAction).toHaveBeenCalledExactlyOnceWith('sent-2', 'locate');
  expect(view.get('[role="status"]').text()).toContain('в чате игры');
  await view.get('button[title="Перейти в убежище игрока"]').trigger('click');
  await flushPromises();
  expect(api.tradePlayerAction).toHaveBeenLastCalledWith('sent-2', 'visit');
  await view.get('button[title="Обмен"]').trigger('click');
  await flushPromises();
  expect(api.tradePlayerAction).toHaveBeenLastCalledWith('sent-2', 'trade');
  await view.get('button[title="Отправить запрос повторно"]').trigger('click');
  await flushPromises();
  expect(api.tradePlayerAction).toHaveBeenLastCalledWith('sent-2', 'repeat');
  await view.get('button[title="Спасибо"]').trigger('click');
  await flushPromises();
  expect(api.tradePlayerAction).toHaveBeenLastCalledWith('sent-2', 'thanks');
  await view.get('button[title="Попросить подождать"]').trigger('click');
  await flushPromises();
  expect(api.tradePlayerAction).toHaveBeenLastCalledWith('sent-2', 'wait');
  await view.get('button[title="Покинуть группу"]').trigger('click');
  await flushPromises();
  expect(api.tradePlayerAction).toHaveBeenLastCalledWith('sent-2', 'leave');
  await view.get('button[title="Добавить игрока в игнор в PoE 2"]').trigger('click');
  await flushPromises();
  expect(api.tradePlayerAction).toHaveBeenLastCalledWith('sent-2', 'ignore');
  await view.get('button[title="Удалить запрос"]').trigger('click');
  await flushPromises();
  expect(api.removeTradeRequest).toHaveBeenLastCalledWith('sent-2');
});

it('shows a readable empty message for each tab', async () => {
  const state = model();
  state.active = [];
  state.selectedId = null;
  const view = show(state);
  expect(view.get('.offer-empty').text()).toBe('Входящих запросов нет.');
  await view.get('[data-trade-tab="outgoing"]').trigger('click');
  expect(view.get('.offer-empty').text()).toBe('Исходящих запросов нет.');
  await view.get('[data-trade-tab="history"]').trigger('click');
  expect(view.get('.offer-empty').text()).toBe('История запросов пока пуста.');
});
afterEach(()=>{panel?.unmount();panel=null;});
describe('buyer reply language selector',()=>{
  it('shows detected English in a Russian interface and changes only the requested card',async()=>{
    const view=show();
    const auto=view.get('[data-language-mode="auto"]');
    const russian=view.get('[data-language-mode="ru"]');
    expect(auto.attributes('title')).toBe('Авто — Английский (по умолчанию)');
    await russian.trigger('click'); await flushPromises();
    expect(api.offerAction.mock.calls).toEqual([['one','reply-language','ru']]);
    const state=model();state.active[0]!.replyLanguage='ru';
    await view.setProps({trade:state});
    expect(russian.attributes('aria-pressed')).toBe('true');
    await auto.trigger('click'); await flushPromises();
    expect(api.offerAction).toHaveBeenLastCalledWith('one','reply-language','auto');
  });
  it('shows English fallback for an unknown language',()=>{
    expect(show(model(null)).get('[data-language-mode="auto"]').attributes('title')).toContain('Английский (по умолчанию)');
  });
  it('restores the saved selection if the main process rejects the change',async()=>{
    api.offerAction.mockResolvedValue({ok:false,code:'not-found'});
    const view=show(model('ru'));
    await view.get('[data-language-mode="en"]').trigger('click'); await flushPromises();
    expect(view.get('[data-language-mode="auto"]').attributes('aria-pressed')).toBe('true');
    expect(view.text()).toContain('Действие не выполнено');
  });
});

it('shows conversation-based automatic language and allows an outgoing manual override',async()=>{const state=model('ru');state.active[0]!.detectedReplyLanguage='en';const view=show(state);expect(view.get('[data-language-mode="auto"]').text()).toContain('EN');expect(view.get('[data-language-mode="auto"]').attributes('title')).toBe('Авто — Английский (по переписке)');const outgoing={...state,active:[],selectedId:null,outgoing:[{id:'sent-1',recipient:'Seller',text:'unused',item:'Ring',amount:2,currency:'exalted',sentAt:Date.now(),requestLanguage:'ru' as const,detectedReplyLanguage:'en' as const}]};await view.setProps({trade:outgoing});await view.get('[data-trade-tab="outgoing"]').trigger('click');await view.get('[data-language-mode="ru"]').trigger('click');await flushPromises();expect(api.offerAction).toHaveBeenLastCalledWith('sent-1','reply-language','ru');});
