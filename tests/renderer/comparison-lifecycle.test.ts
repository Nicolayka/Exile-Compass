// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils';
import App from '../../src/renderer/App.vue';
import ItemComparison from '../../src/renderer/ItemComparison.vue';
import type { AreaGuideView, OverlayApi, PriceCheckView, TradeState } from '../../src/shared/ipc';
import {settingsModel, gameSnapshot, emptyTrade} from './settings-fixtures';
let view:VueWrapper|null=null;
afterEach(()=>{view?.unmount();view=null;vi.useRealTimers();});
it('projects a scanned Sekhema plan and removes the drawing when its planner closes', async () => {
  let publish: ((rooms: import('../../src/core/features/endgame').TrialRoom[]) => void) | undefined;
  let visibility: ((visible:boolean)=>void) | undefined;
  const snapshot = gameSnapshot(); snapshot.windowState.foreground = true;
  const api = new Proxy({ settings: async () => settingsModel(), snapshot: async () => snapshot, offers: async () => emptyTrade(), onTrialPlan: (callback: typeof publish) => { publish = callback; },onTrialMapVisibility:(callback:typeof visibility)=>{visibility=callback;return()=>{};} }, { get: (target, key) => key in target ? target[key as keyof typeof target] : String(key).startsWith('on') ? () => () => {} : vi.fn().mockResolvedValue(undefined) });
  window.marketRitual = api as unknown as OverlayApi;
  view = mount(App); await flushPromises();
  publish!([{id:1,from:'0',name:'',risk:0,reward:0,blocked:false,projection:{x:.5,y:.5,aspect:window.innerWidth/window.innerHeight}}]);
  await view.vm.$nextTick();
  await view.get('.trial-projection-controls button').trigger('click');
  expect(view.find('.trial-projection').exists()).toBe(false);
  visibility!(true);await view.vm.$nextTick();
  expect(view.find('.trial-projection').exists()).toBe(true);
  visibility!(false);await view.vm.$nextTick();
  expect(view.find('.trial-projection').exists()).toBe(false);
  visibility!(true);await view.vm.$nextTick();
  await view.get('[data-overlay-panel="trial"] > header > button:last-child').trigger('click');
  expect(view.find('.trial-projection').exists()).toBe(false);
});

it('hides the trade queue and reopens only for a new notification outside DND', async () => {
  let publish: ((state: TradeState) => void) | undefined;
  const setPanelPosition = vi.fn().mockResolvedValue(undefined);
  const api = new Proxy({
    settings: async () => settingsModel(), snapshot: async () => gameSnapshot(), offers: async () => emptyTrade(),
    setPanelPosition,
    onOffersUpdate: (callback: typeof publish) => { publish = callback; },
  }, { get: (target, key) => Reflect.get(target, key) ?? (String(key).startsWith('on') ? () => {} : async () => undefined) });
  window.marketRitual = api as unknown as OverlayApi;
  view = mount(App);
  await flushPromises();
  const sent = { ...emptyTrade(), revision: 2, notify: true, newRequestDirection: 'outgoing' as const, outgoing: [{ id: 'sent-1', recipient: 'Seller', item: 'Ring', amount: 2, currency: 'divine', sentAt: 1000 }] };
  publish!(sent);
  await view.vm.$nextTick();
  expect(view.get('.offers-panel').text()).toContain('Ring · 2');
  expect(view.get('.offers-panel .offer-price img').attributes('alt')).toBeTruthy();
  expect(view.get('.offers-panel').classes()).toContain('ornate-panel');
  const title = view.get('.offers-title');
  await title.trigger('pointerdown', { button: 0, pointerId: 7, clientX: 20, clientY: 20 });
  window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 7, clientX: 70, clientY: 50 }));
  window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7 }));
  expect(setPanelPosition).toHaveBeenLastCalledWith('offers', 66, 46);
  await view.get('.offers-panel .panel-pin').trigger('click');
  expect(title.classes()).not.toContain('drag');
  await title.trigger('pointerdown', { button: 0, pointerId: 8, clientX: 70, clientY: 50 });
  window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 8, clientX: 140, clientY: 100 }));
  window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 8 }));
  expect(setPanelPosition).toHaveBeenCalledOnce();
  await view.get('.offers-header .close').trigger('click');
  expect(view.find('.offers-panel').exists()).toBe(false);
  publish!(sent);
  await view.vm.$nextTick();
  expect(view.find('.offers-panel').exists()).toBe(false);
  publish!({ ...sent, revision: 3, doNotDisturb: true });
  await view.vm.$nextTick();
  expect(view.find('.offers-panel').exists()).toBe(false);
  publish!({ ...sent, revision: 4, outgoing: [...sent.outgoing, { id: 'sent-2', recipient: 'OtherSeller', item: 'Sceptre', amount: 3, currency: 'exalted', sentAt: 2000 }] });
  await view.vm.$nextTick();
  expect(view.get('.offers-panel').text()).toContain('Sceptre · 3');
  expect(view.get('[data-trade-tab="outgoing"]').attributes('aria-pressed')).toBe('true');
  expect((view.get('.offers-panel').element as HTMLElement).style.left).toBe('66px');
  expect(view.get('.offers-panel .panel-pin').attributes('aria-pressed')).toBe('true');
  await view.get('.offers-header .close').trigger('click');
  publish!({...sent,revision:5,newRequestDirection:'incoming',doNotDisturb:true});await view.vm.$nextTick();expect(view.find('.offers-panel').exists()).toBe(false);
  publish!({...sent,revision:6,newRequestDirection:'incoming',doNotDisturb:false});await view.vm.$nextTick();expect(view.find('.offers-panel').exists()).toBe(true);
});

it('keeps the area card visible and immovable until unpinned', async () => {
  let publish: ((value: AreaGuideView | null) => void) | undefined;
  const snapshot = gameSnapshot();
  snapshot.windowState.foreground = true;
  snapshot.config!.language = 'en';
  snapshot.panels.areaGuide = { x: 24, y: 30, size: { width: 280, height: 160 } };
  const api = new Proxy({ settings: async () => settingsModel(), snapshot: async () => snapshot, offers: async () => emptyTrade(),
    onAreaGuide: (callback: typeof publish) => { publish = callback; } },
  { get: (target, key) => Reflect.get(target, key) ?? (String(key).startsWith('on') ? () => {} : async () => undefined) });
  window.marketRitual = api as unknown as OverlayApi;
  view = mount(App);
  await flushPromises();
  vi.useFakeTimers();
  publish!({ id: 'g1_13_2', settings: { enabled: true, showBosses: false, opacity: 75 } });
  await view.vm.$nextTick();
  const card = view.get('.area-guide');
  const placement = (card.element as HTMLElement).style;
  expect([placement.left, placement.top, placement.width, placement.height]).toEqual(['24px', '30px', '280px', '160px']);
  expect(card.text()).toContain('Ogham Village');
  expect(card.text()).toContain('Optional objectives');
  expect(card.text()).not.toContain('Деревня Огама');
  publish!({ id: 'g1_13_2', settings: { enabled: true, showBosses: true, opacity: 75 }, completed: ['bosses'], progressOnly: true });
  await view.vm.$nextTick();
  expect(card.text()).toContain('✓ Defeated');
  expect(card.text()).not.toContain('✓ Completed');
  publish!({ id: 'g1_13_2', settings: { enabled: true, showBosses: false, opacity: 75 }, completed: ['bosses'], progressOnly: true });
  await view.vm.$nextTick();
  expect(card.text()).not.toMatch(/Палач|The Executioner/);
  expect(card.classes()).toContain('campaign-panel');
  expect(placement.getPropertyValue('--campaign-panel-opacity')).toBe('0.75');
  expect(placement.opacity).toBe('');
  const pin = card.get('button[aria-pressed]');
  expect(pin.find('.pin-icon').exists()).toBe(true);
  expect(pin.get('[role="tooltip"]').text()).toBe('Pin');
  expect(pin.attributes('aria-label')).toBe('Pin');
  await pin.trigger('click');
  expect(pin.get('[role="tooltip"]').text()).toBe('Unpin');
  expect(pin.attributes('aria-pressed')).toBe('true');
  expect(card.get('header').classes()).not.toContain('drag');
  await vi.advanceTimersByTimeAsync(13000);
  expect((card.element as HTMLElement).style.display).not.toBe('none');
  await pin.trigger('click');
  expect(card.get('header').classes()).toContain('drag');
  await vi.advanceTimersByTimeAsync(13000);
  await view.vm.$nextTick();
  expect((card.element as HTMLElement).style.display).toBe('none');
});
describe('listing comparison lifecycle',()=>{
  it('uses the seller name for the first listing and sends from the comparison after paging', async () => {
    let publish: ((value: PriceCheckView) => void) | undefined;
    let showMarket: (() => void) | undefined;
    const whisperPrice = vi.fn(async () => ({ ok: true, code: 'sent' }));
    const api = new Proxy({
      settings: async () => settingsModel(), snapshot: async () => gameSnapshot(), offers: async () => emptyTrade(),
      whisperPrice,
      onPriceResult: (callback: typeof publish) => { publish = callback; },
      onShowMarketSearch: (callback: typeof showMarket) => { showMarket = callback; },
    }, { get: (target, key) => Reflect.get(target, key) ?? (String(key).startsWith('on') ? () => {} : async () => undefined) });
    window.marketRitual = api as unknown as OverlayApi;
    view = mount(App);
    await flushPromises();
    showMarket!();
    const price: PriceCheckView = { marketSearch: true, state: 'ok', ranAt: 1, checkId: 'market', searchVersion: 1, listings: [{
      id: 'listing-1', price: '2 exalted', account: 'Seller#1234', online: true, tab: null, column: null, row: null,
      comparison: { title: ['Listed item'], rarity: 'rare', metrics: [] },
      canWhisper: true, whisperText: '@Seller I would like to buy your item',
      tooltip: { lines: [], frameType: null, width: null, height: null },
    }] };
    publish!(price);
    await flushPromises();
    await view.get('.listing-compare').trigger('click');
    expect(view.get('.comparison-column-header .status').text()).toContain('Seller#1234');
    publish!({ ...price, searchVersion: 2, page: 1, listings: [] });
    await flushPromises();
    await view.get('.comparison-write').trigger('click');
    const message = view.get('.item-comparison .seller-whisper-popup');
    expect(message.text()).toContain('@Seller I would like to buy your item');
    expect(whisperPrice).not.toHaveBeenCalled();
    await message.get('.seller-whisper-send').trigger('click');
    await flushPromises();
    expect(whisperPrice).toHaveBeenCalledWith('market', 2, 'listing-1');
    expect(view.get('.comparison-write').attributes('disabled')).toBeDefined();
  });
  it('uses the equipped reference, limits the group to five items and raises the selected window', async () => {
    let publish: ((value: PriceCheckView) => void) | undefined;
    let showMarket: (() => void) | undefined;
    const equipped = { title: ['Equipped'], rarity: 'rare', metrics: [{ id: 'property.dps', label: 'DPS', values: [50] }] };
    let completeCapture: ((item: typeof equipped) => void) | undefined;
    const captureMarketEquipped = vi.fn(() => new Promise<typeof equipped>(resolve => { completeCapture = resolve; }));
    const cancelMarketEquipped = vi.fn(async () => {});
    const api = new Proxy({
      settings: async () => settingsModel(), snapshot: async () => gameSnapshot(), offers: async () => emptyTrade(),
      captureMarketEquipped, cancelMarketEquipped,
      onPriceResult: (callback: typeof publish) => { publish = callback; },
      onShowMarketSearch: (callback: typeof showMarket) => { showMarket = callback; },
    }, { get: (target, key) => Reflect.get(target, key) ?? (String(key).startsWith('on') ? () => {} : async () => undefined) });
    window.marketRitual = api as unknown as OverlayApi;
    view = mount(App);
    await flushPromises();
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    showMarket!();
    await flushPromises();
    await view.get('.market-equipped button').trigger('click');
    expect(view.get('.market-equipped [role="status"]').text()).toContain('3');
    await vi.advanceTimersByTimeAsync(1000);
    expect(view.get('.market-equipped [role="status"]').text()).toContain('2');
    await vi.advanceTimersByTimeAsync(1000);
    expect(view.get('.market-equipped [role="status"]').text()).toContain('1');
    await vi.advanceTimersByTimeAsync(1000);
    completeCapture!(equipped);
    await flushPromises();
    expect(view.get('.market-equipped [role="status"]').text()).toBe('Equipped');
    const listings = Array.from({ length: 5 }, (_, index) => ({
      id: 'listing-' + index, price: '2 exalted', account: 'Seller ' + index, online: true, tab: null, column: null, row: null,
      comparison: { ...equipped, title: ['Listing ' + index], metrics: [{ id: 'property.dps', label: 'DPS', values: [60 + index] }] },
      tooltip: { lines: [], frameType: null, width: null, height: null },
    }));
    publish!({ marketSearch: true, state: 'ok', ranAt: 1, checkId: 'market', searchVersion: 1, listings });
    await flushPromises();
    for (const button of view.findAll('.listing-compare').slice(0, 4)) await button.trigger('click');
    let comparison = view.get('.item-comparison');
    expect(view.find('.market-panel .item-comparison').exists()).toBe(false);
    expect(comparison.findAll('.comparison-column-header')).toHaveLength(5);
    expect(comparison.text()).toContain('Equipped');
    expect(comparison.text()).toContain('+13');
    expect(view.findAll('.listing-compare')[4]!.attributes('disabled')).toBeDefined();
    expect(comparison.attributes('data-overlay-active')).toBe('true');
    await view.get('.market-search input').trigger('pointerdown');
    expect(view.get('.market-panel').attributes('data-overlay-active')).toBe('true');
    expect(comparison.attributes('data-overlay-active')).toBeUndefined();
    await comparison.get('.comparison-remove').trigger('click');
    expect(view.findAll('.listing-compare')[4]!.attributes('disabled')).toBeUndefined();
    await view.get('.market-equipped button').trigger('click');
    await view.get('.market-panel-header .close').trigger('click');
    expect(cancelMarketEquipped).toHaveBeenCalledOnce();
    completeCapture!(equipped);
    showMarket!();
    await flushPromises();
    expect(view.get('.market-equipped').text()).not.toContain('Equipped');
    expect(view.find('.item-comparison').exists()).toBe(false);
  });
  it('opens fetched data locally, keeps the envelope last and closes stale comparisons after a new search',async()=>{
    let publish:((value:PriceCheckView)=>void)|undefined;
    const browsePrice=vi.fn();const refinePrice=vi.fn();const whisperPrice=vi.fn();const setPanelPosition=vi.fn().mockResolvedValue(undefined);
    const api=new Proxy({settings:async()=>settingsModel(),snapshot:async()=>gameSnapshot(),offers:async()=>emptyTrade(),onPriceResult:(callback:typeof publish)=>{publish=callback;},browsePrice,refinePrice,whisperPrice,setPanelPosition},{get:(target,key)=>Reflect.get(target,key)??(String(key).startsWith('on')?()=>{}:async()=>undefined)});
    window.marketRitual=api as unknown as OverlayApi;
    view=mount(App);await flushPromises();
    const own={title:['Own'],rarity:'rare',metrics:[{id:'property.dps',label:'DPS',values:[50]}]};
    const found={title:['Found'],rarity:'rare',metrics:[{id:'property.dps',label:'DPS',values:[70]}]};
    const price:PriceCheckView={state:'ok',ranAt:1,checkId:'check-1',searchVersion:1,sourceItem:{title:['Own'],itemClass:'Daggers',rarity:'rare',properties:[]},comparisonItem:own,modifiers:[],selectedStats:[],listings:[{id:'listing-1',price:'2 exalted',account:'Example',online:true,tab:null,column:null,row:null,canWhisper:true,comparison:found,tooltip:{lines:[],frameType:'Rare',width:1,height:1}}]};
    publish!(price);await flushPromises();
    const buttons=view.findAll('.listings li button');
    expect(buttons.at(-1)!.classes()).toContain('listing-whisper');
    await view.get('.listing-compare').trigger('click');await flushPromises();
    expect(view.get('.item-comparison').text()).toContain('+20');
    view.findComponent(ItemComparison).vm.$emit('move',{x:40,y:20});await flushPromises();
    expect(setPanelPosition).toHaveBeenCalledWith('comparison',40,20);
    expect(browsePrice).not.toHaveBeenCalled();expect(refinePrice).not.toHaveBeenCalled();expect(whisperPrice).not.toHaveBeenCalled();
    publish!({...price,searchVersion:2});await flushPromises();
    expect(view.find('.item-comparison').exists()).toBe(true);
    publish!({...price,checkId:'check-2',searchVersion:1});await flushPromises();
    expect(view.find('.item-comparison').exists()).toBe(false);
    await view.get('.listing-compare').trigger('click');await flushPromises();
    expect(view.findComponent(ItemComparison).props('position')).toEqual({x:40,y:20});
    await view.get('.comparison-header .close').trigger('click');
    expect(view.find('.item-comparison').exists()).toBe(false);
  });
});

it('shows the native overlay when the campaign map is its only visible content',async()=>{
 vi.useFakeTimers();let publish:((value:import('../../src/core/features/campaign-mosaic').CampaignMosaic|null)=>void)|undefined;const setContentVisible=vi.fn();const snapshot=gameSnapshot();snapshot.windowState.foreground=true;snapshot.windowState.showFrame=false;
 const api=new Proxy({settings:async()=>settingsModel(),snapshot:async()=>snapshot,offers:async()=>emptyTrade(),setContentVisible,onCampaignMosaic:(callback:typeof publish)=>{publish=callback;}},{get:(target,key)=>Reflect.get(target,key)??(String(key).startsWith('on')?()=>{}:async()=>undefined)});window.marketRitual=api as unknown as OverlayApi;view=mount(App);await flushPromises();if(view.find('.offers-header .close').exists())await view.get('.offers-header .close').trigger('click');await vi.advanceTimersByTimeAsync(6000);await flushPromises();expect(setContentVisible).toHaveBeenLastCalledWith(false);
 publish!({areaId:'g1_2',instanceKey:'seed',frames:1,status:'first',selected:1,fragments:[{id:1,frames:1,path:'M1 1h1 ',viewBox:'0 0 20 20',points:2}]});await flushPromises();expect(view.get('.campaign-map').isVisible()).toBe(true);expect(setContentVisible).toHaveBeenLastCalledWith(true);publish!(null);await flushPromises();expect(setContentVisible).toHaveBeenLastCalledWith(false);
});

it('opens the latest saved campaign map from the module shortcut when the guide location is unknown',async()=>{let shortcut:((action:string)=>void)|undefined;const mosaic={areaId:'g1_2',instanceKey:'seed',sourceSampleId:'one',frames:1,status:'first' as const,selected:1,fragments:[{id:1,frames:1,path:'M1 1h1 ',viewBox:'0 0 20 20',points:1}]};const read=vi.fn().mockResolvedValue(mosaic),api=new Proxy({settings:async()=>settingsModel(),snapshot:async()=>gameSnapshot(),offers:async()=>emptyTrade(),onModuleShortcut:(callback:typeof shortcut)=>{shortcut=callback;},listCampaignMaps:async()=>[{id:'sample:one',areaId:'g1_2',kind:'sample'}],readCampaignMap:read},{get:(target,key)=>Reflect.get(target,key)??(String(key).startsWith('on')?()=>{}:async()=>undefined)});window.marketRitual=api as unknown as OverlayApi;view=mount(App);await flushPromises();shortcut!('campaignMap');await flushPromises();expect(read).toHaveBeenCalledWith('sample:one');expect(view.get('.campaign-map').text()).toContain('Вырубка');expect(view.get('.campaign-map').classes()).not.toContain('pinned');expect(view.get('.campaign-map').attributes('data-interactive-region')).toBe('true');expect(view.get('.campaign-map select').element).toHaveProperty('value','sample:one');});

it('shows a temple projection from its event, reports visible content and restores the planner when closed',async()=>{let publish:((value:any)=>void)|undefined;let openModule:((action:any)=>void)|undefined;const setContentVisible=vi.fn();const s=gameSnapshot();s.windowState.foreground=true;const api=new Proxy({settings:async()=>settingsModel(),snapshot:async()=>s,offers:async()=>emptyTrade(),companion:async()=>({version:1,history:[],gear:{},targets:[],budget:{amount:10,currency:'exalted'},layouts:[],sales:[]}),setContentVisible,onModuleShortcut:(cb:typeof openModule)=>{openModule=cb;return()=>{};},onTempleProjection:(cb:typeof publish)=>{publish=cb;return()=>{};}},{get:(target,key)=>Reflect.get(target,key)??(String(key).startsWith('on')?()=>{}:async()=>undefined)});window.marketRitual=api as unknown as OverlayApi;view=mount(App);await flushPromises();openModule!('temple');await flushPromises();expect(view.find('.temple-helper').exists()).toBe(true);const cell=view.get('[data-temple-cell="76"]');await cell.trigger('click');publish!({plan:{version:1,cells:[{id:76,room:'path',tier:1,note:''}],links:[],goal:null,scan:{axes:{origin:{x:.1,y:.1},right:{x:.9,y:.1},bottom:{x:.1,y:.9}},samples:[]}}});await flushPromises();expect(view.find('.temple-projection').exists()).toBe(true);expect((view.get('.utility-window').element as HTMLElement).style.display).toBe('none');expect(setContentVisible).toHaveBeenLastCalledWith(true);await view.get('.temple-projection-controls button:last-child').trigger('click');await flushPromises();expect(view.find('.temple-projection').exists()).toBe(false);expect((view.get('.utility-window').element as HTMLElement).style.display).not.toBe('none');expect(view.findAll('.temple-board .occupied')).toHaveLength(1);});

it('opens a handed-off crafting item in the shared resizable window with a separate scrolling body',async()=>{let handoff:((value:any)=>void)|undefined;const s=gameSnapshot();s.windowState.foreground=true;s.panels.crafting={x:22,y:33,size:{width:340,height:90}};const api=new Proxy({settings:async()=>settingsModel(),snapshot:async()=>s,offers:async()=>emptyTrade(),onItemTransfer:(callback:typeof handoff)=>{handoff=callback;}},{get:(target,key)=>Reflect.get(target,key)??(String(key).startsWith('on')?()=>{}:async()=>undefined)});window.marketRitual=api as unknown as OverlayApi;view=mount(App);await flushPromises();handoff!({target:'crafting',text:'Item Class: Boots\nRarity: Rare\nDoom Road\nWrapped Sandals\n--------\nItem Level: 80\n--------\n{ Prefix "Healthy" (Tier: 3) }\n+50 to maximum Life'});await flushPromises();const panel=view.get('.crafting-window');expect(panel.classes()).toContain('utility-window');expect(panel.classes()).not.toContain('chaos-overlay');expect(panel.get('.utility-body').text()).toContain('Doom Road');expect(panel.get('header').text()).toContain('Помощник крафта');expect(panel.attributes('data-overlay-active')).toBe('true');await panel.get('header button.close').trigger('click');await flushPromises();expect(view.find('.crafting-window').exists()).toBe(false);});
