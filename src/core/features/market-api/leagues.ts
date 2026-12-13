import en from '../../../../data/leagues.en.json';
import ru from '../../../../data/leagues.ru.json';
import type { Lang } from '../../../shared/types';
export type League = { id: string; text: string; realm: string };
export function parseLeagues(payload: unknown): League[] {
  const result = (payload as { result?: unknown })?.result;
  if (!Array.isArray(result)) throw new Error('Invalid league catalog');
  const entries = result.filter((entry): entry is League => !!entry && typeof entry.id === 'string' && entry.id.length > 0 && entry.id.length < 200 && typeof entry.text === 'string' && entry.realm === 'poe2');
  if (!entries.length) throw new Error('Empty league catalog');
  return [...new Map(entries.map(entry => [entry.id, { id: entry.id, text: entry.text, realm: entry.realm }])).values()];
}
export function bundledLeagues(lang: Lang): League[] { return (lang === 'ru' ? ru : en).entries.map(entry => ({ ...entry })); }
export function leagueLabel(league: League, lang: Lang, entries: League[]): string {
  if (lang === 'ru' && league.id.startsWith('HC ') && league.text === league.id) {
    const base = entries.find(entry => entry.id === league.id.slice(3));
    if (base) return base.text + ' — Одна жизнь';
  }
  return league.text;
}
/** Only explicit system metadata is accepted. Player chat/trade messages never establish own league. */
export function leagueFromLog(message: string, entries: League[]): string | null {
  const value = /^(?:League|Лига)\s*:\s*["“]?(.+?)["”]?\s*$/u.exec(message)?.[1]
    ?? /^Generating level .*\bleague ["']([^"']+)["']/u.exec(message)?.[1];
  if (!value) return null;
  return entries.find(entry => entry.id === value || entry.text === value)?.id ?? null;
}
