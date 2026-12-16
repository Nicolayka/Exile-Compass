import data from '../../../data/sekhema-catalog.json';
import type { Lang } from '../../shared/types';

export type SekhemaCategory = 'room' | 'reward' | 'affliction' | 'boon' | 'pledge';
export const sekhemaCatalog = data.entries;
export type SekhemaEntry = typeof sekhemaCatalog[number];
const byId = new Map(sekhemaCatalog.map(entry => [entry.id, entry]));
export const sekhemaEntry = (id: string) => byId.get(id);
export const sekhemaText = (entry: SekhemaEntry, language: Lang) => ({
  name: entry[language].name.replace(/\{\d+\}/g, '…'),
  description: entry[language].description.replace(/\{\d+\}/g, '…'),
});
export function sekhemaRoomText(entry: SekhemaEntry, language: Lang) {
  const text = sekhemaText(entry, language);
  if (entry.category === 'affliction') text.name = (language === 'ru'
    ? 'Накладывает на вас проклятие при входе: ' : 'Afflicts you on entering: ') + text.name;
  if (entry.category === 'boon') text.name = (language === 'ru'
    ? 'Дарует благословение: ' : 'Grants a Boon: ') + text.name;
  return text;
}

export function validSekhemaSelection(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= 24 && new Set(value).size === value.length &&
    value.every(id => typeof id === 'string' && id.length <= 100 && /^[a-z]+:[a-z0-9-]+$/.test(id));
}

export function sekhemaScores(ids: readonly string[]): { risk: number; reward: number } {
  let risk = 0, reward = 0;
  for (const id of new Set(ids)) {
    const entry = byId.get(id);
    if (!entry) continue;
    const value = entry.major ? 3 : 1;
    if (entry.category === 'affliction' || entry.category === 'pledge') risk += value;
    if (['reward', 'boon', 'pledge'].includes(entry.category)) reward += value;
  }
  return { risk, reward };
}
