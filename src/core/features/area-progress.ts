import { parseClientLine, type ClientLogLine } from '../platform/client-log/line';
import { generatedArea } from './area-guide';

export type GuideObjective = 'story' | 'side' | 'bosses' | 'reward';

// Only transitions through a story gate. Optional detours and repeat visits do not finish objectives.
const gates: Record<string, readonly [destination: string, ...marks: GuideObjective[]]> = {
  g1_1: ['g1_town', 'story', 'bosses'],
  g1_6: ['g1_7', 'story', 'bosses'],
  g3_17: ['g4_town', 'story', 'bosses'],
  g4_11_2: ['g5_1', 'story', 'bosses'],
  g5_16: ['g6_town', 'story', 'bosses'],
  g6_6_2: ['g_endgame_town', 'story', 'bosses'],
};

const dialogue: Record<string, readonly string[]> = {
  g1_12: ['The King in the Mists: We will meet again...', 'The King in the Mists: So long as you know me, I will always exist...'],
  g6_2: ['The Hooded One: I shall free her. Stand back.'],
  g6_3: ['The Hooded One: I will untether him. Stand back.'],
  g6_4: ['The Hooded One: I will free him. Stand back.'],
  g6_6_2: ['The Hooded One: And so at last... it is done!'],
};

const rewards: Record<string, readonly string[]> = {
  g1_2: ['+10% to Cold Resistance'],
  g3_6_1: ['+10% to Fire Resistance'],
  g3_7: ['+30 to Spirit', '+30 Spirit'],
};

export function gateObjectives(area: string, destination: string): readonly GuideObjective[] {
  const [next, ...objectives] = gates[area] ?? [];
  return next === destination ? objectives : [];
}

export function logObjectives(area: string, line: ClientLogLine): readonly GuideObjective[] {
  if (line.level !== 'INFO') return [];
  if (dialogue[area]?.includes(line.message)) return area === 'g1_12' ? ['side', 'bosses'] : ['bosses'];
  return rewardRecipient(area, line) ? ['bosses', 'reward'] : [];
}

export function rewardRecipient(area: string, line: ClientLogLine): string | undefined {
  if (line.level !== 'INFO') return undefined;
  const message = line.message.replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g, (_, token, label) => label ?? token);
  const match = /^: ([\p{L}\p{N}_-]+) has received (.+)\.$/u.exec(message);
  // Point grants can come from books carried from other zones.
  return match && rewards[area]?.includes(match[2]!) ? match[1] : undefined;
}

export const clientLogOpening = /^\d{4}[-/]\d{2}[-/]\d{2} \d{2}:\d{2}:\d{2} \*{5} LOG FILE OPENING \*{5}$/u;
export const clientCharacter = /^Character ([\p{L}\p{N}_-]+) has unknown build of path: None$/u;

export class AreaProgress {
  area: { id: string; pid: number } | null = null;
  private readonly marks = new Map<string, Set<GuideObjective>>();

  reset(): void {
    this.area = null;
    this.marks.clear();
  }

  completed(id: string): GuideObjective[] { return [...(this.marks.get(id) ?? [])]; }

  private mark(id: string, objectives: readonly GuideObjective[]): boolean {
    if (!objectives.length) return false;
    const marks = this.marks.get(id) ?? new Set<GuideObjective>();
    const before = marks.size;
    for (const objective of objectives) marks.add(objective);
    this.marks.set(id, marks);
    return before !== marks.size;
  }

  observe(raw: string): boolean {
    if (clientLogOpening.test(raw.trimEnd())) {
      this.reset();
      return true;
    }
    const line = parseClientLine(raw.trimEnd());
    if (!line) return false;
    const id = line.level === 'DEBUG' ? generatedArea(line.message) : undefined;
    if (id) {
      const previous = this.area;
      if (previous?.pid !== line.pid || id === 'g1_1') this.marks.clear();
      else if (previous) this.mark(previous.id, gateObjectives(previous.id, id));
      this.area = { id, pid: line.pid };
      return true;
    }
    if (!this.area || line.pid !== this.area.pid) return false;
    if (clientCharacter.test(line.message)) {
      if (!this.marks.size) return false;
      this.marks.clear();
      return true;
    }
    return this.mark(this.area.id, logObjectives(this.area.id, line));
  }
}
