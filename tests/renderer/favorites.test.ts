// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils';
import FavoriteSearches from '../../src/renderer/FavoriteSearches.vue';
import PriceFilters from '../../src/renderer/PriceFilters.vue';
import type { OverlayApi } from '../../src/shared/ipc';
import { I18n, type Dictionary } from '../../src/core/platform/i18n';
import ru from '../../locales/ru.json';
import type { SavedSearchSummary } from '../../src/core/features/price-check/favorites';
const i18n=new I18n({ru:ru as Dictionary},'ru');const t=(key:string,vars?:Record<string,string|number>)=>i18n.t(key,vars);
const entry:SavedSearchSummary={id:'one',name:'Доспех с щитом',baseType:'Silk Robe',league:'Standard',status:'online',sort:'price',order:'asc',filters:[{label:'Энергетический щит',min:100,max:200}],sorts:['price','rarity','ilvl','indexed']};
let view:VueWrapper|null=null;
const api={favoriteSearches:vi.fn(),saveFavorite:vi.fn(),runFavorite:vi.fn(),updateFavorite:vi.fn(),deleteFavorite:vi.fn(),onFavoritesChanged:vi.fn(),setPriceInputFocus:vi.fn(),refinePrice:vi.fn(),leagues:vi.fn()};
const stop=vi.fn();
beforeEach(()=>{vi.clearAllMocks();api.favoriteSearches.mockResolvedValue([entry]);api.saveFavorite.mockResolvedValue({ok:true,code:'saved'});api.runFavorite.mockResolvedValue({ok:true,code:'ready'});api.updateFavorite.mockResolvedValue({ok:true,code:'updated'});api.deleteFavorite.mockResolvedValue({ok:true,code:'deleted'});api.onFavoritesChanged.mockReturnValue(stop);api.setPriceInputFocus.mockResolvedValue(undefined);api.leagues.mockResolvedValue({entries:[],detected:null,stale:false});window.marketRitual=api as unknown as OverlayApi;});
afterEach(()=>{view?.unmount();view=null;});
describe('saved search UI',()=>{
 it('saves the currently edited property bounds without running a search',async()=>{
  view=mount(PriceFilters,{props:{t,view:{state:'ok',ranAt:1,checkId:'check-one',searchVersion:3,league:'Standard',sourceItem:{title:['Ряса'],itemClass:'Body Armours',rarity:'rare',properties:[]},modifiers:[{key:0,text:'Энергетический щит: 80',preferredId:'property.es',candidates:[{id:'property.es',text:'Энергетический щит',type:'property',values:[80]}]}],selectedStats:[]}}});
  await view.get('.price-property-toggle').trigger('click');await view.get('.price-filter-range input').setValue('100');
  await view.get('.favorite-add').trigger('click');await flushPromises();
  await view.get('.price-filter-range input').setValue('120');
  await view.get('.favorite-save-dialog input').setValue('Новая ряса');
  await view.get('.favorite-save-dialog button').trigger('click');await flushPromises();
  expect(api.saveFavorite).toHaveBeenCalledWith('check-one',3,'Новая ряса',[{row:0,id:'property.es',min:120}]);
  expect(api.refinePrice).not.toHaveBeenCalled();expect(view.find('.favorite-save-dialog').exists()).toBe(false);expect(view.get('.favorite-add').text()).toBe('★');
  await view.get('.favorites-open').trigger('click');expect(view.emitted('favorites')).toHaveLength(1);
 });
 it('shows stored league/ranges and runs by entry ID without copying an item',async()=>{
  view=mount(FavoriteSearches,{props:{t,language:'ru'}});await flushPromises();
  expect(view.text()).toContain('Доспех с щитом');expect(view.text()).toContain('100');expect(view.text()).toContain('200');
  await view.get('.favorite-run').trigger('click');await flushPromises();
  expect(api.runFavorite).toHaveBeenCalledWith('one');expect(view.emitted('run')).toHaveLength(1);
  view.unmount();view=null;expect(stop).toHaveBeenCalledOnce();
 });
 it('edits name, league and ordering separately from item filters',async()=>{
  view=mount(FavoriteSearches,{props:{t,language:'ru'}});await flushPromises();
  await view.findAll('.favorite-entry button')[1]!.trigger('click');await flushPromises();
  await view.get('.favorite-entry input').setValue('Другой поиск');
  const selects=view.findAll('.favorite-entry select');await selects[1]!.setValue('ilvl');await selects[2]!.setValue('desc');
  await view.get('.favorite-entry button').trigger('click');await flushPromises();
  expect(api.updateFavorite).toHaveBeenCalledWith('one',{name:'Другой поиск',league:'Standard',sort:'ilvl',order:'desc'});
 });
 it('deletes a record and exposes storage errors instead of claiming the list is empty',async()=>{
  view=mount(FavoriteSearches,{props:{t,language:'ru'}});await flushPromises();
  api.favoriteSearches.mockResolvedValue([]);
  await view.findAll('.favorite-entry button')[2]!.trigger('click');await flushPromises();
  expect(api.deleteFavorite).toHaveBeenCalledWith('one');expect(view.text()).toContain('Сохранённых поисков пока нет');
  view.unmount();view=null;api.favoriteSearches.mockRejectedValue(new Error('File unavailable'));
  view=mount(FavoriteSearches,{props:{t,language:'ru'}});await flushPromises();
  expect(view.get('[role="alert"]').text()).toContain('Не удалось');expect(view.text()).not.toContain('Сохранённых поисков пока нет');
 });
});
