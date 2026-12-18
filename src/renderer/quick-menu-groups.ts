import type {ModuleAction} from '../core/platform/hotkeys/modules';
export type QuickAction=Exclude<ModuleAction,'quick'>|'price'|'market'|'settings';
export type QuickGroup={id:string;title:string;sections:{title?:string;actions:QuickAction[]}[]};
/** Keep module ownership aligned with the Settings sidebar. */
export const quickMenuGroups:QuickGroup[]=[
 {id:'general',title:'settings.tab.general',sections:[{actions:['settings','layouts']}]},
 {id:'trading',title:'settings.tab.trading',sections:[
  {title:'quick.group.search',actions:['price','market','favorites','templates']},
  {title:'settings.tradingTab.requests',actions:['trade','stash','sales']},
  {title:'quick.group.comparison',actions:['comparison','inventory','history']},
 ]},
 {id:'campaign',title:'settings.tab.campaign',sections:[
  {title:'settings.campaignGroup.campaign',actions:['areaGuide','rewards','campaignMap','campaignCapture']},
  {title:'settings.campaignGroup.farm',actions:['farm']},
  {title:'settings.endgameTab.maps',actions:['atlas','waystone']},
  {title:'settings.campaignTab.sekhema',actions:['trial','relics']},
  {title:'settings.campaignTab.chaos',actions:['chaos']},
  {title:'settings.campaignTab.ritual',actions:['ritual']},
  {title:'settings.campaignTab.expedition',actions:['expedition']},
  {title:'settings.campaignTab.temple',actions:['temple']},
 ]},
 {id:'tools',title:'settings.tab.tools',sections:[{actions:['crafting','instilling','filter','gear','stashSearch']}]},
];
