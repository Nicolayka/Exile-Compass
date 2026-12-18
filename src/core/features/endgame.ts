import {validTrialCaptureArea,type TrialCaptureArea} from './trial-capture-area';
import { validSekhemaSelection, sekhemaScores } from './sekhema-catalog';
import { validRiskCombinations, type RiskCombination } from './risk-combinations';
import { validRelicBoard, type RelicBoard } from './relic-packing';
import { validEmotionInventory } from './instilling';
import { validRelicSets, type RelicSet } from './relic-sets';
import { validRelics, type SavedRelic } from './sekhema-relics';
import type { ParsedItem } from './price-check/item-parser';

import { validFloorCalibration, type FloorCalibration } from './trial-scan';

export type TrialRoom = { id: number; from: string; name: string; risk: number; reward: number; blocked: boolean; typeId?: string; effects?: string[]; position?: {x:number;y:number}; projection?: {x:number;y:number;aspect:number;radius?:number} };
export type EndgameSettings = { trialAutoOpen?:boolean; trialCaptureArea?:TrialCaptureArea; relicBoard?:RelicBoard; riskCombinations?: RiskCombination[]; waystoneRules: string; trialRooms: TrialRoom[]; trialCalibration?: FloorCalibration; relics?: SavedRelic[]; atlasEnabled?: boolean; relicSets?: RelicSet[]; chaosRules?: string; instillingOwned?: Record<string,number> };

export const defaultEndgame = (): EndgameSettings => ({ waystoneRules: '', trialRooms: [] });

export function predecessors(room: TrialRoom): number[] {
  return room.from.trim() ? room.from.trim().split(/[\s,]+/).map(Number) : [0];
}

export function validEndgame(value: unknown): value is EndgameSettings {
  if (!value || typeof value !== 'object') return false;
  if((value as EndgameSettings).trialAutoOpen!==undefined&&typeof (value as EndgameSettings).trialAutoOpen!=='boolean')return false;
  if((value as EndgameSettings).trialCaptureArea!==undefined&&!validTrialCaptureArea((value as EndgameSettings).trialCaptureArea))return false;
  if ((value as EndgameSettings).riskCombinations !== undefined && !validRiskCombinations((value as EndgameSettings).riskCombinations)) return false;
  if ((value as EndgameSettings).relicBoard !== undefined && !validRelicBoard((value as EndgameSettings).relicBoard)) return false;
  const { waystoneRules, trialRooms, trialCalibration, relics, atlasEnabled, relicSets, chaosRules } = value as EndgameSettings;
  if (typeof waystoneRules !== 'string' || waystoneRules.length > 4000 || !Array.isArray(trialRooms) || trialRooms.length > 40) return false;
  if (chaosRules !== undefined && (typeof chaosRules !== 'string' || chaosRules.length > 4000)) return false;
  if (relicSets !== undefined && !validRelicSets(relicSets)) return false;
  if (atlasEnabled !== undefined && typeof atlasEnabled !== 'boolean') return false;
  if (relics !== undefined && !validRelics(relics)) return false;
  if (trialCalibration !== undefined && !validFloorCalibration(trialCalibration)) return false;
  if ((value as EndgameSettings).instillingOwned !== undefined && !validEmotionInventory((value as EndgameSettings).instillingOwned)) return false;
  const ids = new Set<number>();
  for (const room of trialRooms) {
    if (room?.projection !== undefined && (!room.projection || ![room.projection.x, room.projection.y, room.projection.aspect].every(Number.isFinite) || room.projection.x < 0 || room.projection.x > 1 || room.projection.y < 0 || room.projection.y > 1 || room.projection.aspect < .3 || room.projection.aspect > 6)) return false;
    if (room?.projection?.radius !== undefined && (!Number.isFinite(room.projection.radius) || room.projection.radius <= 0 || room.projection.radius > .25)) return false;
    if(room?.position!==undefined&&(!room.position||![room.position.x,room.position.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1200)))return false;
    if (room?.effects !== undefined && !validSekhemaSelection(room.effects)) return false;
    if (room?.typeId !== undefined && (typeof room.typeId !== 'string' || !/^room:[a-z0-9-]{1,90}$/.test(room.typeId))) return false;
    if (!room || !Number.isSafeInteger(room.id) || room.id < 1 || ids.has(room.id) ||
        typeof room.from !== 'string' || room.from.length > 120 || typeof room.name !== 'string' || room.name.length > 80 ||
        typeof room.blocked !== 'boolean' || ![room.risk, room.reward].every(score => Number.isInteger(score) && score >= 0 && score <= 5)) return false;
    ids.add(room.id);
  }
  return true;
}

type Route = { ids: number[]; risk: number; reward: number };

export function trialRoute(rooms: readonly TrialRoom[], target: number): { route?: Route; invalidRoom?: number } {
  const best = new Map<number, Route>([[0, { ids: [], risk: 0, reward: 0 }]]);
  const known = new Set([0]);
  for (const room of [...rooms].sort((a, b) => a.id - b.id)) {
    const links = predecessors(room);
    if (!links.every(id => known.has(id))) return { invalidRoom: room.id };
    known.add(room.id);
    if (room.blocked) continue;
    const reachable = links.flatMap(id => best.get(id) ?? []);
    const previous = reachable.sort((a, b) => a.risk - b.risk || b.reward - a.reward || a.ids.length - b.ids.length)[0];
    const scores = room.effects === undefined ? room : sekhemaScores(room.effects);
    if (previous) best.set(room.id, { ids: [...previous.ids, room.id], risk: previous.risk + scores.risk, reward: previous.reward + scores.reward });
  }
  return { route: best.get(target) };
}

function normalized(text: string): string {
  return text.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
}

export function dangerousWaystoneMods(item: Pick<ParsedItem, 'itemClass' | 'mods'>, rules: string): string[] {
  if (!/^(путевые камни|путевой камень|waystones?)$/u.test(normalized(item.itemClass))) return [];
  const phrases = rules.split(/\r?\n/).map(normalized).filter(Boolean);
  return [...new Set(item.mods.map(mod => mod.text).filter(text => phrases.some(phrase => normalized(text).includes(phrase))))];
}
