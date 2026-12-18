import fs from 'node:fs';
import { atlasMaps } from '../core/features/atlas-guide';
import { farmActivities, type FarmVisit } from '../core/features/farm-journal';
import currencies from '../../data/currencies.json';

export function readFarmHistory(file: string): FarmVisit[] {
  if (!fs.existsSync(file)) return [];
  if (fs.statSync(file).size > 1_000_000) throw new Error('Invalid farm journal size');
  const data = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
  if (!Array.isArray(data)) throw new Error('Invalid farm journal');
  return data.slice(0, 100).filter((entry): entry is FarmVisit => entry && typeof entry.area === 'string' &&
    /^[\w-]{1,120}$/u.test(entry.area) &&
    (entry.atlasId === undefined || Object.hasOwn(atlasMaps, entry.atlasId)) &&
    ['level', 'startedAt', 'durationMs', 'deaths', 'levelUps', 'bossConfirmations'].every(key =>
      Number.isSafeInteger(entry[key]) && entry[key] >= 0) &&
    ['id','instanceKey','parentId'].every(key=>entry[key]===undefined||typeof entry[key]==='string'&&/^[\w:-]{1,200}$/u.test(entry[key])) &&
    ['note','title'].every(key=>entry[key]===undefined||typeof entry[key]==='string'&&entry[key].length<=300) &&
    (entry.activity===undefined||farmActivities.includes(entry.activity)) &&
    (entry.mechanics===undefined||Array.isArray(entry.mechanics)&&entry.mechanics.length<=8&&entry.mechanics.every((id:unknown)=>farmActivities.includes(id as never))) &&
    (entry.kills===undefined||entry.kills&&entry.kills.source==='manual'&&[entry.kills.start,entry.kills.end].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e12)&&entry.kills.end>=entry.kills.start) &&
    (entry.experience===undefined||entry.experience&&entry.experience.source==='manual'&&[entry.experience.start,entry.experience.end].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e12)&&entry.experience.end>=entry.experience.start) &&
    (entry.currency===undefined||Array.isArray(entry.currency)&&entry.currency.length<=30&&entry.currency.every((c:NonNullable<FarmVisit['currency']>[number])=>c&&currencies.entries.some(entry=>entry.id===c.id)&&Number.isSafeInteger(c.amount)&&c.amount>0&&c.amount<=1e9&&c.source==='manual')));
}

export function writeFarmHistory(file: string, history: FarmVisit[]): void {
  const temporary = `${file}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(history), 'utf8');
  fs.renameSync(temporary, file);
}
