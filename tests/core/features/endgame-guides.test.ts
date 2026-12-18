import { expect, it } from 'vitest';
import { atlasAverage, atlasMapIds, atlasMaps, matchAtlasArea, matchAtlasScreen, matchAtlasTitle } from '../../../src/core/features/atlas-guide';
import { campaignRoute } from '../../../src/core/features/campaign-route';
import { matchesRelic, readRelic } from '../../../src/core/features/sekhema-relics';

it('recognizes localized Atlas names and abstains if multiple maps are visible', () => {
  expect(matchAtlasScreen(['Бонусы области', 'Цветущий луг'])).toBe('bloomingfield');
  expect(matchAtlasScreen(['Crypt', 'Creek'])).toBeUndefined();
  expect(matchAtlasScreen(['Cryptic field'])).toBeUndefined();
  const visit = { area: 'MapCrypt', durationMs: 120_000, startedAt: 0, deaths: 0, levelUps: 0, bossConfirmations: 0, level: 65 };
  expect(atlasAverage('crypt', [visit, { ...visit, area: 'unmapped_id', atlasId: 'crypt', durationMs: 60_000 }, { ...visit, area: 'MapCreek' }]))
    .toEqual({ count: 2, durationMs: 90_000 });
});

it('covers the 1.0 Atlas pool and keeps ambiguous display names distinct', () => {
  expect(atlasMapIds).toHaveLength(138);
  expect(atlasMaps.academy.layout).toBe('unknown');
  expect(atlasMaps.theironcitadel.boss[0]).toContain('Жеонор');
  expect(matchAtlasTitle('Ручей')).toBeUndefined();
  expect(matchAtlasScreen(['Ручей'])).toBeUndefined();
  expect(matchAtlasTitle('Хибары')).toBeUndefined(); // obsolete temporary redirect, current RU name unverified
  expect(matchAtlasTitle('Spring')).toBe('spring');
  expect(matchAtlasTitle('Creek')).toBe('creek');
  for (const id of atlasMapIds) {
    const { name, area } = atlasMaps[id];
    expect(matchAtlasTitle(name[1])).toBe(id);
    if (area) expect(matchAtlasArea(area)).toBe(id);
  }
});

it('keeps re-enabled 1.0.0c maps distinct from their former temporary destinations',()=>{
 for(const name of ['Cabaret','Cloister','Colony','Domicile','Ghetto','Mausoleum','Mezzanine','Plaza','Septic','Wharf']){
  const id=name.toLowerCase();expect(matchAtlasTitle(name)).toBe(id);
  if(name!=='Colony')expect(matchAtlasArea('Map'+name)).toBe(id);
 }
 expect(atlasMaps.cabaret.boss[1]).toBe('Valentino, the Bohemian');
 expect(atlasMaps.wharf.boss[1]).toBe('Raynor, the Subjugator');
 expect(atlasMaps.cabaret.layout).toBe('unknown');
 expect(matchAtlasArea('MapHideoutEstate_Claimable')).toBe('estatehideout');
 for(const old of ['Кабаре','Обитель','Хибары','Площадь','Мезанин','Подполье','Пристань'])expect(matchAtlasTitle(old)).toBeUndefined();
 expect(atlasAverage('wharf',[{area:'MapPort',atlasId:'port',durationMs:60000,startedAt:0,deaths:0,levelUps:0,bossConfirmations:0,level:65}])).toBeNull();
});

it('shows only rewards in current or visited areas that the journal has not confirmed', () => {
  const route = campaignRoute('g1_4', id => id === 'beira', ['g1_2']);
  expect(route.next).toBe('g1_5');
  expect(route.pending).toEqual([]);
  expect(campaignRoute('g1_4', () => false, ['g1_2']).pending.map(entry => entry.id)).toEqual(['beira']);
  expect(campaignRoute('g1_4').pending).toEqual([]);
});

it('reads relic bonuses and finds terms across their saved properties', () => {
  const relic = readRelic('Item Class: Relics\nRarity: Magic\nAmphora Relic\n--------\n15% increased maximum Honour\n+10% Honour Resistance');
  expect(relic?.mods).toHaveLength(2);
  expect(matchesRelic(relic!, 'maximum resistance')).toBe(true);
  expect(matchesRelic(relic!, 'gold')).toBe(false);
  expect(readRelic('Item Class: Wands\nRarity: Magic\nWand\n--------\n+10% Honour Resistance')).toBeNull();
});
