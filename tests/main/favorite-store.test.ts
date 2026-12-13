import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FavoriteStore } from '../../src/main/favorite-store';
import { restoreSavedSearch, savedSearchSummary, validateSavedSearch, type SavedSearch } from '../../src/core/features/price-check/favorites';
import { parseItemString } from '../../src/core/features/price-check/item-parser';
import { matchItemStats } from '../../src/core/features/market-api/stat-catalog';
import { runPriceCheck } from '../../src/core/features/price-check/price-check';
const itemText='Item Class: Body Armours\nRarity: Rare\nExample Robe\nSilk Robe\n--------\nEnergy Shield: 80\n--------\nItem Level: 35';
const rows=matchItemStats(parseItemString(itemText));
const saved=():SavedSearch=>({id:'favorite-one',name:'Energy shield upgrade',itemText,baseType:'Silk Robe',locale:'en',filters:[{row:rows.find(row=>row.candidates.some(candidate=>candidate.id==='property.es'))!.key,id:'property.es',min:100,max:200}],league:'Standard',status:'online',sort:'price',order:'asc',savedAt:1});
const dirs:string[]=[];
afterEach(()=>{for(const directory of dirs.splice(0)){if(path.dirname(path.resolve(directory))!==path.resolve(os.tmpdir()) || !path.basename(directory).startsWith('marketritual-favorites-'))throw new Error('Invalid test directory');fs.rmSync(directory,{recursive:true,force:true});}});
function store(){const directory=fs.mkdtempSync(path.join(os.tmpdir(),'marketritual-favorites-'));dirs.push(directory);const file=path.join(directory,'saved-searches.json');return {file,book:new FavoriteStore(file)};}
describe('local saved searches',()=>{
 it('persists and restores a search across independent store instances',()=>{
  const {file,book}=store();expect(book.list()).toEqual([]);book.add(saved());
  const loaded=new FavoriteStore(file).list();expect(loaded).toHaveLength(1);expect(loaded[0]).toMatchObject(saved());
  const summary=savedSearchSummary(loaded[0]!);expect(summary.filters[0]).toMatchObject({min:100,max:200});expect(summary.sorts).not.toContain('dps');expect(summary.sorts).toContain('rarity');
  expect(summary).not.toHaveProperty('itemText');
 });
 it('renames and changes league/order without modifying the saved item or filters',()=>{
  const {book}=store();book.add(saved());
  expect(book.update('favorite-one',{name:'New name',league:'Hardcore',sort:'ilvl',order:'desc',itemText:'bad',filters:[]} as never)).toBe(true);
  expect(book.list()[0]).toMatchObject({name:'New name',league:'Hardcore',sort:'ilvl',order:'desc',itemText,filters:saved().filters});
  expect(book.remove('favorite-one')).toBe(true);expect(book.list()).toEqual([]);expect(book.remove('missing')).toBe(false);
 });
 it('does not overwrite damaged local data',()=>{
  const {file,book}=store();fs.writeFileSync(file,'not json');expect(()=>book.add(saved())).toThrow();expect(fs.readFileSync(file,'utf8')).toBe('not json');
 });
 it('keeps obsolete filters available for editing/deletion but refuses a widened search',()=>{
  const {book}=store();book.add({...saved(),filters:[{row:0,id:'explicit.obsolete',min:50}]});
  expect(book.list()).toHaveLength(1);expect(()=>restoreSavedSearch(book.list()[0]!)).toThrow('unsupported');expect(book.remove('favorite-one')).toBe(true);
 });
 it('remaps stat row numbers by their IDs and preserves exact filter bounds',()=>{
  const reordered=rows.map(row=>({...row,key:row.key+50}));const restored=restoreSavedSearch(saved(),reordered);
  expect(restored.filters[0]).toMatchObject({row:saved().filters[0]!.row+50,id:'property.es',min:100,max:200});
  expect(restored).toMatchObject({text:itemText,league:'Standard',sort:'price',order:'asc'});
 });
 it('runs from the stored item/query data without a clipboard or capture port',async()=>{
  const search=vi.fn().mockResolvedValue({id:'query',result:[],total:0});const restored=restoreSavedSearch(saved());
  const result=await runPriceCheck({client:{search,listings:vi.fn()},readClipboard:()=>restored.text,now:()=>0,baseType:restored.baseType,selectedStats:restored.filters,sort:restored.sort,order:restored.order,status:restored.status});
  expect(result.kind).toBe('no-results');expect(search.mock.calls[0]![0].query.type).toBe('Silk Robe');expect(search.mock.calls[0]![0].query.filters.equipment_filters.filters.es).toEqual({min:100,max:200});
 });
 it('rejects invalid names, duplicate filters and nonfinite numeric values',()=>{
  expect(()=>validateSavedSearch({...saved(),name:' '})).toThrow();expect(()=>validateSavedSearch({...saved(),filters:[saved().filters[0],saved().filters[0]]})).toThrow();expect(()=>validateSavedSearch({...saved(),filters:[{row:0,id:'property.es',min:Infinity}]})).toThrow();
 });
});
