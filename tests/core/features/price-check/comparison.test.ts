import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseItemString } from '../../../../src/core/features/price-check/item-parser';
import { matchItemStats } from '../../../../src/core/features/market-api/stat-catalog';
import { parseListings } from '../../../../src/core/features/market-api/client';
import { compareItems, type ComparisonItem } from '../../../../src/core/features/price-check/comparison';
import { copiedComparison, listingComparison } from '../../../../src/core/features/price-check/comparison-snapshots';
const copied = (text: string) => { const item = parseItemString(text); return copiedComparison(item, matchItemStats(item)); };
const wand = `Класс предмета: Жезлы\nРедкость: Волшебный\nТестовый жезл\n--------\nФизический урон: 20-40 (augmented)\nУрон от огня: 10-20 (fire)\nАтак в секунду: 1.50\n--------\nТребуется: Уровень 12, 30 Инт\n--------\nУровень предмета: 21\n--------\n{ Суффикс "угрозы" (Уровень: 6) — Чародейский, Критический }\n28(27-33)% повышение шанса критического удара для чар`;
const own = () => copied(wand);
const found = () => listingComparison({name:'Другое имя',typeLine:'Жезл',rarity:'Rare',ilvl:25,properties:[{name:'Физический урон',values:[['30-50',1]]},{name:'Урон от огня',values:[['5-15',0]]},{name:'Атак в секунду',values:[['2.00',0]]}],requirements:[{name:'Уровень',values:[['10',0]]},{name:'[Intelligence|Инт]',values:[['20',0]]}],explicitMods:[{hash:'stat.explicit.stat_737908626',description:'35% повышение шанса критического удара для чар',mods:[{magnitudes:[{min:'100',max:'200'}]}]}]},'ru');
const row = (id: string) => compareItems(own(), found()).find(row=>row.id===id)!;
describe('comparison from copied and already fetched items',()=>{
  it('calculates total/physical/elemental DPS from displayed damage exactly once',()=>{
    expect(row('property.dps')).toMatchObject({own:[67.5],found:[100],delta:[32.5],tone:'better'});
    expect(row('property.pdps')).toMatchObject({own:[45],found:[80],delta:[35]});
    expect(row('property.edps')).toMatchObject({own:[22.5],found:[20],delta:[-2.5],tone:'worse'});
  });
  it('treats lower requirements as better, and item level as a neutral number',()=>{
    expect(row('property.int')).toMatchObject({own:[30],found:[20],delta:[-10],tone:'better'});
    expect(row('property.lvl')).toMatchObject({own:[12],found:[10],delta:[-2],tone:'better'});
    expect(row('property.ilvl')).toMatchObject({own:[21],found:[25],delta:[4],tone:'neutral'});
  });
  it('uses rolled stat values, never tier magnitudes or requested search bounds',()=>{
    const item=parseItemString(wand),rows=matchItemStats(item);const stat=rows.find(row=>row.candidates.some(candidate=>candidate.id==='explicit.stat_737908626'))!;
    const source=copiedComparison(item,rows,[{row:stat.key,id:'explicit.stat_737908626',min:100}]);
    expect(compareItems(source,found(),[{row:stat.key,id:'explicit.stat_737908626'}]).find(row=>row.id==='explicit.stat_737908626')).toMatchObject({own:[28],found:[35],delta:[7],selected:true,tone:'neutral'});
  });
  it('joins the same underlying stat across modifier groups and positions', () => {
    const template = 'Союзники в вашем присутствии наносят увеличенный на #% урон';
    const id = 'explicit.stat_1798257884';
    const item = parseItemString(wand);
    const selected = [{ row: 3, id }];
    const source = copiedComparison(item, [{
      key: 3, text: template.replace('#', '47'), preferredId: id,
      affix: { kind: 'prefix', affix: 'Test', tier: 3, tags: [], header: '{ Prefix "Test" (Tier: 3) }' },
      candidates: [{ id, text: template, type: 'explicit', values: [47] }],
    }], selected);
    const listing = { ilvl: 59, explicitMods: [{ description: '+10 к максимуму маны' }],
      desecratedMods: [{ hash: 'stat.desecrated.stat_1798257884', description: template.replace('#', '57'), mods: [{ tier: 'S2' }] }] };
    const rows = compareItems(source, listingComparison(listing, 'ru'), selected);
    expect(rows.filter(row => row.label.includes('Союзники'))).toEqual([
      expect.objectContaining({ id, own: [47], found: [57], delta: [10], selected: true, ownAffix: 'prefix', foundAffix: 'suffix', ownTier: 3, foundTier: 2 }),
    ]);
  });
  it('shows missing data instead of subtracting an invented zero or using extended DPS',()=>{
    const missing=listingComparison({extended:{dps:999},properties:[{name:'Физический урон',values:[['30-50',0]]}]},'ru');
    expect(compareItems(own(),missing).find(row=>row.id==='property.dps')).toMatchObject({own:[67.5],found:null,delta:null,status:'missing',tone:'neutral'});
  });
  it('keeps real zero values and compares defence',()=>{
    const source=copied('Item Class: Body Armours\nRarity: Rare\nOwn\nRobe\n--------\nArmour: 100\nEnergy Shield: 0');
    const target=listingComparison({properties:[{name:'Armour',values:[['80',0]]},{name:'Energy Shield',values:[['10',0]]}]},'en');
    expect(compareItems(source,target).find(row=>row.id==='property.ar')).toMatchObject({delta:[-20],tone:'worse'});
    expect(compareItems(source,target).find(row=>row.id==='property.es')).toMatchObject({own:[0],delta:[10],status:'ok',tone:'better'});
  });
  it('does not confuse implicit/explicit sources or pick one of multiple exact matches',()=>{
    const source:ComparisonItem={title:['Own'],rarity:'rare',metrics:[{id:'explicit.test',label:'Life',template:'+# to maximum Life',values:[10],allowTextMatch:true}]};
    const target:ComparisonItem={title:['Found'],rarity:'rare',metrics:[],modifiers:[{kind:'implicit',text:'+20 to maximum Life'}]};
    expect(compareItems(source,target)[0]).toMatchObject({found:null,delta:null});
    target.modifiers!.push({kind:'explicit',text:'+20 to maximum Life'});
    expect(compareItems(source,target)[0]).toMatchObject({found:[20],delta:[10]});
    target.modifiers!.push({kind:'explicit',text:'+30 to maximum Life'});
    expect(compareItems(source,target)[0]).toMatchObject({found:null,delta:null,status:'ambiguous'});
  });
  it('keeps multiple values separate instead of collapsing a damage range',()=>{
    const source:ComparisonItem={title:['Own'],rarity:'rare',metrics:[{id:'explicit.fire',label:'Fire',template:'Adds # to # Fire Damage',values:[5,10]}]};
    const target:ComparisonItem={title:['Found'],rarity:'rare',metrics:[],modifiers:[{id:'explicit.fire',kind:'explicit',text:'Adds 7 to 12 Fire Damage'}]};
    expect(compareItems(source,target)[0]).toMatchObject({found:[7,12],delta:[2,2],tone:'neutral'});
  });
  it('does not silently choose an ambiguous copied property until its search variant is selected',()=>{
    const item=parseItemString(wand);const rows=[{key:0,text:'Life',candidates:[{id:'explicit.a',text:'+# Life',type:'explicit',values:[20]},{id:'explicit.b',text:'+# Life',type:'explicit',values:[20]}]}];
    expect(copiedComparison(item,rows).metrics).toEqual([]);
    expect(copiedComparison(item,rows,[{row:0,id:'explicit.b'}]).metrics.map(metric=>metric.id)).toEqual(['explicit.b']);
    const source=copiedComparison(item,rows,[{row:0,id:'explicit.b'}]);
    const target:ComparisonItem={title:['Other'],rarity:'rare',metrics:[],modifiers:[{kind:'explicit',text:'+25 Life'}]};
    expect(compareItems(source,target)[0]).toMatchObject({found:null,delta:null});
    target.modifiers![0]!.id='explicit.b';
    expect(compareItems(source,target)[0]).toMatchObject({found:[25],delta:[5]});
  });
  it('preserves fractional values and never displays negative zero',()=>{
    const source:ComparisonItem={title:['Own'],rarity:'rare',metrics:[{id:'property.aps',label:'APS',values:[1.2345]}]};
    const target:ComparisonItem={title:['Other'],rarity:'rare',metrics:[{id:'property.aps',label:'APS',values:[1.2346]}]};
    expect(compareItems(source,target)[0]!.delta).toEqual([0.0001]);
    target.metrics[0]!.values=[1.23449999999999];
    expect(Object.is(compareItems(source,target)[0]!.delta![0],-0)).toBe(false);
  });
  it('attaches comparable data to real fetch response fixtures without extra requests',()=>{
    const listings=parseListings(JSON.parse(fs.readFileSync('tests/fixtures/trade-fetch-response.json','utf8')));
    const spirit=compareItems(listings[1]!.item.comparison!,listings[0]!.item.comparison!).find(row=>row.id==='property.spirit');
    expect(spirit).toMatchObject({own:[100],found:[115],delta:[15],tone:'better'});
    expect(listings[0]!.item.comparison!.modifiers!.some(mod=>mod.id==='explicit.stat_1050105434')).toBe(true);
  });
});

it('retains the complete captured description for previews without splitting additive defence totals',()=>{
 const raw=fs.readFileSync('tests/fixtures/aggregate-es-ru.txt','utf8')+'\n--------\nНепоисковое описание предмета.';
 const result=copied(raw),lines=result.tooltip!.lines;
 expect(lines.some(line=>line.text==='Непоисковое описание предмета.')).toBe(true);
 expect(lines.filter(line=>line.text==='51% увеличение энергетического щита')).toHaveLength(1);
 expect(lines.some(line=>line.text.includes('17(14-20)'))).toBe(false);
 expect(lines.find(line=>line.text.startsWith('Энергетический щит:'))?.segments?.some(s=>s.tone==='augmented')).toBe(true);
 expect(result.tooltip?.frameType).toBe('Rare');
});
it('previews all supplied listing modifier sources locally, including string-based modifiers',()=>{
 const item=listingComparison({name:'Name',typeLine:'Base',rarity:'Rare',explicitMods:['+10 to maximum Life'],craftedMods:['+5 to Strength'],fracturedMods:[{description:'+12 to Intelligence'}],desecratedMods:['+8 to Dexterity'],enchantMods:['Test enchant']},'en');
 expect(item.tooltip?.frameType).toBe('Rare');expect(item.tooltip?.lines.filter(l=>l.kind==='mod').map(l=>l.text)).toEqual(['+10 to maximum Life','+5 to Strength','+12 to Intelligence','+8 to Dexterity','Test enchant']);
});
