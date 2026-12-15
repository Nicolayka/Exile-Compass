import {describe,it,expect} from 'vitest';
import {compileStashSearch,testStashSearch,validSearchPresets,type SearchClause} from '../../../src/core/features/stash-search';
import {priceContext} from '../../../src/core/features/price-context';
import {validRelicBoard,packRelics} from '../../../src/core/features/relic-packing';
import {validRelicLayout} from '../../../src/core/features/relic-sets';
import {combinedRisks} from '../../../src/core/features/risk-combinations';
import {recordFilterEdit,planFilterUpdate,writeFilterEdits,readFilterEdits} from '../../../src/core/features/filter-update';
import {expeditionRisks,emptyExpedition} from '../../../src/core/features/expedition';
import {emptyCompanion,changeCompanion,validateCompanion} from '../../../src/core/features/companion';
import {defaultEndgame,validEndgame} from '../../../src/core/features/endgame';
describe('stash query compiler',()=>{
 it('escapes literal patterns and uses quoted OR groups and game negation',()=>{
  const clauses=[{terms:['+life (local)','mana'],exclude:false},{terms:['reflect'],exclude:true}];
  expect(compileStashSearch(clauses).query).toBe('"\\+life \\(local\\)|mana" "!reflect"');
  expect(testStashSearch(clauses,'+life (local)\nno damage')[0]?.pass).toBe(true);
  expect(testStashSearch(clauses,'mana\nreflect')[1]?.pass).toBe(false);
  expect(()=>compileStashSearch([{terms:['"bad'],exclude:false}])).toThrow();
  expect(()=>compileStashSearch([{terms:['!bad'],exclude:false}])).toThrow();
  expect(testStashSearch([{terms:['+# to maximum Life'],exclude:false}],'+80(70-90) to maximum Life')[0]?.pass).toBe(true);
 });
 it('matches integer boundaries exhaustively without suffix-number false positives',()=>{
  for(const [min,max] of [[0,0],[8,12],[80,9999],[95,105],[102,238],[9999,9999]]){
   const clauses:SearchClause[]=[{terms:['+# to maximum Life'],exclude:false,min,max}];
   expect(compileStashSearch(clauses).tooLong).toBe(false);
   for(let n=0;n<10001;n++)expect(testStashSearch(clauses,'+'+n+' to maximum Life')[0]!.pass).toBe(n>=min!&&n<=max!);
  }
  expect(testStashSearch([{terms:['+# to life'],exclude:false,min:80}],'+18000 to life')[0]?.pass).toBe(false);
  expect(testStashSearch([{terms:['# to life'],exclude:false,min:80}],'-80 to life')[0]?.pass).toBe(false);
 });
 it('validates numeric templates and blocks oversized output',()=>{
  expect(validSearchPresets([{name:'x',language:'ru',clauses:[{terms:['life'],exclude:false,min:5}]}])).toBe(false);
  expect(compileStashSearch(Array.from({length:5},()=>({terms:['x'.repeat(100)],exclude:false}))).tooLong).toBe(true);
 });
});
describe('price sample context',()=>{
 it('separates quartiles and only trims an adequate non-degenerate sample',()=>{
  expect(priceContext([1,2,3,4]).median).toBe(2.5);
  const p=priceContext([1,2,3,4,5,6,7,100],true);expect(p.excluded).toBe(1);expect(p.max).toBe(7);expect(p.bins.reduce((n,b)=>n+b.count,0)).toBe(7);
  expect(priceContext([1,1,1,1,1,1,1,100],true).excluded).toBe(0);
  expect(priceContext([NaN,-1,Infinity]).count).toBe(0);
 });
});
describe('relic placements',()=>{
 it('uses each relic once, respects blocked cells, dimensions and boundaries',()=>{
  const plans=packRelics(3,2,[0],[{index:0,width:2,height:1,score:10},{index:1,width:1,height:2,score:8},{index:2,width:4,height:1,score:100}]);
  expect(plans[0]?.score).toBe(18);
  for(const plan of plans){const cells=new Set([0]);for(const p of plan.pieces)for(let y=p.y;y<p.y+p.height;y++)for(let x=p.x;x<p.x+p.width;x++){expect(x).toBeLessThan(3);expect(y).toBeLessThan(2);const cell=y*3+x;expect(cells.has(cell)).toBe(false);cells.add(cell);}expect(new Set(plan.pieces.map(p=>p.index)).size).toBe(plan.pieces.length);}
  expect(()=>packRelics(20,1,[],[])).toThrow();
  expect(validRelicBoard({width:4,height:5,blocked:[20],target:'life',target2:'',weight:1})).toBe(false);
  expect(validRelicLayout({width:2,height:1,blocked:[0],cells:[{relic:0,x:0,y:0,width:1,height:1}]},1)).toBe(false);
  expect(validRelicLayout({width:2,height:1,blocked:[0],cells:[{relic:0,x:1,y:0,width:1,height:1}]},1)).toBe(true);
 });
});
describe('risk combinations and expedition',()=>{
 it('requires every fragment and explains contributing lines',()=>{
  const rules=[{name:'bad pair',terms:['recovery','damage']}];
  expect(combinedRisks(['reduced recovery'],rules)).toEqual([]);
  expect(combinedRisks(['reduced recovery','extra damage'],rules)[0]?.lines).toHaveLength(2);
  expect(validEndgame({...defaultEndgame(),riskCombinations:rules})).toBe(true);
  expect(validEndgame({...defaultEndgame(),riskCombinations:[{name:'bad',terms:['one']}]})).toBe(false);
 });
 it('warns only for selected damage immunities or explicit avoid phrases',()=>{
  const plan={...emptyExpedition(),damage:['fire'],avoid:'cannot be critical'};
  expect(expeditionRisks('Monsters are Immune to Fire Damage\nMonsters are Immune to Cold Damage\nHits cannot be Critical',plan)).toHaveLength(2);
  expect(expeditionRisks('Monsters have increased Fire Damage',plan)).toEqual([]);
 });
 it('reads legacy state and validates persisted new collections',()=>{
  const old=emptyCompanion();expect(()=>validateCompanion(old)).not.toThrow();
  const next=changeCompanion(old,{type:'search-presets',presets:[{name:'life',language:'en',clauses:[{terms:['life'],exclude:false}]}]},'id');
  expect(next.searchPresets).toHaveLength(1);expect(old.searchPresets).toBeUndefined();
  expect(()=>changeCompanion(old,{type:'expedition',plan:{...emptyExpedition(),stops:[{name:'x',text:'mods',reward:Infinity,active:true}]}},'id')).toThrow();
 });
});
describe('base filter update safety',()=>{
 const original='Show\n    BaseType == "Iron Ring"\n    SetFontSize 30';
 const local=original.replace('30','40');
 it('retains the first baseline across repeated edits and transfers only a unique unchanged rule',()=>{
  let edits=recordFilterEdit([],original,local);edits=recordFilterEdit(edits,local,local.replace('40','42'));
  expect(edits[0]?.original).toBe(original);
  const result=planFilterUpdate('# upstream\n'+original,edits);expect(result.conflicts).toEqual([]);expect(result.source).toContain('SetFontSize 42');expect(result.source).toContain('# upstream');
  expect(planFilterUpdate(original+'\n\n'+original,edits).conflicts).toHaveLength(1);
 });
 it('reports changed or removed rules without replacing them',()=>{
  const edits=recordFilterEdit([],original,local),upstream=original.replace('30','35');
  expect(planFilterUpdate(upstream,edits)).toMatchObject({source:upstream,conflicts:[{original,local}]});
  expect(planFilterUpdate('# removed',edits).conflicts).toHaveLength(1);
 });
 it('round-trips edits and detects changes outside the tracked editor',()=>{
  const edits=recordFilterEdit([],original,local),saved=writeFilterEdits(local,edits);
  expect(readFilterEdits(saved)).toEqual({source:local,edits,verified:true});
  const bom=writeFilterEdits('\uFEFF'+local,edits);expect(bom.startsWith('\uFEFF#')).toBe(true);expect(readFilterEdits(bom)).toEqual({source:'\uFEFF'+local,edits,verified:true});
  expect(readFilterEdits(saved+'\n# external edit').verified).toBe(false);
  expect(readFilterEdits(writeFilterEdits(local,edits,false)).verified).toBe(false);
  expect(readFilterEdits('# Exile Compass base edits broken\n'+local).source).toContain('broken');
 });
});
