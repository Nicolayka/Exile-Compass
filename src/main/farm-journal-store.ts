import fs from 'node:fs';
import { atlasMaps } from '../core/features/atlas-guide';
import type { FarmVisit } from '../core/features/farm-journal';

export function readFarmHistory(file: string): FarmVisit[] {
  if (!fs.existsSync(file)) return [];
  if (fs.statSync(file).size > 128_000) throw new Error('Invalid farm journal size');
  const data = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
  if (!Array.isArray(data)) throw new Error('Invalid farm journal');
  return data.slice(0, 100).filter((entry): entry is FarmVisit => entry && typeof entry.area === 'string' &&
    /^[\w-]{1,120}$/u.test(entry.area) &&
    (entry.atlasId === undefined || Object.hasOwn(atlasMaps, entry.atlasId)) &&
    ['level', 'startedAt', 'durationMs', 'deaths', 'levelUps', 'bossConfirmations'].every(key =>
      Number.isSafeInteger(entry[key]) && entry[key] >= 0));
}

export function writeFarmHistory(file: string, history: FarmVisit[]): void {
  const temporary = `${file}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(history), 'utf8');
  fs.renameSync(temporary, file);
}
