import { parseClientLine } from '../platform/client-log/line';
import { matchAtlasTitle, matchAtlasArea, type AtlasId } from './atlas-guide';
import { generatedArea } from './area-guide';
import { gateObjectives, logObjectives } from './area-progress';
import { parseItemString, normalizeRarity } from './price-check/item-parser';
import currencies from '../../../data/currencies.json';

export const farmActivities = ['campaign','atlas','expedition','ritual','sekhema','chaos','temple','other'] as const;
export type FarmActivity = typeof farmActivities[number];
export function farmActivity(area:string,level:number):FarmActivity {
  if (/^(?:g2_13(?:_|$)|sanctum)/iu.test(area)) return 'sekhema';
  if (/ultimatum|trialofchaos/iu.test(area)) return 'chaos';
  if (/expedition|logbook/iu.test(area)) return 'expedition';
  if (/atziri|incursion/iu.test(area)) return 'temple';
  if (/^g[1-6]_/iu.test(area)) return 'campaign';
  if (matchAtlasArea(area) || /^map(?:worlds|_)/iu.test(area)) return 'atlas';
  return 'other';
}
export type FarmAction = {kind:'finish'} | {kind:'note';id:string;text:string} | {kind:'mechanic';id:string;activity:FarmActivity} | {kind:'currency';id:string;text:string} | {kind:'kills'|'experience';id:string;start:number;end:number};

export type FarmSettings = { enabled: boolean; opacity: number };
export const defaultFarmSettings: FarmSettings = { enabled: false, opacity: 90 };
export function validFarmSettings(value: unknown): value is FarmSettings {
  if (!value || typeof value !== 'object') return false;
  const { enabled, opacity } = value as FarmSettings;
  return typeof enabled === 'boolean' && Number.isInteger(opacity) && opacity >= 30 && opacity <= 100;
}

export type FarmVisit = {
  id?:string;
  instanceKey?:string;
  parentId?:string;
  activity?:FarmActivity;
  mechanics?:FarmActivity[];
  note?:string;
  title?:string;
  kills?:{start:number;end:number;source:'manual'};
  experience?:{start:number;end:number;source:'manual'};
  currency?:Array<{id:string;amount:number;source:'manual'}>;
  area: string;
  atlasId?: AtlasId;
  level: number;
  startedAt: number;
  durationMs: number;
  deaths: number;
  levelUps: number;
  bossConfirmations: number;
};
export type FarmView = { current: FarmVisit | null; history: FarmVisit[]; opacity: number; runningSince?: number | null };

export class FarmJournal {
  private active: { visit: FarmVisit; pid: number; seed: string; runningSince: number | null } | null = null;
  private readonly history: FarmVisit[];
  private lastCheckpoint=0;

  constructor(history: FarmVisit[] = [], private readonly persist: (history: FarmVisit[]) => void = () => {}) {
    this.history = structuredClone(history.slice(0, 100)).map(visit=>({...visit,id:visit.id??`legacy-${visit.area}-${visit.startedAt}`,activity:visit.activity??farmActivity(visit.area,visit.level)}));
  }

  snapshot(opacity: number): FarmView {
    return { current: this.active?.visit ?? null, history: this.history.slice(0, 100), opacity, runningSince: this.active?.runningSince ?? null };
  }

  get activePid(): number | undefined { return this.active?.pid; }

  setPaused(paused: boolean, now: number): boolean {
    if (!this.active || paused === (this.active.runningSince === null)) return false;
    if (paused) this.updateDuration(now);
    else this.active.runningSince = now;
    this.checkpoint(now,true);
    return true;
  }

  finish(now: number): boolean {
    if (!this.active) return false;
    this.updateDuration(now);
    this.history.unshift(this.active.visit);
    this.history.length = Math.min(this.history.length, 100);
    this.active = null;
    this.persist(this.history);
    return true;
  }
  checkpoint(now:number,force=false):void {
    if(!force&&now-this.lastCheckpoint<10000)return;
    this.lastCheckpoint=now;
    const active=this.active;
    this.persist(structuredClone([...(active?[{...active.visit,durationMs:active.visit.durationMs+(active.runningSince===null?0:Math.max(0,now-active.runningSince))}]:[]),...this.history].slice(0,100)));
  }
  resumeFromRecent(lines:readonly string[],pid:number,now:number):void {
    const index=lines.findLastIndex(raw=>{const line=parseClientLine(raw);return line?.pid===pid&&line.level==='DEBUG'&&!!generatedArea(line.message);});
    if(index>=0){this.observe(lines[index]!,now);for(const raw of lines.slice(index+1)){const line=parseClientLine(raw);if(line?.pid===pid&&line.level==='INFO'&&/^: (?:You have entered|Вы вошли в) /iu.test(line.message))this.observe(raw,now);}}
  }
  action(action:FarmAction,now:number):boolean {
    if(action.kind==='finish')return this.finish(now);
    const visit=[this.active?.visit,...this.history].find(visit=>visit?.id===action.id);
    if(!visit)return false;
    if(action.kind==='note'){if(typeof action.text!=='string'||action.text.length>300)return false;visit.note=action.text.trim();}
    else if(action.kind==='mechanic'){
      if(!farmActivities.includes(action.activity))return false;
      const current=visit.mechanics??[];visit.mechanics=current.includes(action.activity)?current.filter(id=>id!==action.activity):[...current,action.activity];
    }else if(action.kind==='kills'||action.kind==='experience'){
      if(![action.start,action.end].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e12)||action.end<action.start)return false;
      visit[action.kind]={start:action.start,end:action.end,source:'manual'};
    }else if(action.kind==='currency'){
      if(typeof action.text!=='string'||action.text.length>24000)return false;
      const item=parseItemString(action.text);
      if(normalizeRarity(item.rarity)!=='currency')return false;
      const entry=currencies.entries.find(currency=>currency.ru===item.baseType||currency.en===item.baseType);
      const amount=item.stackSize?.current??1;
      if(!entry||!Number.isSafeInteger(amount)||amount<=0||amount>1e9)return false;
      const existing=visit.currency?.find(currency=>currency.id===entry.id);
      if(existing){if(existing.amount+amount>1e9)return false;existing.amount+=amount;}
      else {visit.currency??=[];if(visit.currency.length>=30)return false;visit.currency.push({id:entry.id,amount,source:'manual'});}
    }else return false;
    this.checkpoint(now,true);return true;
  }

  private updateDuration(now: number): void {
    if (!this.active || this.active.runningSince === null) return;
    this.active.visit.durationMs += Math.max(0, now - this.active.runningSince);
    this.active.runningSince = null;
  }

  observe(raw: string, now: number): boolean {
    if (/\*{5} LOG FILE OPENING \*{5}$/u.test(raw.trimEnd())) return this.finish(now);
    const line = parseClientLine(raw.trimEnd());
    if (!line) return false;
    const area = line.level === 'DEBUG' ? generatedArea(line.message) : undefined;
    if (area) {
      const instance = /^Generating level (\d+) area "[\w-]+" with seed (\d+)\b/u.exec(line.message)!;
      const level = Number(instance[1]);
      const seed = instance[2]!;
      if (this.active?.pid === line.pid && this.active.visit.area === area && this.active.seed === seed) return false;
      if (this.active?.pid === line.pid && gateObjectives(this.active.visit.area, area).includes('bosses')) this.confirmBoss();
      const previous=this.active?.pid===line.pid?this.active.visit:undefined;
      this.finish(now);
      if (/(?:_town$|^hideout|^g_endgame_town$)/u.test(area)) return true;
      const instanceKey=`${line.pid}:${area}:${seed}`;
      const found=this.history.findIndex(visit=>visit.instanceKey===instanceKey);
      const activity=farmActivity(area,level);
      const child=['expedition','sekhema','chaos','temple'].includes(activity);
      const parentId=child&&previous&&previous.activity!==activity?(previous.parentId??previous.id):undefined;
      const visit=found>=0?this.history.splice(found,1)[0]!:{ id:`run-${instanceKey}`,instanceKey,area,activity,...(parentId?{parentId}:{}),level,startedAt:now,durationMs:0,deaths:0,levelUps:0,bossConfirmations:0 };
      this.active = { pid: line.pid, seed, runningSince: now, visit };
      this.checkpoint(now,true);
      return true;
    }
    if (!this.active || line.pid !== this.active.pid || line.level !== 'INFO') return false;
    const title = /^: (?:You have entered|Вы вошли в) (.+?)\.?$/iu.exec(line.message)?.[1];
    if (title && this.active.visit.level >= 65 && !/^g[1-6]_/u.test(this.active.visit.area)) {
      const atlas = matchAtlasTitle(title);
      if (atlas) {this.active.visit.atlasId = atlas;this.active.visit.activity='atlas';}
    }
    if(title){this.active.visit.title=title.slice(0,120);this.checkpoint(now,true);return true;}
    if (logObjectives(this.active.visit.area, line).includes('bosses')) return this.confirmBoss();
    if (/^: [\p{L}\p{N}_-]+ (?:has been slain|погиб(?:ла)?|был(?:а)? убит(?:а)?)\.$/u.test(line.message)) {
      this.active.visit.deaths += 1;
      return true;
    }
    if (/^: [\p{L}\p{N}_-]+(?: \([^)]+\))? is now level \d+\.$/u.test(line.message)) {
      this.active.visit.levelUps += 1;
      return true;
    }
    return false;
  }

  private confirmBoss(): boolean {
    if (!this.active || this.active.visit.bossConfirmations) return false;
    this.active.visit.bossConfirmations = 1;
    return true;
  }
}
