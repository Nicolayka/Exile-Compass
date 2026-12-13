import { expect, it, vi } from 'vitest';
import { runPriceCheck } from '../../../../src/core/features/price-check/price-check';
import type { TradeListing } from '../../../../src/core/features/market-api/types';
const text='Item Class: Rings\nRarity: Rare\nSynthetic\nIron Ring\n--------\nItem Level: 18';
it('orders the complete result window by rarity before slicing pages and retains each query ID',async()=>{
  const search=vi.fn().mockImplementation(async body=>{const kind=body.query.filters.type_filters.filters.rarity.option;return {id:'q-'+kind,result:[kind+'1',kind+'2'],total:2};});
  const listings=vi.fn().mockImplementation(async ids=>[...ids].reverse().map(id=>({id,price:null,item:{}} as TradeListing)));
  const waitForRequestSlot=vi.fn().mockResolvedValue(undefined);
  const client={search,listings,waitForRequestSlot};
  const first=await runPriceCheck({client,readClipboard:()=>text,now:()=>0,maxListings:3,sort:'rarity',order:'asc'});
  expect(first.kind).toBe('ok');if(first.kind!=='ok')return;
  expect(first.search?.result).toEqual(['normal1','normal2','magic1','magic2','rare1','rare2','unique1','unique2']);
  expect(first.listings.map(x=>x.id)).toEqual(['normal1','normal2','magic1']);
  expect(listings.mock.calls).toEqual([[['normal1','normal2'],'q-normal'],[['magic1'],'q-magic']]);
  expect(waitForRequestSlot).toHaveBeenCalledTimes(6);
  const page=await runPriceCheck({client,readClipboard:()=>text,now:()=>0,maxListings:3,sort:'rarity',page:1,search:first.search});
  expect(search).toHaveBeenCalledTimes(4);expect(page).toMatchObject({kind:'ok',page:1,pages:3});
  if(page.kind==='ok')expect(page.listings.map(x=>x.id)).toEqual(['magic2','rare1','rare2']);
});
it('reverses rarity groups and keeps numeric filters in every server query',async()=>{
  const search=vi.fn().mockResolvedValue({id:'empty',result:[],total:0});
  await runPriceCheck({client:{search,listings:vi.fn()},readClipboard:()=>text,now:()=>0,sort:'rarity',order:'desc',selectedStats:[{row:0,id:'property.ilvl',kind:'item-level',min:20}]});
  expect(search.mock.calls.map(([body])=>body.query.filters.type_filters.filters.rarity.option)).toEqual(['unique','rare','magic','normal']);
  for(const [body] of search.mock.calls){expect(body.sort).toEqual({price:'asc'});expect(body.query.filters.type_filters.filters.ilvl).toEqual({min:20});}
});
it('does not make irrelevant rarity requests when searching a named unique',async()=>{
  const search=vi.fn().mockResolvedValue({id:'unique',result:[],total:0});
  await runPriceCheck({client:{search,listings:vi.fn()},readClipboard:()=>text.replace('Rarity: Rare','Rarity: Unique'),now:()=>0,sort:'rarity'});
  expect(search).toHaveBeenCalledOnce();expect(search.mock.calls[0]![0].query.filters.type_filters.filters.rarity.option).toBe('unique');
});
it('stops planned queries when the original item context is closed',async()=>{
  const search=vi.fn();
  const result=await runPriceCheck({client:{search,listings:vi.fn()},readClipboard:()=>text,now:()=>0,sort:'rarity',cancelled:()=>true});
  expect(search).not.toHaveBeenCalled();expect(result.kind).toBe('error');
});
