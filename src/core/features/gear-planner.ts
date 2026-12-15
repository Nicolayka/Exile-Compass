import {itemTextSegments} from './price-check/item-text';
import {parseItemString,type ItemMod} from './price-check/item-parser';
import {bundledStats,bundledPseudoStats,matchItemStats,type ItemStatRow} from './market-api/stat-catalog';
import type {CompanionState} from './companion';
import {marketPropertyGroups} from './market-api/manual-search';
import type {MarketSearchDraft} from './market-api/manual-search';
import type {Lang} from '../../shared/types';
export const gearSlots=['helmet','body','gloves','boots','belt','amulet','ring1','ring2','weapon1','weapon2'] as const;
export const goalIds=['fire','cold','lightning','chaos','life','str','dex','int'] as const;
export type GoalId=typeof goalIds[number];
const labels:Record<GoalId,RegExp>={fire:/fire|огн/iu,cold:/cold|холод/iu,lightning:/lightning|молни/iu,chaos:/chaos|хаос/iu,life:/maximum life|максимуму здоровья/iu,str:/strength|сил[аеуы]/iu,dex:/dexterity|ловкост/iu,int:/intelligence|интеллект/iu};
export function gearBonuses(text:string):Record<GoalId,number>{return flatBonuses(parseItemString(text).mods);}
function flatBonuses(mods:readonly ItemMod[]):Record<GoalId,number>{
 const result=Object.fromEntries(goalIds.map(id=>[id,0])) as Record<GoalId,number>;
 for(const mod of mods){
  if(mod.value===null||/\b(?:if|while|per)\b|если|когда|за каждый|при наличии/iu.test(mod.text))continue;
  const stripped=mod.text.replace(/\([^)]*\)/gu,'').trim();
  const directResistance=/^[+-]?\d+(?:[.,]\d+)?%\s+(?:to\s|к\s)/iu.test(stripped);
  const attributeBody=stripped.replace(/^[+-]?\d+(?:[.,]\d+)?\s*/u,'');
  const directAttribute=/^(?:to (?:Strength|Dexterity|Intelligence|all Attributes)|к (?:силе|ловкости|интеллекту)|ко всем характеристикам)(?:$|\s+and\s+|\s+и\s+)/iu.test(attributeBody);
  const resist=/resistan|сопротивлен/iu.test(mod.text),allElements=/all elemental|всем стихиям/iu.test(mod.text),allAttributes=/all attributes|всем характеристикам/iu.test(mod.text);
  for(const id of goalIds){
   if(['fire','cold','lightning','chaos'].includes(id)){
    if(directResistance&&resist&&!/maximum.*resistan|максимальн.*сопротивлен/iu.test(mod.text)&&(labels[id].test(mod.text)||(id!=='chaos'&&allElements)))result[id]+=mod.value;
   }else if(id==='life'){if(labels.life.test(mod.text)&&!mod.text.includes('%'))result.life+=mod.value;}
   else if(directAttribute&&!mod.text.includes('%')&&(labels[id].test(mod.text)||allAttributes))result[id]+=mod.value;
  }
 }
 return result;
}
export function gearTotals(gear:Record<string,string>){const result=gearBonuses('');for(const text of Object.values(gear)){const values=gearBonuses(text);for(const id of goalIds)result[id]+=values[id];}return result;}
const templates:Record<GoalId,string>={fire:'+#% to Fire Resistance',cold:'+#% to Cold Resistance',lightning:'+#% to Lightning Resistance',chaos:'+#% to Chaos Resistance',life:'+# to maximum Life',str:'+# to Strength',dex:'+# to Dexterity',int:'+# to Intelligence'};
const categories:Record<string,string>={helmet:'armour.helmet',body:'armour.chest',gloves:'armour.gloves',boots:'armour.boots',belt:'accessory.belt',amulet:'accessory.amulet',ring1:'accessory.ring',ring2:'accessory.ring',weapon1:'weapon',weapon2:'weapon'};
const weaponCategories:Record<string,string>={
 'Shields':'armour.shield','Щиты':'armour.shield','Tower Shields':'armour.shield','Ростовые щиты':'armour.shield','Bucklers':'armour.shield','Баклеры':'armour.shield','Foci':'armour.focus','Фокусы':'armour.focus','Quivers':'armour.quiver','Колчаны':'armour.quiver',
 'Wands':'weapon.wand','Жезлы':'weapon.wand','Sceptres':'weapon.sceptre','Скипетры':'weapon.sceptre','Bows':'weapon.bow','Луки':'weapon.bow','Crossbows':'weapon.crossbow','Арбалеты':'weapon.crossbow',
 'Spears':'weapon.spear','Копья':'weapon.spear','Daggers':'weapon.dagger','Кинжалы':'weapon.dagger','Claws':'weapon.claw','Когти':'weapon.claw',
 'Staves':'weapon.staff','Посохи':'weapon.staff','Quarterstaves':'weapon.warstaff','Боевые посохи':'weapon.warstaff',
 'One Hand Maces':'weapon.onemace','Одноручные булавы':'weapon.onemace','Two Hand Maces':'weapon.twomace','Двуручные булавы':'weapon.twomace',
 'Talismans':'weapon.talisman','Талисманы':'weapon.talisman','Traps':'weapon.trap','Ловушки':'weapon.trap'
};
export type GearBonusChoice={id:string;text:string;type:string};
export const defaultGearBonusIds=goalIds.map(id=>'gear.'+id);
const catalogs=new Map<Lang,GearBonusChoice[]>(),rowsCache=new Map<string,ItemStatRow[]>();
const flatLabels:Record<GoalId,[string,string]>={fire:['Сопротивление огню','Fire resistance'],cold:['Сопротивление холоду','Cold resistance'],lightning:['Сопротивление молнии','Lightning resistance'],chaos:['Сопротивление хаосу','Chaos resistance'],life:['Здоровье','Life'],str:['Сила','Strength'],dex:['Ловкость','Dexterity'],int:['Интеллект','Intelligence']};
export function gearBonusCatalog(locale:Lang):GearBonusChoice[]{
 let catalog=catalogs.get(locale);if(catalog)return catalog;
 const properties=new Set(['ar','ev','es','ward','spirit','block','aps','crit','dps','pdps','edps','rune_sockets','total_augment_sockets']);
 catalog=[...goalIds.map(id=>({id:'gear.'+id,text:flatLabels[id][locale==='ru'?0:1],type:'total'})),
 ...marketPropertyGroups(locale).flatMap(g=>g.fields).filter(p=>properties.has(p.id.slice(9))),
 ...bundledStats(locale).entries.filter(e=>(e.text.match(/#/gu)?.length??0)===1&&!e.text.includes('\n')&&e.type!=='deprecated'&&e.text.length<=500)];
 catalogs.set(locale,catalog);return catalog;
}
function itemRows(text:string){let rows=rowsCache.get(text);if(!rows){const item=parseItemString(text);rows=matchItemStats(item,bundledStats(item.locale));rowsCache.set(text,rows);if(rowsCache.size>100)rowsCache.delete(rowsCache.keys().next().value!);}return rows;}
/** Only recognized bonuses physically present on this item; no requirements or invented zero rows. */
export function itemGearBonusIds(text:string):string[]{
 if(!text)return[];
 const item=parseItemString(text),known=new Set(gearBonusCatalog('en').map(e=>e.id)),ids=new Set<string>();
 for(const row of itemRows(text)){
  if(row.computed)continue;
  const mod=item.mods.find(m=>itemTextSegments(m.text).map(s=>s.text).join('')===row.text);
  const flat=mod?flatBonuses([mod]):null;
  const basic=flat?goalIds.filter(id=>flat[id]!==0):[];
  if(basic.length){for(const id of basic)ids.add('gear.'+id);continue;}
  const candidate=row.candidates.find(c=>c.id===row.preferredId)??(row.candidates.length===1?row.candidates[0]:undefined);
  if(candidate&&candidate.values.length===1&&known.has(candidate.id))ids.add(candidate.id);
 }
 return [...ids];
}
/** Extra modifiers are sums of exact copied rolls, not calculated character stats. */
export function gearBonusValue(text:string,id:string):number|null{
 if(id.startsWith('gear.')){const key=id.slice(5) as GoalId;return goalIds.includes(key)?(text?gearBonuses(text)[key]:0):null;}
 if(!gearBonusCatalog('en').some(e=>e.id===id))return null;
 if(!text)return 0;
 let sum=0;
 for(const row of itemRows(text)){
  const candidate=row.candidates.find(c=>c.id===id);if(!candidate)continue;
  if(candidate.values.length!==1||(!id.startsWith('property.')&&row.preferredId!==id&&row.sourceKind!==candidate.type))return null;
  sum+=candidate.values[0]!;
 }
 return sum;
}
export function gearBonusTotals(gear:Record<string,string>,ids:readonly string[]):Record<string,number|null>{
 return Object.fromEntries(ids.map(id=>{if(gearBonusValue('',id)===null)return[id,null];let total=0;for(const text of Object.values(gear)){const value=gearBonusValue(text,id);if(value===null)return[id,null];total+=value;}return[id,total];}));
}
export function upgradeSearch(state:CompanionState,slot:string,locale:Lang):MarketSearchDraft {
 const total=gearBonusTotals(state.gear,state.targets.map(t=>t.id)),en=bundledStats('en');
 const filters=state.targets.flatMap(target=>{
  const key=target.id.replace('gear.','') as GoalId;
  const old=gearBonusValue(state.gear[slot]??'',target.id);
  if(total[target.id]===null||total[target.id]===undefined||old===null)throw Error('gear.unknownBonus');
  const min=Math.max(0,target.value-total[target.id]!+old);
  if(min===0)return[];
  if(!target.id.startsWith('gear.'))return [{id:target.id,min}];
  if(!goalIds.includes(key))throw Error('gear.unknownBonus');
  const pseudoName=({fire:'fire_resistance',cold:'cold_resistance',lightning:'lightning_resistance',chaos:'chaos_resistance',life:'life',str:'strength',dex:'dexterity',int:'intelligence'} as const)[key];
  const entry=bundledPseudoStats('en').find(e=>e.id==='pseudo.pseudo_total_'+pseudoName)??en.entries.find(e=>e.type==='explicit'&&e.text===templates[key].replace('+',''));
  if(!entry)throw Error('gear.unknownBonus');return[{id:entry.id,min}];
 });
 if(filters.filter(f=>!f.id.startsWith('property.')).length>10)throw Error('gear.filterLimit');
 const capturedClass=parseItemString(state.gear[slot]??'').itemClass;
 return {locale,baseType:'',category:slot.startsWith('weapon')?(weaponCategories[capturedClass]??categories[slot]??'weapon'):(categories[slot]??'weapon'),status:'online',price:{currency:state.budget.currency,max:state.budget.amount},filters,match:'and'};
}
