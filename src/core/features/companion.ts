import {validTempleLibrary,type SavedTemple} from './temple-document';
import {validTemple,type TemplePlan} from './temple';
import { validSearchPresets, type SearchPreset } from './stash-search';
import { validExpedition, type ExpeditionPlan } from './expedition';
import { parseItemString } from './price-check/item-parser';
import type { PanelPlacement } from '../../shared/types';
export type RememberedItem={id:string;text:string;at:number};
export type GearTarget={id:string;label:string;value:number};
export type WindowLayout={id:string;name:string;panels:Record<string,PanelPlacement>;pins:Record<string,boolean>};
export type ConfirmedSale={id:string;key:string;item:string;buyer:string;amount:number;currency:string;league:string;at:number;waitMs:number;category:string};
export type CompanionState={templePlans?:SavedTemple[];temple?:TemplePlan;gearManualBonusIds?:string[];gearBonusIds?:string[];searchPresets?:SearchPreset[];expedition?:ExpeditionPlan;version:1;activeLayout?:string;history:RememberedItem[];gear:Record<string,string>;targets:GearTarget[];budget:{amount:number;currency:string};layouts:WindowLayout[];sales:ConfirmedSale[]};
export const emptyCompanion=():CompanionState=>({version:1,history:[],gear:{},targets:[],budget:{amount:10,currency:'exalted'},layouts:[],sales:[]});
export function validItemText(text:unknown):text is string {if(typeof text!=='string'||text.length>24000||!text.trim()||!/^(?:Класс предмета|Item Class)\s*:\s*.+$/mu.test(text)||!/^(?:Редкость|Rarity)\s*:\s*.+$/mu.test(text))return false;const i=parseItemString(text);return !!i.itemClass&&!!i.rarity&&!!i.baseType;}
export function rememberItem(state:CompanionState,text:string,id:string,at:number):void {
 if(!validItemText(text))return;
 state.history=[{id:state.history.find(i=>i.text===text)?.id??id,text,at},...state.history.filter(item=>item.text!==text)].slice(0,30);
}
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);
export function validPanels(panels:unknown):panels is Record<string,PanelPlacement>{
 if(!panels||typeof panels!=='object'||Array.isArray(panels)||Object.keys(panels).length>50)return false;
 return Object.entries(panels).every(([key,p])=>/^[a-z][a-zA-Z0-9]{0,40}$/u.test(key)&&p&&finite(p.x)&&finite(p.y)&&Math.abs(p.x)<100000&&Math.abs(p.y)<100000&&(!p.size||(finite(p.size.width)&&finite(p.size.height)&&p.size.width>=80&&p.size.height>=50&&p.size.width<=10000&&p.size.height<=10000)));
}
export function validateCompanion(s:unknown):asserts s is CompanionState {
 if(!s||typeof s!=='object')throw Error('Invalid data');const d=s as CompanionState;
 if(d.searchPresets!==undefined&&!validSearchPresets(d.searchPresets))throw Error('Invalid search presets');
 if(d.templePlans!==undefined&&!validTempleLibrary(d.templePlans))throw Error('Invalid temple library');
 if(d.temple!==undefined&&!validTemple(d.temple))throw Error('Invalid temple');
 if(d.expedition!==undefined&&!validExpedition(d.expedition))throw Error('Invalid expedition');
 if(d.version!==1||!Array.isArray(d.history)||d.history.length>30||!Array.isArray(d.targets)||d.targets.length>20||!Array.isArray(d.layouts)||d.layouts.length>10||!Array.isArray(d.sales)||d.sales.length>2000)throw Error('Invalid collections');
 const text=(v:unknown,max:number)=>typeof v==='string'&&v.length>0&&v.length<=max;
 if(d.gearBonusIds!==undefined&&(!Array.isArray(d.gearBonusIds)||d.gearBonusIds.length>20||new Set(d.gearBonusIds).size!==d.gearBonusIds.length||!d.gearBonusIds.every(id=>text(id,120))))throw Error('Invalid gear bonuses');
 if(d.gearManualBonusIds!==undefined&&(!Array.isArray(d.gearManualBonusIds)||d.gearManualBonusIds.length>20||new Set(d.gearManualBonusIds).size!==d.gearManualBonusIds.length||!d.gearManualBonusIds.every(id=>text(id,120))))throw Error('Invalid manual gear bonuses');
 if(!d.history.every(i=>i&&text(i.id,80)&&finite(i.at)&&validItemText(i.text)))throw Error('Invalid item history');
 if(!d.gear||typeof d.gear!=='object'||Array.isArray(d.gear)||Object.keys(d.gear).length>24||!Object.entries(d.gear).every(([key,value])=>/^[a-z][a-z0-9]{0,30}$/u.test(key)&&validItemText(value)))throw Error('Invalid gear');
 if(!d.targets.every(t=>t&&text(t.id,120)&&text(t.label,500)&&finite(t.value)&&Math.abs(t.value)<=1e9)||!d.budget||!finite(d.budget.amount)||d.budget.amount<0||!text(d.budget.currency,80))throw Error('Invalid goals');
 if(!d.layouts.every(l=>l&&text(l.id,80)&&text(l.name,80)&&validPanels(l.panels)&&l.pins&&Object.entries(l.pins).length<=50&&Object.entries(l.pins).every(([k,v])=>/^[a-z][a-zA-Z0-9]{0,40}$/u.test(k)&&typeof v==='boolean')))throw Error('Invalid layouts');
 if(!d.sales.every(s=>s&&text(s.id,80)&&text(s.key,1000)&&text(s.item,1000)&&text(s.buyer,200)&&finite(s.amount)&&s.amount>=0&&text(s.currency,80)&&text(s.league,200)&&finite(s.at)&&finite(s.waitMs)&&s.waitMs>=0&&text(s.category,200)))throw Error('Invalid sales');
}
export type CompanionCommand =
 | {type:'temple-save';name:string;plan:TemplePlan;id?:string}|{type:'temple-remove';id:string}
 | {type:'temple';plan:TemplePlan}
 | {type:'search-presets';presets:SearchPreset[]}|{type:'expedition';plan:ExpeditionPlan}
 | {type:'history-remove';id:string}|{type:'history-clear'}
 | {type:'gear';slot:string;text:string|null}|{type:'targets';targets:GearTarget[];budget:CompanionState['budget'];visible?:string[];manual?:string[]}
 | {type:'layout-save';name:string;panels:WindowLayout['panels'];pins:WindowLayout['pins']}|{type:'layout-remove';id:string}
 | {type:'sale-remove';id:string};
export function changeCompanion(previous:CompanionState,command:CompanionCommand,id:string):CompanionState {
 const s=structuredClone(previous);
 switch(command.type){
  case 'search-presets':s.searchPresets=command.presets;break;
  case 'temple-save':{const plans=s.templePlans??[];if(command.id&&!plans.some(p=>p.id===command.id))throw Error('Missing temple');const entry={id:command.id??id,name:command.name.trim(),plan:command.plan};s.templePlans=command.id?plans.map(p=>p.id===command.id?entry:p):[...plans,entry];break;}
  case 'temple-remove':s.templePlans=(s.templePlans??[]).filter(p=>p.id!==command.id);break;
  case 'temple':s.temple=command.plan;break;
  case 'expedition':s.expedition=command.plan;break;
  case 'history-remove':s.history=s.history.filter(i=>i.id!==command.id);break;
  case 'history-clear':s.history=[];break;
  case 'gear':if(command.text===null)delete s.gear[command.slot];else s.gear[command.slot]=command.text;break;
  case 'targets':s.targets=command.targets;s.budget=command.budget;if(command.visible!==undefined)s.gearBonusIds=command.visible;if(command.manual!==undefined)s.gearManualBonusIds=command.manual;break;
  case 'layout-save':{const existing=s.layouts.find(l=>l.name===command.name);s.layouts=s.layouts.filter(l=>l.name!==command.name);s.layouts.push({id:existing?.id??id,name:command.name,panels:command.panels,pins:command.pins});break;}
  case 'layout-remove':s.layouts=s.layouts.filter(l=>l.id!==command.id);if(s.activeLayout===command.id)delete s.activeLayout;break;
  case 'sale-remove':s.sales=s.sales.filter(l=>l.id!==command.id);break;
  default:throw Error('Unknown command');
 }
 validateCompanion(s);return s;
}
