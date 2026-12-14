import { parseClientLine } from '../platform/client-log/line';
import { matchAtlasTitle, type AtlasId } from './atlas-guide';
import { generatedArea } from './area-guide';
import { gateObjectives, logObjectives } from './area-progress';

export type FarmSettings = { enabled: boolean; opacity: number };
export const defaultFarmSettings: FarmSettings = { enabled: false, opacity: 90 };
export function validFarmSettings(value: unknown): value is FarmSettings {
  if (!value || typeof value !== 'object') return false;
  const { enabled, opacity } = value as FarmSettings;
  return typeof enabled === 'boolean' && Number.isInteger(opacity) && opacity >= 30 && opacity <= 100;
}

export type FarmVisit = {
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

  constructor(history: FarmVisit[] = [], private readonly persist: (history: FarmVisit[]) => void = () => {}) {
    this.history = history.slice(0, 100);
  }

  snapshot(opacity: number): FarmView {
    return { current: this.active?.visit ?? null, history: this.history.slice(0, 20), opacity, runningSince: this.active?.runningSince ?? null };
  }

  get activePid(): number | undefined { return this.active?.pid; }

  setPaused(paused: boolean, now: number): boolean {
    if (!this.active || paused === (this.active.runningSince === null)) return false;
    if (paused) this.updateDuration(now);
    else this.active.runningSince = now;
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
      this.finish(now);
      if (/(?:_town$|^hideout|^g_endgame_town$)/u.test(area)) return true;
      this.active = { pid: line.pid, seed, runningSince: now, visit: { area, level, startedAt: now, durationMs: 0, deaths: 0, levelUps: 0, bossConfirmations: 0 } };
      return true;
    }
    if (!this.active || line.pid !== this.active.pid || line.level !== 'INFO') return false;
    const title = /^: (?:You have entered|Вы вошли в) (.+?)\.?$/iu.exec(line.message)?.[1];
    if (title && this.active.visit.level >= 65 && !/^g[1-6]_/u.test(this.active.visit.area)) {
      const atlas = matchAtlasTitle(title);
      if (atlas) this.active.visit.atlasId = atlas;
    }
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
