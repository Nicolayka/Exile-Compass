import {parseItemString} from '../../src/core/features/price-check/item-parser';
import {sourceItemView} from '../../src/core/features/price-check/source-item-view';
import {version as sourceVersion} from '../../package.json';
import HotkeyInput from '../../src/renderer/HotkeyInput.vue';
// @vitest-environment happy-dom
import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils';
import SettingsView from '../../src/renderer/SettingsView.vue';
import App from '../../src/renderer/App.vue';
import KeyPairInput from '../../src/renderer/KeyPairInput.vue';
import type { OverlayApi, PriceCheckView, StashFrameView } from '../../src/shared/ipc';
import { settingsModel, gameSnapshot, emptyTrade } from './settings-fixtures';
import { playNotificationSound } from '../../src/renderer/notification-audio';
vi.mock('../../src/renderer/notification-audio', () => ({ playNotificationSound: vi.fn(), stopNotificationSound: vi.fn() }));

let wrapper: VueWrapper | null = null;
let frameHandler: ((value: StashFrameView | null) => void) | null = null;
let clearHandler: (() => void) | null = null;
let priceHandler: ((value: PriceCheckView) => void) | null = null;
const api = {
  openModule: vi.fn(),
  openSupport: vi.fn(),
  whisperPrice: vi.fn(), leagues: vi.fn(),
  refinePrice: vi.fn(), setPricePanelBounds: vi.fn(), setPriceInputFocus: vi.fn(), closePrice: vi.fn(),
  browsePrice: vi.fn(),
  previewStashFrame: vi.fn(), editStashFrame: vi.fn(), finishStashFrame: vi.fn(), onStashFrame: vi.fn(),
  settings: vi.fn(), snapshot: vi.fn(), offers: vi.fn(), updateSettings: vi.fn(), pickGameDir: vi.fn(),
  onOffersUpdate: vi.fn(), onSnapshotUpdate: vi.fn(), onGameWindowUpdate: vi.fn(), onShowOffers: vi.fn(),
  onPriceClear: vi.fn(), onDemoCard: vi.fn(), onPriceResult: vi.fn(), setContentVisible: vi.fn(), setInteractive: vi.fn(),
  baseCatalogs: vi.fn(), stashCapture: vi.fn(), showOffers: vi.fn(), setPanelPosition: vi.fn(),
  showMarketSearch: vi.fn(), onShowMarketSearch: vi.fn(), setMarketInputFocus: vi.fn(),
  onModuleShortcut: vi.fn(),
  markChangelogSeen: vi.fn().mockResolvedValue(undefined),
  marketCatalog: vi.fn(), runMarketSearch: vi.fn(),
};
beforeEach(() => {
  vi.clearAllMocks(); priceHandler = null; clearHandler = null;
  frameHandler = null; api.onStashFrame.mockImplementation(handler => { frameHandler = handler; });
  api.previewStashFrame.mockResolvedValue(undefined);
  api.editStashFrame.mockResolvedValue(null);
  api.onPriceClear.mockImplementation(handler => { clearHandler = handler; });
  api.baseCatalogs.mockResolvedValue([{ locale: 'ru', count: 3503, updatedAt: 1797120000000 }]);
  api.settings.mockResolvedValue(settingsModel()); api.snapshot.mockResolvedValue(gameSnapshot());
  api.offers.mockResolvedValue(emptyTrade()); api.updateSettings.mockResolvedValue(settingsModel());
  api.setContentVisible.mockResolvedValue(undefined); api.setInteractive.mockResolvedValue(undefined);
  api.onPriceResult.mockImplementation(handler => { priceHandler = handler; });
  window.marketRitual = api as unknown as OverlayApi;
});
afterEach(() => { wrapper?.unmount(); wrapper = null; vi.useRealTimers(); vi.unstubAllGlobals(); document.body.innerHTML = ''; });
async function settings() { wrapper = mount(SettingsView); await flushPromises(); return wrapper; }
it('saves the trade conversation visibility preference', async () => {
  const view = await settings();
  await view.get('#settings-tab-trading').trigger('click');
  const toggle = view.get('input[name="showTradeConversation"]');
  expect((toggle.element as HTMLInputElement).checked).toBe(true);
  await toggle.setValue(false);
  await view.get('.settings-footer button').trigger('click');
  await flushPromises();
  expect(api.updateSettings).toHaveBeenLastCalledWith(expect.objectContaining({ showTradeConversation: false }));
});
it('puts quick menu and layouts above their relevant settings and links them to shortcut editing',async()=>{
 const view=await settings();
 const quick=view.get('[data-module-launch="quick"]');
 expect(quick.element.parentElement?.firstElementChild).toBe(quick.element);
 expect(quick.element.closest('section')?.querySelector('h2')?.textContent).not.toContain('Язык');
 await quick.get('button').trigger('click');expect(api.openModule).toHaveBeenLastCalledWith('quick');
 await view.get('#settings-tab-overlay').trigger('click');
 const layouts=view.get('[data-module-launch="layouts"]');
 expect(layouts.element.parentElement?.firstElementChild).toBe(layouts.element);
 await layouts.get('button').trigger('click');expect(api.openModule).toHaveBeenLastCalledWith('layouts');
 await layouts.findAll('button')[1]!.trigger('click');
 expect(view.get('#settings-tab-general').attributes('aria-selected')).toBe('true');
 expect(view.findAll('[data-shortcut]').slice(0,2).map(node=>node.attributes('data-shortcut'))).toEqual(['quick','layouts']);
});
it('previews the selected notification sound and volume before saving both settings', async () => {
  const view = await settings();
  await view.get('#settings-tab-trading').trigger('click');
  const preset = view.findAll('select').find(node => node.find('option[value="chime"]').exists())!;
  await preset.setValue('chime');
  expect(playNotificationSound).toHaveBeenLastCalledWith(0.6, 'chime');
  await view.get('input[type="range"][max="1"]').setValue('0.25');
  expect(playNotificationSound).toHaveBeenLastCalledWith(0.25, 'chime');
  expect(view.text()).toContain('25%');
  expect(api.updateSettings).not.toHaveBeenCalled();
  await view.get('.settings-footer button').trigger('click');
  await flushPromises();
  expect(api.updateSettings).toHaveBeenCalledWith(expect.objectContaining({ sound: { enabled: true, volume: 0.25, preset: 'chime' } }));
});

describe('vertical settings pages', () => {
  it('switches fixed subtabs in Tools, Campaign and Price without losing input', async () => {
    const view = await settings();
    await view.get('#settings-tab-tools').trigger('click');
    expect(view.findAll('.settings-subtabs button').map(button => button.text())).toEqual(['Помощник крафта', 'Инстилляция', 'Фильтр добычи', 'План экипировки', 'Поиск по тайнику']);
    await view.get('.settings-subtabs button:nth-child(3)').trigger('click');
    expect(view.get('.filter-editor').isVisible()).toBe(true);
    expect((view.get('.craft-tool').element.parentElement as HTMLElement).style.display).toBe('none');
    await view.get('#settings-tab-campaign').trigger('click');
    expect(view.findAll('.settings-subtabs button').map(button => button.text())).toEqual(['Кампания', 'Дневник фарма', 'Эндгейм']);
    await view.get('.settings-subtabs button:last-child').trigger('click');
    expect(view.get('[aria-labelledby="campaign-group-endgame"]').isVisible()).toBe(true);
    expect((view.get('[aria-labelledby="campaign-group-campaign"]').element as HTMLElement).style.display).toBe('none');
    await view.get('#settings-tab-trading').trigger('click'); await view.get('[data-subtab="price"]').trigger('click');
    await view.get('input[max="10"]').setValue('6');
    await view.get('.settings-price-subtabs button:last-child').trigger('click');
    await view.get('.settings-price-subtabs button:first-child').trigger('click');
    expect((view.get('input[max="10"]').element as HTMLInputElement).value).toBe('6');
  });
  it('saves module shortcuts in General and starts price and stash groups collapsed', async () => {
    const view = await settings();
    expect(view.findAll('.settings-subtabs button').map(button => button.text())).toEqual(['Приложение', 'Игра и файлы', 'Горячие клавиши']);
    await view.get('.settings-subtabs button:last-child').trigger('click');
    const crafting = view.get('[data-shortcut="crafting"]');
    const keys = crafting.findAll('select');
    await keys[0]!.setValue('Alt'); await keys[1]!.setValue('F6');
    await view.get('[data-shortcut="atlas"] > button').trigger('click');
    await view.get('.settings-footer button').trigger('click'); await flushPromises();
    expect(api.updateSettings).toHaveBeenLastCalledWith(expect.objectContaining({ moduleHotkeys: expect.objectContaining({ crafting: 'Alt+F6', atlas: '' }) }));
    await view.get('#settings-tab-trading').trigger('click'); await view.get('[data-subtab="price"]').trigger('click');
    expect(view.findAll('#settings-panel-price > section > details').every(details => !(details.element as HTMLDetailsElement).open)).toBe(true);
    await view.get('#settings-tab-trading').trigger('click'); await view.get('.settings-subtabs button:last-child').trigger('click');
    await view.findAll('button').find(button => button.text() === 'Добавить вкладку')!.trigger('click');
    expect((view.get('.stash-profile').element as HTMLDetailsElement).open).toBe(false);
    api.onModuleShortcut.mock.calls[0]![0]('filter');
    await flushPromises();
    expect(view.get('#settings-tab-tools').attributes('aria-selected')).toBe('true');
    expect(view.get('[data-module-section="filter"]').isVisible()).toBe(true);
    api.onModuleShortcut.mock.calls[0]![0]('stash'); await flushPromises();
    expect(view.get('#settings-tab-trading').attributes('aria-selected')).toBe('true');
    expect(view.find('#settings-tab-stash').exists()).toBe(false);
    expect(view.get('.settings-subtabs button:last-child').attributes('aria-selected')).toBe('true');
  });
  it('saves edited trade messages and can restore defaults', async () => {
    const view = await settings();
    await view.get('#settings-tab-trading').trigger('click');
    const thanks = view.get('[data-trade-reply="thanks-ru"]');
    expect((thanks.element as HTMLInputElement).value).toBe('Спасибо за сделку!');
    await thanks.setValue('Благодарю за {item}!');
    await view.get('.settings-footer button').trigger('click');
    await flushPromises();
    expect(api.updateSettings).toHaveBeenLastCalledWith(expect.objectContaining({
      replyTexts: expect.objectContaining({ thanks: { ru: 'Благодарю за {item}!', en: 'Thanks for the trade!' } }),
    }));
    await view.get('.trade-replies-reset').trigger('click');
    expect((thanks.element as HTMLInputElement).value).toBe('Спасибо за сделку!');
  });
  it('opens the search panel from settings', async () => {
    const view = await settings();
    await view.get('.settings-subtabs button:last-child').trigger('click');
    const marketKeys = view.findAll('.settings-shortcuts > details')[2]!;
    expect(marketKeys.get('.hotkey-input output').text()).toBe('Shift + R');
    await marketKeys.get('.hotkey-input button').trigger('click');
    await view.get('.key-pair-capture').trigger('keydown', { code: 'KeyT', shiftKey: true });
    await view.get('.settings-footer button').trigger('click');
    expect(api.updateSettings).toHaveBeenCalledWith(expect.objectContaining({ openMarketHotkey: 'Shift+T' }));
    await view.get('#settings-tab-trading').trigger('click'); await view.get('[data-subtab="market"]').trigger('click');
    await view.get('.market-open').trigger('click');
    expect(api.showMarketSearch).toHaveBeenCalledOnce();
  });
  it('restores and saves both dimensions of the market panel', async () => {
    const observed = new Map<Element, () => void>();
    vi.stubGlobal('ResizeObserver', class {
      constructor(private readonly callback: () => void) {}
      observe(element: Element) { observed.set(element, this.callback); }
      disconnect() {}
    });
    const snapshot = gameSnapshot();
    snapshot.panels.market = { x: 24, y: 30, size: { width: 500, height: 390 } };
    api.snapshot.mockResolvedValue(snapshot);
    wrapper = mount(App);
    await flushPromises();
    api.onShowMarketSearch.mock.calls[0]![0]();
    await flushPromises();
    const element = wrapper.get('.market-panel').element as HTMLElement;
    expect([element.style.width, element.style.height]).toEqual(['500px', '390px']);
    Object.defineProperties(element, {
      offsetWidth: { value: 580 }, offsetHeight: { value: 420 },
      offsetLeft: { value: 24 }, offsetTop: { value: 30 },
    });
    element.style.width = '580px';
    element.style.height = '420px';
    observed.get(element)!();
    await vi.waitFor(() => expect(api.setPanelPosition).toHaveBeenLastCalledWith('market', 24, 30, { width: 580, height: 420 }));
  });
  it('keeps entered filters in the overlay and can run a linked search there', async () => {
    api.marketCatalog.mockImplementation(async (_locale, _query, kind) => kind === 'base' ? ['Гремящий скипетр'] :
      [{ id: 'explicit.stat_1050105434', type: 'explicit', text: '+# к максимуму маны', numeric: true }]);
    api.runMarketSearch.mockResolvedValue({ ok: true, code: 'ready' });
    const view = mount(App, { attachTo: document.body });
    wrapper = view;
    await flushPromises();
    api.onShowMarketSearch.mock.calls[0]![0]();
    await flushPromises();
    expect(view.get('.market-panel').isVisible()).toBe(true);
    await view.get('.market-category').setValue('weapon.sceptre');
    await view.get('.market-search input').setValue('Гремящий скипетр');
    const modifierGroup = view.get('.market-modifier-group').element as HTMLDetailsElement;
    expect(modifierGroup.open).toBe(false);
    modifierGroup.open = true;
    await view.get('.market-picker input').setValue('мана');
    await vi.waitFor(() => expect(api.marketCatalog).toHaveBeenCalledWith(expect.anything(), 'мана', 'all'));
    await flushPromises();
    await view.get('.market-picker + .market-suggestions button').trigger('click');
    await view.get('.market-modifier input').setValue('40');
    modifierGroup.open = false;
    await view.get('.market-search > form').trigger('submit');
    await flushPromises();
    expect(api.runMarketSearch).toHaveBeenCalledWith(expect.objectContaining({ baseType: 'Гремящий скипетр', category: 'weapon.sceptre', filters: [{ id: 'explicit.stat_1050105434', min: 40 }] }));
    const listing = { price: '1 divine', account: 'Example seller', online: true, tab: null, column: null, row: null,
      tooltip: { lines: [{ kind: 'name' as const, text: 'Example item' }], frameType: null, width: null, height: null } };
    const result: PriceCheckView = { marketSearch: true, state: 'ok', ranAt: 1, checkId: 'market', searchVersion: 1, page: 0, pages: 2, listings: [listing] };
    priceHandler!(result);
    await flushPromises();
    expect((view.get('.market-panel').element as HTMLElement).style.display).not.toBe('none');
    expect(view.get('.market-panel .market-results .listings').text()).toContain('Example seller');
    expect(view.find('.price-panel').exists()).toBe(false);
    await view.get('.market-results .listings li').trigger('pointermove', { clientX: 550, clientY: 200 });
    const tooltip = view.get('.item-tooltip');
    expect(tooltip.text()).toContain('Example item');
    expect(view.find('.market-panel .item-tooltip').exists()).toBe(false);
    const sheet = document.createElement('style');
    sheet.textContent = fs.readFileSync('src/renderer/styles.css', 'utf8');
    document.head.append(sheet);
    try {
      expect(Number(getComputedStyle(tooltip.element).zIndex)).toBeGreaterThan(Number(getComputedStyle(view.get('.market-panel').element).zIndex));
    } finally { sheet.remove(); }
    api.browsePrice.mockImplementationOnce(async () => {
      priceHandler!({ ...result, page: 1, searchVersion: 2, listings: [{ ...listing, account: 'Next seller' }] });
      return { ok: true, code: 'ready' };
    });
    await view.get('.market-results .price-pagination button:nth-of-type(2)').trigger('click');
    await flushPromises();
    expect(api.browsePrice).toHaveBeenCalledWith('market', 1, { page: 1 });
    expect(view.get('.market-panel .market-results .listings').text()).toContain('Next seller');
    expect((view.get('.market-modifier input').element as HTMLInputElement).value).toBe('40');
    const link = 'https://ru.pathofexile.com/trade2/search/poe2/Standard/abc';
    api.runMarketSearch.mockResolvedValueOnce({ ok: true, code: 'ready', importedFields: {
      baseType: '', category: 'armour.boots', league: 'Standard', status: 'any', filters: [
        { id: 'explicit.stat_1050105434', type: 'explicit', text: '+# к максимуму маны', numeric: true, min: 55 },
      ],
    } });
    await view.get('.market-import input').setValue(link);
    await view.get('.market-import form').trigger('submit');
    expect(api.runMarketSearch).toHaveBeenLastCalledWith({ link });
    await flushPromises();
    priceHandler!({ ...result, checkId: 'imported', marketImported: true, state: 'no-results', listings: [] });
    await flushPromises();
    expect((view.get('.market-modifier input').element as HTMLInputElement).value).toBe('55');
    expect((view.get('.market-category').element as HTMLSelectElement).value).toBe('armour.boots');
    expect(view.get('.market-panel .market-results').text()).toContain('Поиск по ссылке');
    await view.get('.market-panel-header .close').trigger('click');
    expect(api.closePrice).toHaveBeenCalledWith('imported');
    expect(view.find('.market-results').exists()).toBe(false);
  });
  it('starts on General with eight vertical tabs and no in-game key display', async () => {
    const view = await settings();
    expect(view.get('[role="tablist"]').attributes('aria-orientation')).toBe('vertical');
    expect(view.findAll('.settings-nav [role="tab"]')).toHaveLength(8);
    expect(view.findAll('.settings-subtabs [role="tab"]')).toHaveLength(3);
    expect(view.get('#settings-tab-general').attributes('aria-selected')).toBe('true');
    expect(view.text()).toContain('Shift + Space');
    expect(view.text()).not.toContain('Клавиши в игре');
    expect(view.find('.game-info').exists()).toBe(false);
    await view.get('#settings-tab-campaign').trigger('click');
    expect(view.get('.settings-subtabs').text()).toContain('Дневник фарма');
    expect(view.get('[role="tabpanel"]').text()).toContain('Путеводитель по кампании');
    const campaignBlocks = view.findAll('.campaign-settings-group > details');
    expect(campaignBlocks).toHaveLength(6);
    const campaignGroups = view.findAll('.campaign-settings-group');
    expect(campaignGroups.map(group => group.get('h2').text())).toEqual(['Кампания', 'Фарм', 'Эндгейм']);
    expect(campaignGroups.map(group => group.findAll(':scope > details').length)).toEqual([3, 0, 3]);
    expect(campaignBlocks.every(block => block.attributes('open') === undefined)).toBe(true);
    campaignBlocks[0]!.element.setAttribute('open', '');
    expect(campaignBlocks[1]!.attributes('open')).toBeUndefined();
    await view.get('[data-subtab="endgame"]').trigger('click');
    expect(view.findAll('.settings-endgame-subtabs button')).toHaveLength(6);
    for (const tab of ['sekhema','chaos','ritual','expedition']) {
      await view.get('[data-endgame-subtab="'+tab+'"]').trigger('click');
      expect(view.get('[data-endgame-subtab="'+tab+'"]').attributes('aria-selected')).toBe('true');
      expect(view.findComponent({name:'EndgameTools'}).props('section')).toBe(tab);
      expect(view.findComponent({name:'EndgameTools'}).findAll(':scope > details').every(d=>(d.element as HTMLElement).style.display==='none')).toBe(true);
      expect(view.findAll('.sekhema-group').some(d=>d.element.tagName==='DETAILS')).toBe(false);
      expect(view.findAll('.campaign-settings-group section').some(section=>section.isVisible())).toBe(true);
    }
    expect(view.get('.settings-brand span').text()).toBe('Exile Compass | v. ' + sourceVersion);
    expect(view.find('#settings-tab-endgame').exists()).toBe(false);
    expect(view.get('[role="tabpanel"]').text()).toContain('Опасные свойства путевых камней');
    expect(view.get('[role="tabpanel"]').text()).toContain('Планировщик испытания Сехем');
    await view.get('#settings-tab-game').trigger('click');
    expect(view.get('.game-info').text()).toContain('1920 × 1080');
    expect(view.get('.game-info').text()).toContain('Vulkan');
    expect(view.get('.game-info').text()).toContain('Оконный');
  });
  it('saves optional Sekhema map auto-opening only after saving settings',async()=>{
    const view=await settings();await view.get('#settings-tab-campaign').trigger('click');await view.get('[data-subtab="endgame"]').trigger('click');await view.get('[data-endgame-subtab="sekhema"]').trigger('click');
    const label=view.findAll('label').find(l=>l.text().includes('Открывать планировщик при первом появлении карты Сехем'))!;
    expect((label.get('input').element as HTMLInputElement).checked).toBe(false);await label.get('input').setValue(true);expect(api.updateSettings).not.toHaveBeenCalled();
    await view.get('.settings-footer button').trigger('click');await flushPromises();expect(api.updateSettings).toHaveBeenCalledWith(expect.objectContaining({endgame:expect.objectContaining({trialAutoOpen:true})}));
  });
  it('shows the running backend version beside the app name',async()=>{
    api.settings.mockResolvedValue({...settingsModel(),appVersion:'9.8.7'});
    const view=await settings();
    expect(view.get('.settings-brand-version').text()).toBe('| v. 9.8.7');
  });
  it('opens the newest changes after an update and keeps older versions available', async () => {
    api.settings.mockResolvedValue({ ...settingsModel(), appVersion: '0.1.2', showChangelog: true });
    const view = await settings();
    expect(view.get('#settings-tab-changelog').attributes('aria-selected')).toBe('true');
    expect(view.findAll('.settings-changelog summary').map(summary => summary.text())).toEqual(['0.1.7', '0.1.6', '0.1.5', '0.1.4', '0.1.3', '0.1.2', '0.1.1', '0.1.0']);
    expect(view.get('.settings-changelog details').attributes('open')).toBeDefined();
    expect(view.findAll('.settings-changelog details')[1]!.attributes('open')).toBeUndefined();
    expect(api.markChangelogSeen).toHaveBeenCalledOnce();
  });
  it('announces the overlay once per game process, including when a new game process takes focus', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const snapshot = gameSnapshot();
    snapshot.windowState = { ...snapshot.windowState, processId: 101, foreground: true, detected: { x: 0, y: 0, width: 1920, height: 1080 } };
    api.snapshot.mockResolvedValue(snapshot);
    wrapper = mount(App);
    await flushPromises();
    const status = () => wrapper!.find('.startup-toast');
    expect(status().text()).toContain('Exile Compass запущен');
    const publish = api.onGameWindowUpdate.mock.calls[0]![0];
    await vi.advanceTimersByTimeAsync(5500);
    expect(status().exists()).toBe(false);
    publish({ ...snapshot.windowState, foreground: false });
    await flushPromises();
    publish({ ...snapshot.windowState, foreground: true });
    await flushPromises();
    expect(status().exists()).toBe(false);
    publish({ ...snapshot.windowState, foreground: true, processId: 102 });
    await flushPromises();
    expect(status().text()).toContain('Exile Compass запущен');
  });
  it('refreshes game data without resetting edits from another tab', async () => {
    const view = await settings();
    await view.get('input[placeholder]').setValue('D:/Unsaved/PoE2');
    await view.get('#settings-tab-game').trigger('click');
    await view.findAll('button').find(button => button.text() === 'Обновить данные игры')!.trigger('click');
    await flushPromises();
    expect(api.snapshot).toHaveBeenCalledTimes(2);
    expect(api.settings).toHaveBeenCalledTimes(1);
    await view.get('#settings-tab-general').trigger('click');
    expect((view.get('input[placeholder]').element as HTMLInputElement).value).toBe('D:/Unsaved/PoE2');
  });
  it('saves an arbitrary two-key pair and price filters, and allows disabling checks', async () => {
    const view = await settings();
    const settingsKeys = view.getComponent(HotkeyInput).findAll('select');
    await settingsKeys[0]!.setValue('Ctrl');
    await settingsKeys[1]!.setValue('F2');
    const picker = view.getComponent(KeyPairInput);
    await picker.findAll('select')[0]!.setValue('Q');
    await picker.findAll('select')[1]!.setValue('E');
    await view.get('#settings-tab-trading').trigger('click'); await view.get('[data-subtab="price"]').trigger('click');
    const status = view.findAll('select').find(select => select.find('option[value="onlineleague"]').exists())!;
    await status.setValue('any');
    await view.get('input[max="10"]').setValue('7');
    await view.get('select:has(option[value="cursor"])').setValue('cursor');
    await view.findAll('input[type="checkbox"]')[0]!.setValue(false);
    await view.get('.settings-footer button').trigger('click'); await flushPromises();
    expect(api.updateSettings).toHaveBeenCalledWith(expect.objectContaining({ openSettingsHotkey: 'Ctrl+F2', priceCheckHotkey: 'Q+E', priceMaxListings: 7, priceStatus: 'any', pricePlacement: 'cursor', priceCheckEnabled: false }));
  });
  it('records a tab button into the unsaved profile and saves it with the grid', async () => {
    const model = settingsModel();
    model.stashTabs = [{ name: 'Продажа', kind: 'normal', anchor: { originX: .02, originY: .15, cellWidth: .025, cellHeight: .045 } }];
    api.settings.mockResolvedValue(model);
    api.updateSettings.mockImplementation(async patch => { structuredClone(patch); return settingsModel(); });
    const point = { x: .1, y: .1, windowWidth: 1920, windowHeight: 1000 };
    api.stashCapture.mockResolvedValue(point);
    const view = await settings(); await view.get('#settings-tab-trading').trigger('click'); await view.get('.settings-subtabs button:last-child').trigger('click');
    await view.findAll('button').find(button => button.text() === 'Запомнить кнопку вкладки через 3 с')!.trigger('click');
    await flushPromises();
    expect(view.text()).toContain('Положение записано');
    expect(api.updateSettings).not.toHaveBeenCalled();
    await view.get('.settings-footer button').trigger('click'); await flushPromises();
    expect(api.updateSettings).toHaveBeenCalledWith(expect.objectContaining({ stashTabs: [expect.objectContaining({ name: 'Продажа', button: point })] }));
    expect(view.text()).toContain('Сохранено');
  });
  it('records a parent folder separately and sends a cloneable nested profile to main', async () => {
    const model = settingsModel(); model.stashTabs = [{ name: 'price 1 exalted', kind: 'normal', anchor: { originX: .02, originY: .15, cellWidth: .025, cellHeight: .045 } }];
    api.settings.mockResolvedValue(model);
    api.updateSettings.mockImplementation(async patch => { structuredClone(patch); return settingsModel(); });
    const point = { x: .12, y: .05, windowWidth: 1920, windowHeight: 993 }; api.stashCapture.mockResolvedValue(point);
    const view = await settings(); await view.get('#settings-tab-trading').trigger('click'); await view.get('.settings-subtabs button:last-child').trigger('click');
    const profile = view.get('.stash-profile'); await profile.get('input[type="checkbox"]').setValue(true);
    expect((profile.get('[data-profile-field="folder-name"]').element as HTMLInputElement).value).toBe('Trade');
    await profile.get('[data-profile-field="folder-name"]').setValue('Трейд');
    await profile.findAll('button').find(button => button.text() === 'Запомнить кнопку папки через 3 с')!.trigger('click'); await flushPromises();
    await view.get('.settings-footer button').trigger('click'); await flushPromises();
    expect(api.updateSettings).toHaveBeenCalledWith(expect.objectContaining({ stashTabs: [expect.objectContaining({ folder: { name: 'Трейд', button: point, delayMs: 350 } })] }));
    expect(view.text()).toContain('Сохранено'); expect(view.text()).not.toContain('settings.x');
  });
  it('refreshes catalogs without resetting unsaved price settings', async () => {
    const view = await settings(); await view.get('#settings-tab-trading').trigger('click'); await view.get('[data-subtab="price"]').trigger('click');
    expect(api.baseCatalogs).toHaveBeenCalledWith(false);
    expect(view.text()).toContain('RU: 3503');
    await view.get('input[max="10"]').setValue('7');
    await view.findAll('button').find(button => button.text() === 'Обновить базы и модификаторы')!.trigger('click');
    await flushPromises();
    expect(api.baseCatalogs).toHaveBeenLastCalledWith(true);
    expect((view.get('input[max="10"]').element as HTMLInputElement).value).toBe('7');
    expect(api.settings).toHaveBeenCalledTimes(1);
  });
  it('previews numeric stash changes and accepts graphical edits into the unsaved form', async () => {
    const model = settingsModel();
    model.stashTabs = [{ name: 'Продажа', kind: 'normal', anchor: { originX: .02, originY: .15, cellWidth: .025, cellHeight: .045 } }];
    api.settings.mockResolvedValue(model);
    const edited = { originX: .05, originY: .1, cellWidth: .02, cellHeight: .04 };
    api.editStashFrame.mockResolvedValue(edited);
    const view = await settings(); await view.get('#settings-tab-trading').trigger('click'); await view.get('.settings-subtabs button:last-child').trigger('click');
    const profile = view.get('.stash-profile');
    await profile.findAll('button').find(button => button.text() === 'Показать рамку')!.trigger('click'); await flushPromises();
    expect(api.previewStashFrame).toHaveBeenLastCalledWith(expect.objectContaining({ label: 'Продажа', kind: 'normal' }));
    await profile.get('[data-frame-field="width"]').setValue('600'); await flushPromises();
    expect(api.previewStashFrame).toHaveBeenLastCalledWith(expect.objectContaining({ anchor: expect.objectContaining({ cellWidth: 600 / 12 / 1920 }) }));
    await profile.findAll('button').find(button => button.text() === 'Править курсором по шагам')!.trigger('click'); await flushPromises();
    expect(api.editStashFrame).toHaveBeenCalled(); expect(api.updateSettings).not.toHaveBeenCalled();
    await view.get('.settings-footer button').trigger('click'); await flushPromises();
    expect(api.updateSettings).toHaveBeenCalledWith(expect.objectContaining({ stashTabs: [expect.objectContaining({ anchor: edited })] }));
    await view.get('#settings-tab-general').trigger('click'); await flushPromises();
    expect(api.previewStashFrame).toHaveBeenLastCalledWith(null);
  });
  it('keeps the previous stash geometry when the graphical editor is cancelled', async () => {
    const model = settingsModel(); model.stashTabs = [{ name: 'Продажа', kind: 'normal', anchor: { originX: .02, originY: .15, cellWidth: .025, cellHeight: .045 } }];
    api.settings.mockResolvedValue(model); api.editStashFrame.mockResolvedValue(null);
    const view = await settings(); await view.get('#settings-tab-trading').trigger('click'); await view.get('.settings-subtabs button:last-child').trigger('click');
    await view.get('.stash-profile').findAll('button').find(button => button.text() === 'Править курсором по шагам')!.trigger('click'); await flushPromises();
    await view.get('.settings-footer button').trigger('click'); await flushPromises();
    expect(api.updateSettings).toHaveBeenCalledWith(expect.objectContaining({ stashTabs: model.stashTabs }));
  });
  it('shows a standalone stash preview and hides it when the session is cleared', async () => {
    wrapper = mount(App); await flushPromises();
    frameHandler!({ id: 1, editable: false, draft: { label: 'Продажа', kind: 'normal', anchor: { originX: .1, originY: .1, cellWidth: .02, cellHeight: .03 } } });
    await flushPromises(); expect(wrapper.find('.stash-grid-frame').exists()).toBe(true);
    expect(api.setContentVisible).toHaveBeenLastCalledWith(true);
    frameHandler!(null); await flushPromises(); expect(wrapper.find('.stash-grid-frame').exists()).toBe(false);
    expect(api.setContentVisible).toHaveBeenLastCalledWith(false);
  });
  it('replaces base results with the confirmed filtered response, including zero results', async () => {
    wrapper = mount(App); await flushPromises();
    const base: PriceCheckView = { state: 'ok', ranAt: 1, checkId: 'item', searchVersion: 1, appliedStats: 0, totalMatches: 100, selectedStats: [], modifiers: [{ key: 0, text: '+23 Life', preferredId: 'explicit.life', candidates: [{ id: 'explicit.life', type: 'explicit', text: '# Life', values: [23] }] }], listings: [{ price: '1 divine', account: 'Example', online: true, tab: null, column: null, row: null, tooltip: { lines: [], frameType: null, width: null, height: null } }] };
    priceHandler!(base); await flushPromises(); expect(wrapper.text()).toContain('Всего объявлений: 100');
    api.refinePrice.mockImplementation(async (_id, selected) => { priceHandler!({ ...base, state: 'no-results', ranAt: 2, searchVersion: 2, selectedStats: selected, appliedStats: selected.length, totalMatches: 0, listings: [] }); return { ok: true, code: 'ready' }; });
    await wrapper.get('.price-property-toggle').trigger('click'); await wrapper.findAll('.price-filter-range input')[0]!.setValue('999');
    await wrapper.findAll('.price-filter-actions button')[0]!.trigger('click'); await flushPromises();
    expect(api.refinePrice).toHaveBeenCalledWith('item', [{ row: 0, id: 'explicit.life', min: 999 }]);
    expect(wrapper.text()).toContain('Поиск №2: применено свойств 1'); expect(wrapper.text()).toContain('Всего объявлений: 0'); expect(wrapper.find('.listings').exists()).toBe(false);
  });
  it('previews and saves the selected UI language', async () => {
    const view = await settings();
    await view.get('select').setValue('en');
    expect(view.get('#settings-tab-general').text()).toBe('General');
    await view.get('.settings-footer button').trigger('click'); await flushPromises();
    expect(api.updateSettings).toHaveBeenCalledWith(expect.objectContaining({ uiLanguage: 'en' }));
  });
});

describe('overlay at startup', () => {
  it('has no permanent panel and reports no visible content until a price result arrives', async () => {
    wrapper = mount(App); await flushPromises();
    expect(wrapper.find('.panel').exists()).toBe(false);
    expect(wrapper.find('.card').exists()).toBe(false);
    expect(api.setContentVisible).toHaveBeenLastCalledWith(false);
    priceHandler!({ state: 'empty', ranAt: 1 }); await flushPromises();
    expect(wrapper.find('.card').exists()).toBe(true);
    expect(api.setContentVisible).toHaveBeenLastCalledWith(true);
    vi.useFakeTimers();
    try {
      await vi.advanceTimersByTimeAsync(60000);
      expect(wrapper.find('.card').exists()).toBe(true);
    } finally { vi.useRealTimers(); }
    clearHandler!(); await flushPromises();
    expect(wrapper.find('.card').exists()).toBe(false);
    priceHandler!({ state: 'empty', ranAt: 2 }); await flushPromises();
    await wrapper.get('.card .close').trigger('click'); await flushPromises();
    expect(api.setContentVisible).toHaveBeenLastCalledWith(false);
  });
});

it('sends a listing through the narrow ID-only API and prevents a duplicate button send', async () => {
  api.whisperPrice.mockResolvedValue({ ok: true, code: 'sent' });
  wrapper = mount(App); await flushPromises();
  priceHandler!({ state: 'ok', ranAt: 1, checkId: 'item', searchVersion: 3, listings: [{ id: 'listing', canWhisper: true, whisperText: '@Synthetic hello', amount: 1, currency: 'alch', price: '1 alch', account: 'Synthetic', online: true, tab: null, column: null, row: null, tooltip: { lines: [], frameType: null, width: null, height: null } }] });
  await flushPromises(); expect(wrapper.get('.currency-icon').attributes('alt')).toBe('Сфера алхимии');
  expect(wrapper.get('.listings li').element.lastElementChild).toBe(wrapper.get('.listing-whisper').element);
  expect(wrapper.get('.listing-whisper').attributes('title')).toBe('Купить');
  await wrapper.get('.listing-whisper').trigger('click'); await flushPromises();
  expect(wrapper.get('[role="dialog"]').text()).toContain('@Synthetic hello');
  expect(api.whisperPrice).not.toHaveBeenCalled();
  await wrapper.get('.seller-whisper-popup .close').trigger('click');
  expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
  await wrapper.get('.listing-whisper').trigger('click');
  await wrapper.get('.seller-whisper-send').trigger('click'); await flushPromises();
  expect(api.whisperPrice).toHaveBeenCalledExactlyOnceWith('item', 3, 'listing');
  expect(wrapper.get('.listing-whisper').attributes('disabled')).toBeDefined();
});

it('shows app information and opens only the supplied Discord link on a user click', async () => {
  const model = settingsModel(); model.appVersion = '0.2.3'; api.settings.mockResolvedValue(model);
  api.openSupport.mockResolvedValue(undefined);
  const view = await settings(); await view.get('#settings-tab-about').trigger('click');
  expect(view.get('.about-app').text()).toContain('Nicolayka');
  const licenses=view.get('.component-licenses');
  expect(licenses.attributes('open')).toBeUndefined();
  expect(licenses.get('summary').text()).toBe('Компоненты и лицензии');
  expect(licenses.findAll('.settings-group-body > details')).toHaveLength(2);
  expect(view.get('.about-app > .update-notice').element.nextElementSibling).toBe(licenses.element);
  expect(view.get('.about-app').text()).toContain('0.2.3');
  expect(view.get('.about-app a[href="https://discord.gg/9kdv7sntmn"]').attributes('href')).toBe('https://discord.gg/9kdv7sntmn');
  expect(api.openSupport).not.toHaveBeenCalled();
  await view.get('.about-app a[href="https://discord.gg/9kdv7sntmn"]').trigger('click'); await flushPromises();
  expect(api.openSupport).toHaveBeenCalledOnce();
});

it('keeps game autostart in General and saves it only with the Settings button', async () => {
  const model = settingsModel(); model.gameAutostartAvailable = true; model.launchWithGame = false; api.settings.mockResolvedValue(model);
  const view = await settings(); await view.get('[data-setting="launch-with-game"]').setValue(true);
  expect(api.updateSettings).not.toHaveBeenCalled();
  await view.get('.settings-footer button').trigger('click'); await flushPromises();
  expect(api.updateSettings).toHaveBeenCalledWith(expect.objectContaining({ launchWithGame: true }));
});
it('saves character values for comparing requirements, retaining blank values as unknown', async () => {
  const view = await settings(); await view.get('#settings-tab-trading').trigger('click'); await view.get('[data-subtab="price"]').trigger('click');
  await view.get('[data-character="level"]').setValue('7'); await view.get('[data-character="intelligence"]').setValue('11');
  await view.get('.settings-footer button').trigger('click'); await flushPromises();
  expect(api.updateSettings).toHaveBeenCalledWith(expect.objectContaining({ characterStats: { level: 7, intelligence: 11, strength: null, dexterity: null } }));
});

it('filters hotkeys by module name and combination and restores the list when cleared',async()=>{const view=await settings();await view.get('[data-module-launch="quick"]').findAll('button')[1]!.trigger('click');const search=view.get('input[name="shortcutSearch"]');await search.setValue('Shift + F10');expect(view.findAll('[data-shortcut]').map(n=>n.attributes('data-shortcut'))).toEqual(['quick']);await search.setValue('несуществующий модуль');expect(view.findAll('[data-shortcut]')).toHaveLength(0);expect(view.text()).toContain('Подходящих горячих клавиш не найдено');await search.setValue('');expect(view.findAll('[data-shortcut]').length).toBeGreaterThan(20);});

it('shows a captured quest destination without trade tools, sorting or an empty listings message',async()=>{
 wrapper=mount(App);await flushPromises();
 const text='Класс предмета: Вещи для заданий\nРедкость: Предмет задания\nРыцарский меч\n--------';const sourceItem=sourceItemView(parseItemString(text));
 priceHandler!({state:'quest-item',ranAt:1,checkId:'quest',sourceText:text,sourceItem,modifiers:[]});await flushPromises();
 expect(wrapper.get('.quest-item-hint').text()).toContain('Кладбище Вечных');expect(wrapper.get('.quest-item-hint').text()).toContain('Вернуть меч');
 expect(wrapper.findComponent({name:'ItemToolActions'}).exists()).toBe(false);expect(wrapper.find('.price-browse-controls').exists()).toBe(false);expect(wrapper.find('.price-actions-panel').exists()).toBe(false);expect(wrapper.text()).not.toContain('На этой странице нет объявлений');expect(wrapper.text()).not.toContain('Распознанных свойств нет');
});
