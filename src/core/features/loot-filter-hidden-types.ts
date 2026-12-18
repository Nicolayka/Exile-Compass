import {minimapIconCommand,validMinimapIcon,type MinimapSetting} from './filter-minimap-icon';
import {currentFilterBase,filterBaseRenames} from './filter-compatibility';
import {unidentifiedTierConditions,validUnidentifiedTier} from './filter-unidentified-tier';
import {rarityCondition,selectedRarities,validRarities,type FilterRarity} from './filter-rarity';
import {filterFacts} from './filter-explain';
import {lootGroups,lootGroupIds,type LootGroupId} from './loot-filter-groups';
import {bundledCatalog} from './market-api/base-catalog';
import {parseItemString,normalizeRarity} from './price-check/item-parser';
import names from '../../../data/filter-base-names.json';
export type HiddenItemType={base:string;rarity:''|'Normal'|'Magic'|'Rare'|'Unique';rarities?:FilterRarity[];group?:LootGroupId;show?:boolean;minLevel?:number;maxLevel?:number;unidentifiedTier?:number;minimapIcon?:Exclude<MinimapSetting,null>};
const rarities=['','Normal','Magic','Rare','Unique'];
const key=(entry:HiddenItemType)=>JSON.stringify([entry.group??entry.base,selectedRarities(entry),!!entry.show,entry.minLevel??null,entry.maxLevel??null,entry.unidentifiedTier??null]);
const normalizedBase=(value:string)=>value.trim().replace(/\s+/gu,' ').toLocaleLowerCase();
const translatedBases=new Map<string,string[]>();
for(const entry of names.entries){const key=normalizedBase(entry.ru);translatedBases.set(key,[...new Set([...(translatedBases.get(key)??[]),currentFilterBase(entry.en)])]);}
const englishBases=new Map(bundledCatalog('en').types.flatMap(type=>[[normalizedBase(type),currentFilterBase(type.trim())],[normalizedBase(currentFilterBase(type)),currentFilterBase(type.trim())]]));
for(const [old,current] of Object.entries(filterBaseRenames))englishBases.set(normalizedBase(old),current);
export function capturedFilterCandidates(text:string):string[] {
 if(text.length>24000||!/^(?:Item Class|Класс предмета)\s*:/mu.test(text)||!/^(?:Rarity|Редкость)\s*:/mu.test(text))return [];
 const item=parseItemString(text),base=normalizedBase(item.baseType);
 if(item.locale==='en')return englishBases.has(base)?[englishBases.get(base)!]:[];
 return translatedBases.get(base)??[];
}
export function capturedFilterType(text:string,choice?:string):HiddenItemType|null {
 const candidates=capturedFilterCandidates(text);
 const base=choice&&candidates.includes(choice)?choice:candidates.length===1?candidates[0]:null;
 if(!base)return null;
 const item=parseItemString(text);
 const normalized=normalizeRarity(item.rarity);const rarity=({normal:'Normal',magic:'Magic',rare:'Rare',unique:'Unique'} as const)[normalized as 'normal'|'magic'|'rare'|'unique']??'';
 return {base,rarity};
}
export function capturedFilterGroup(text:string):LootGroupId|null {
 const cls=filterFacts(text).Class;
 // Never infer all weapons/equipment from a sample. Resolve the narrowest
 // supported class; shields remain the explicitly supported all-shields group.
 const choices=(Object.keys(lootGroups) as LootGroupId[]).filter(group=>!['weapons','equipment','armour','jewellery'].includes(group)&&lootGroups[group].includes(String(cls)));
 return choices.sort((a,b)=>lootGroups[a].length-lootGroups[b].length)[0]??null;
}
export function renderHiddenType(entry:HiddenItemType):string {
 if(!entry||!validMinimapIcon(entry.minimapIcon)||!validUnidentifiedTier(entry.unidentifiedTier)||typeof entry.base!=='string'||(!entry.group&&!entry.base.trim())||entry.base.length>300||/["\r\n\x00]/u.test(entry.base)||(!rarities.includes(entry.rarity)||!validRarities(entry.rarities))||(entry.group!==undefined&&!lootGroupIds.includes(entry.group))||(entry.show!==undefined&&typeof entry.show!=='boolean')||[entry.minLevel,entry.maxLevel].some(n=>n!==undefined&&(!Number.isInteger(n)||n<1||n>100))||(entry.minLevel!==undefined&&entry.maxLevel!==undefined&&entry.minLevel>entry.maxLevel))throw Error('Invalid hidden type');
 return (entry.show?'Show':'Hide')+'\n    '+(entry.group?'Class == '+lootGroups[entry.group].map(c=>'"'+c+'"').join(' '):'BaseType == "'+entry.base+'"')+(rarityCondition(entry)?'\n    '+rarityCondition(entry):'')+(entry.minLevel!==undefined?'\n    ItemLevel >= '+entry.minLevel:'')+(entry.maxLevel!==undefined?'\n    ItemLevel <= '+entry.maxLevel:'')+unidentifiedTierConditions(entry.unidentifiedTier).map(line=>'\n    '+line).join('')+(minimapIconCommand(entry.minimapIcon)?'\n    '+minimapIconCommand(entry.minimapIcon):'');
}
export function addHiddenType(current:readonly HiddenItemType[],entry:HiddenItemType):HiddenItemType[]{
 renderHiddenType(entry);
 const covering=current.find(e=>(e.unidentifiedTier===undefined||e.unidentifiedTier===entry.unidentifiedTier)&&(e.group??e.base)===(entry.group??entry.base)&&(!selectedRarities(e).length||(selectedRarities(entry).length>0&&selectedRarities(entry).every(r=>selectedRarities(e).includes(r))))&&(e.minLevel??1)<=(entry.minLevel??1)&&(e.maxLevel??100)>=(entry.maxLevel??100));
 if(covering&&!!covering.show===!!entry.show&&JSON.stringify(covering.minimapIcon??null)===JSON.stringify(entry.minimapIcon??null))return [...current];
 const result=[{...entry},...current.filter(e=>key(e)!==key(entry)&&(entry.unidentifiedTier!==undefined||selectedRarities(entry).length||entry.minLevel!==undefined||entry.maxLevel!==undefined||!!e.show!==!!entry.show||(entry.group??entry.base)!==(e.group??e.base)))];
 if(result.length>100)throw Error('Too many hidden types');return result;
}
const start='# Exile Compass hidden item types v1';
const end='# Exile Compass hidden item types end';
export function serializeHiddenTypes(entries:readonly HiddenItemType[],body:string):string {
 if(!entries.length)return body;
 if(entries.length>100||new Set(entries.map(key)).size!==entries.length)throw Error('Invalid hidden types');
 const bom=body.startsWith('\uFEFF')?'\uFEFF':'';
 return bom+start+'\n'+entries.map(e=>'# Exile Compass hidden type '+JSON.stringify(e)+'\n'+renderHiddenType(e)).join('\n\n')+'\n'+end+'\n\n'+body.slice(bom.length);
}
/** Remove only a complete, verified generated prefix. Changed/unknown blocks are kept verbatim. */
export function readHiddenTypes(text:string):{source:string;hidden:HiddenItemType[]} {
 const bom=text.startsWith('\uFEFF')?'\uFEFF':'';const raw=text.slice(bom.length);
 const match=/^# Exile Compass hidden item types v1\r?\n([\s\S]*?)^# Exile Compass hidden item types end\r?\n\r?\n/mu.exec(raw);
 if(!match||match.index!==0)return {source:text,hidden:[]};
 try{
  const hidden=[...match[1]!.matchAll(/^# Exile Compass hidden type ([^\r\n]+)\r?$/gmu)].map(m=>JSON.parse(m[1]!));
  if(!hidden.length||hidden.some(e=>!e||Object.keys(e).some(key=>!['base','rarity','rarities','group','show','minLevel','maxLevel','unidentifiedTier','minimapIcon'].includes(key))))throw Error('Invalid metadata');
  const expected=serializeHiddenTypes(hidden,'');
  if(match[0].replace(/\r\n/gu,'\n')!==expected)throw Error('Changed block');
  return {source:bom+raw.slice(match[0].length),hidden};
 }catch{return {source:text,hidden:[]};}
}
