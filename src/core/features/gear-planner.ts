import {parseItemString} from './price-check/item-parser';
import {bundledStats,bundledPseudoStats} from './market-api/stat-catalog';
import type {CompanionState} from './companion';
import type {MarketSearchDraft} from './market-api/manual-search';
import type {Lang} from '../../shared/types';
export const gearSlots=['helmet','body','gloves','boots','belt','amulet','ring1','ring2','weapon1','weapon2'] as const;
export const goalIds=['fire','cold','lightning','chaos','life','str','dex','int'] as const;
export type GoalId=typeof goalIds[number];
const labels:Record<GoalId,RegExp>={fire:/fire|огн/iu,cold:/cold|холод/iu,lightning:/lightning|молни/iu,chaos:/chaos|хаос/iu,life:/maximum life|максимуму здоровья/iu,str:/strength|сил[аеуы]/iu,dex:/dexterity|ловкост/iu,int:/intelligence|интеллект/iu};
export function gearBonuses(text:string):Record<GoalId,number>{
 const result=Object.fromEntries(goalIds.map(id=>[id,0])) as Record<GoalId,number>;
 const item=parseItemString(text);
 for(const mod of item.mods){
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
 'Shields':'armour.shield','Щиты':'armour.shield','Foci':'armour.focus','Фокусы':'armour.focus','Quivers':'armour.quiver','Колчаны':'armour.quiver',
 'Wands':'weapon.wand','Жезлы':'weapon.wand','Sceptres':'weapon.sceptre','Скипетры':'weapon.sceptre','Bows':'weapon.bow','Луки':'weapon.bow','Crossbows':'weapon.crossbow','Арбалеты':'weapon.crossbow',
 'Spears':'weapon.spear','Копья':'weapon.spear','Daggers':'weapon.dagger','Кинжалы':'weapon.dagger','Claws':'weapon.claw','Когти':'weapon.claw',
 'Staves':'weapon.staff','Посохи':'weapon.staff','Quarterstaves':'weapon.warstaff','Боевые посохи':'weapon.warstaff',
 'One Hand Maces':'weapon.onemace','Одноручные булавы':'weapon.onemace','Two Hand Maces':'weapon.twomace','Двуручные булавы':'weapon.twomace',
 'Talismans':'weapon.talisman','Талисманы':'weapon.talisman','Traps':'weapon.trap','Ловушки':'weapon.trap'
};
export function upgradeSearch(state:CompanionState,slot:string,locale:Lang):MarketSearchDraft {
 const total=gearTotals(state.gear),old=gearBonuses(state.gear[slot]??'');const en=bundledStats('en');
 const filters=state.targets.flatMap(target=>{const key=target.id.replace('gear.','') as GoalId;if(!goalIds.includes(key))return [];const min=Math.max(0,target.value-total[key]+old[key]);const pseudoName=({fire:'fire_resistance',cold:'cold_resistance',lightning:'lightning_resistance',chaos:'chaos_resistance',life:'life',str:'strength',dex:'dexterity',int:'intelligence'} as const)[key];const entry=bundledPseudoStats('en').find(e=>e.id==='pseudo.pseudo_total_'+pseudoName)??en.entries.find(e=>e.type==='explicit'&&e.text===templates[key].replace('+',''));return entry&&min>0?[{id:entry.id,min}]:[];});
 const capturedClass=parseItemString(state.gear[slot]??'').itemClass;
 return {locale,baseType:'',category:slot.startsWith('weapon')?(weaponCategories[capturedClass]??categories[slot]??'weapon'):(categories[slot]??'weapon'),status:'online',price:{currency:state.budget.currency,max:state.budget.amount},filters,match:'and'};
}
