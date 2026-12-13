import { expect, it } from 'vitest';
import { bundledLeagues, leagueFromLog, leagueLabel, parseLeagues } from '../../../../src/core/features/market-api/leagues';
it('uses localized labels while keeping canonical API league IDs', () => {
  const ru = bundledLeagues('ru');
  expect(ru.find(entry => entry.id === 'Standard')?.text).toBe('Стандарт');
  expect(ru.find(entry => entry.id === 'Hardcore')?.text).toBe('Одна жизнь');
  const hc = ru.find(entry => entry.id.startsWith('HC '))!;
  expect(leagueLabel(hc, 'ru', ru)).toBe('Завоеватели Рэкласта — Одна жизнь');
  expect(bundledLeagues('en').find(entry => entry.id === 'Standard')?.text).toBe('Standard');
});
it('accepts explicit own league metadata and never infers it from a buyer whisper or area name', () => {
  const ru = bundledLeagues('ru');
  expect(leagueFromLog('Лига: Стандарт', ru)).toBe('Standard');
  expect(leagueFromLog('League: "Hardcore"', ru)).toBe('Hardcore');
  expect(leagueFromLog('Generating level 1 area "Town" with seed 1 league "Standard"', ru)).toBe('Standard');
  expect(leagueFromLog('@From Buyer: Hi, I want to buy in Standard', ru)).toBeNull();
  expect(leagueFromLog('You have entered Standard', ru)).toBeNull();
  expect(leagueFromLog('League: Unknown', ru)).toBeNull();
});
it('validates public league catalogs', () => {
  expect(parseLeagues({ result: [{ id: 'Standard', text: 'Стандарт', realm: 'poe2' }, { id: 'PoE1', text: 'PoE1', realm: 'pc' }] })).toEqual([{ id: 'Standard', text: 'Стандарт', realm: 'poe2' }]);
  expect(() => parseLeagues({ result: [] })).toThrow();
});
