import catalog from '../../../data/quest-items.json';
import type {ParsedItem} from './price-check/item-parser';
export type QuestItemHint={location?:string;recipient?:string;action:string;verified:boolean;status?:'verified'|'legacy'|'unverified';instanceLocal?:boolean};
type CatalogEntry={names:string[];aliases?:string[];location:string[];recipient?:string[];action:string[];status:string;instanceLocal?:boolean};
const normalize=(value:string)=>value.normalize('NFC').trim().toLowerCase().replace(/ё/gu,'е').replace(/[’‘ʼ]/gu,"'").replace(/\s+/gu,' ');
const entries=catalog.entries as CatalogEntry[];
const byName=new Map(entries.flatMap(entry=>[...entry.names,...(entry.aliases??[])].map(name=>[normalize(name),entry] as const)));
export function questItemHint(item:ParsedItem):QuestItemHint|undefined{
 if(!/^(?:Quest(?: Item)?|Предмет(?:ы)? (?:для )?задани[йя]|Вещи для заданий)$/iu.test(item.rarity)&&!/^(?:Quest Items?|Предметы заданий|Вещи для заданий|Instance Local Items?|Местные предметы области)$/iu.test(item.itemClass))return undefined;
 const entry=byName.get(normalize(item.baseType)),language=item.locale==='en'?1:0;
 if(entry)return {location:entry.location[language],...(entry.recipient?{recipient:entry.recipient[language]}:{}),action:entry.action[language]!,verified:entry.status==='verified',status:entry.status as QuestItemHint['status'],...(entry.instanceLocal?{instanceLocal:true}:{})};
 const instructions=item.raw.split(/\r?\n/u).map(s=>s.trim()).filter(s=>s.length<600&&/^(?:Take (?:this|the)|Bring (?:this|the)|Can be (?:combined|exchanged)|Right.click|Use this|Travel to|Отнесите|Принесите|Щ[её]лкните|Используйте (?:этот|предмет)|Отправляйтесь)/iu.test(s)).slice(0,3);
 return {action:instructions.join(' ')||(language?'Check the item description and quest journal; no verified destination is available yet.':'Проверьте описание предмета и журнал заданий: место применения пока не подтверждено.'),verified:false};
}
