import {copiedUnidentifiedTier} from './filter-unidentified-tier';
import {currentFilterBase} from './filter-compatibility';
import { scanFilterBlocks } from './loot-filter-document';
import { parseItemString, normalizeRarity } from './price-check/item-parser';
import names from '../../../data/filter-base-names.json';
export type FilterFacts = Record<string,string|number|boolean>;
export type FilterDecision = { state:'shown'|'hidden'|'minimal'|'unknown'; line?:number; raw?:string; start?:number; unknown:string[]; matched:number[] };
const classes: Record<string,string> = {'Кольца':'Rings','Амулеты':'Amulets','Пояса':'Belts','Нательные доспехи':'Body Armours','Шлемы':'Helmets','Перчатки':'Gloves','Сапоги':'Boots','Ростовые щиты':'Tower Shields','Баклеры':'Bucklers','Гребневые щиты':'Crest Shields','Тарчи':'Targes','Щиты':'Shields','Фокусы':'Foci','Колчаны':'Quivers','Жезлы':'Wands','Скипетры':'Sceptres','Луки':'Bows','Арбалеты':'Crossbows','Кинжалы':'Daggers','Копья':'Spears','Посохи':'Staves','Боевые посохи':'Quarterstaves','Одноручные булавы':'One Hand Maces','Двуручные булавы':'Two Hand Maces','Одноручные мечи':'One Hand Swords','Двуручные мечи':'Two Hand Swords','Одноручные топоры':'One Hand Axes','Двуручные топоры':'Two Hand Axes','Цепы':'Flails','Самоцветы':'Jewels','Валюта':'Stackable Currency','Складываемая валюта':'Stackable Currency','Путевые камни':'Waystones','Обереги':'Charms','Флаконы жизни':'Life Flasks','Флаконы маны':'Mana Flasks','Талисманы':'Talismans','Ловушки':'Traps'};
const singularClasses:Record<string,string>={
 'Одноручная булава':'One Hand Maces','Двуручная булава':'Two Hand Maces',
 'Одноручный меч':'One Hand Swords','Двуручный меч':'Two Hand Swords',
 'Одноручный топор':'One Hand Axes','Двуручный топор':'Two Hand Axes',
 'Удочки':'Fishing Rods','Удочка':'Fishing Rods',
 'Самострел':'Crossbows','Самострелы':'Crossbows',
 'Цеп':'Flails','Боевой посох':'Quarterstaves','Лук':'Bows','Арбалет':'Crossbows',
 'Кинжал':'Daggers','Копьё':'Spears','Копье':'Spears','Жезл':'Wands','Скипетр':'Sceptres',
 'Посох':'Staves','Талисман':'Talismans','Ловушка':'Traps',
 'Нательный доспех':'Body Armours','Шлем':'Helmets','Перчатка':'Gloves','Сапог':'Boots',
 'Ростовой щит':'Tower Shields','Баклер':'Bucklers','Гребневой щит':'Crest Shields','Тарч':'Targes',
 'Фокус':'Foci','Колчан':'Quivers','Кольцо':'Rings','Пояс':'Belts','Амулет':'Amulets'
};
const classAliases=new Map(Object.entries({...classes,...singularClasses}).flatMap(([name,value])=>[[name.toLocaleLowerCase(),value],[value.toLocaleLowerCase(),value]]));
function filterClass(value:string):string|undefined{return classAliases.get(value.trim().replace(/\s+/gu,' ').toLocaleLowerCase())??undefined;}
export function filterFacts(text:string):FilterFacts {
 const item=parseItemString(text), rarity=normalizeRarity(item.rarity);
 if(!item.itemClass||!item.rarity)return {};
 const normalize=(value:string)=>value.trim().replace(/\s+/gu,' ').toLocaleLowerCase();
 const candidates=[...new Set(names.entries.filter(e=>normalize(item.locale==='en'?e.en:e.ru)===normalize(item.baseType)).map(e=>e.en))];
 const base=candidates.length===1?candidates[0]:undefined;
 const itemClass=filterClass(item.itemClass)??(item.locale==='en'?item.itemClass:undefined);
 const facts:FilterFacts={ BaseType:base??item.baseType, Class:itemClass??item.itemClass, Corrupted:/^(?:Corrupted|Осквернено|Осквернён)$/mu.test(text), Mirrored:/^(?:Mirrored|Отражено)$/mu.test(text), Identified:!/(?:Unidentified|Неопознано)/u.test(text) };
 const rank=['normal','magic','rare','unique'].indexOf(rarity);if(rank>=0)facts.Rarity=rank;
 const tier=copiedUnidentifiedTier(text);if(tier!==null)facts.UnidentifiedItemTier=tier;
 if(item.ilvl!==null)facts.ItemLevel=item.ilvl;
 if(item.stackSize?.current!=null)facts.StackSize=item.stackSize.current;
 for(const property of item.properties){const key=({Quality:'Quality','Качество':'Quality',Sockets:'Sockets','Гнёзда':'Sockets','Waystone Tier':'WaystoneTier','Уровень путевого камня':'WaystoneTier'} as Record<string,string>)[property.label];const value=/^\+?(\d+)(?:%|$)/u.exec(property.value);if(key&&value)facts[key]=Number(value[1]);}
 if(!base && item.locale!=='en')delete facts.BaseType;else if(base)facts.BaseType=base;
 if(typeof facts.BaseType==='string')facts.BaseType=currentFilterBase(facts.BaseType);
 if(!itemClass || /^(Shields|Щиты)$/u.test(item.itemClass))delete facts.Class;
 return facts;
}
const actions=/^(?:Set\w+|Play\w+|CustomAlertSound\w*|MinimapIcon|Enable\w+|Disable\w+|Continue)$/u;
export function testFilterCondition(line:string,facts:FilterFacts):boolean|null {
 const [key,...rest]=line.trim().split(/\s+/u);if(!key||actions.test(key))return true;
 const value=rest.join(' '), actual=facts[key];if(actual===undefined)return null;
 if(typeof actual==='string'){
  const values=[...value.matchAll(/"([^"\r\n]+)"/gu)].map(m=>m[1]!);if(!values.length)return null;
  if(!/^(?:==|!=|=|!)?\s*(?:"[^"\r\n]+"\s*)+$/u.test(value))return null;
  const exact=/^(==|!=)/u.test(value);const found=values.some(v=>exact?actual===v:actual.includes(v));return value.startsWith('!')?!found:found;
 }
 if(typeof actual==='boolean')return value==='True'?actual:value==='False'?!actual:null;
 const rank:Record<string,number>={Normal:0,Magic:1,Rare:2,Unique:3};
 const match=/^(>=|<=|==|!=|>|<|=)?\s*(.+)$/u.exec(value);if(!match)return null;
 const values=match[2]!.split(/\s+/u).map(v=>rank[v]??Number(v));if(values.some(v=>!Number.isFinite(v)))return null;
 if(values.length>1)return !match[1]||match[1]==='=='||match[1]==='='?values.includes(actual):null;
 const expected=values[0]!;switch(match[1]){case '>=':return actual>=expected;case '<=':return actual<=expected;case '>':return actual>expected;case '<':return actual<expected;case '!=':return actual!==expected;default:return actual===expected;}
}
export function explainFilter(text:string,facts:FilterFacts):FilterDecision {
 if(!Object.keys(facts).length)return {state:'unknown',unknown:['Item Class'],matched:[]};
 const unknown:string[]=[],matched:number[]=[];let result:FilterDecision={state:'shown',unknown,matched};
 const imports=[...text.matchAll(/^\s*Import\b[^\r\n]*/gmu)];
 for(const block of scanFilterBlocks(text)){
  const pending=imports.filter(i=>i.index!<block.start);if(pending.length)unknown.push(...pending.map(i=>i[0].trim()));
  for(const entry of pending)imports.splice(imports.indexOf(entry),1);
  const lines=block.raw.split(/\r?\n/u).slice(1).map(l=>l.replace(/#(?=(?:[^"]*"[^"]*")*[^"]*$).*$/u,'').trim()).filter(Boolean);
  const outcomes=lines.map(line=>testFilterCondition(line,facts));if(outcomes.includes(false))continue;
  if(outcomes.includes(null)){unknown.push(...lines.filter((_,i)=>outcomes[i]===null));continue;}
  matched.push(block.line);result={state:unknown.length?'unknown':/^Hide/u.test(block.raw)?'hidden':/^Minimal/u.test(block.raw)?'minimal':'shown',line:block.line,raw:block.raw,start:block.start,unknown,matched};
  if(!lines.includes('Continue'))return result;
 }
 unknown.push(...imports.map(i=>i[0].trim()));return {...result,state:unknown.length?'unknown':result.state};
}
