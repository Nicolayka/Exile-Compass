import { campaignGuide, generatedArea } from './area-guide';
import { clientCharacter, clientLogOpening } from './area-progress';
import { campaignGrant, rewardIdForGrant } from './campaign-reward-signals';
import { parseClientLine } from '../platform/client-log/line';

export function isRewardHistoryLine(raw: string): boolean {
  return raw.includes('Generating level ') || raw.includes(' has received ') || raw.includes(' получили ') ||
    raw.includes(' has unknown build of path: None') || raw.includes('LOG FILE OPENING');
}

export class CampaignRewardHistory {
  private readonly visitsByCharacter = new Map<string, Set<string>>();
  private readonly rewardsByCharacter = new Map<string, Set<string>>();
  private pid: number | undefined;
  private area: string | undefined;
  private character: string | undefined;

  observe(raw: string): void {
    if (!isRewardHistoryLine(raw)) return;
    raw = raw.trimEnd();
    if (clientLogOpening.test(raw)) {
      this.pid = this.area = this.character = undefined;
      return;
    }
    const line = parseClientLine(raw);
    if (!line) return;
    if (this.pid !== line.pid) {
      this.pid = line.pid;
      this.area = this.character = undefined;
    }
    const character = clientCharacter.exec(line.message)?.[1];
    if (character) this.character = character;
    const area = line.level === 'DEBUG' ? generatedArea(line.message) : undefined;
    if (area) {
      this.area = area;
      if (this.character && campaignGuide[area]) {
        const visits = this.visitsByCharacter.get(this.character) ?? new Set<string>();
        visits.delete(area);
        visits.add(area);
        this.visitsByCharacter.set(this.character, visits);
      }
    }
    const grant = campaignGrant(line);
    if (!grant) return;
    this.character = grant.character;
    const id = this.area ? rewardIdForGrant(this.area, grant.bonus) : undefined;
    if (!id) return;
    const rewards = this.rewardsByCharacter.get(grant.character) ?? new Set<string>();
    rewards.add(id);
    this.rewardsByCharacter.set(grant.character, rewards);
  }

  currentCharacter(pid:number):string|undefined { return this.pid===pid?this.character:undefined; }

  received(pid: number, id: string): boolean {
    return this.pid === pid && !!this.character && this.rewardsByCharacter.get(this.character)?.has(id) === true;
  }

  visited(pid: number): string[] | undefined {
    return this.pid === pid && this.character ? [...(this.visitsByCharacter.get(this.character) ?? [])].reverse() : undefined;
  }

  currentArea(pid: number): string | undefined {
    return this.pid === pid ? this.area : undefined;
  }
}
