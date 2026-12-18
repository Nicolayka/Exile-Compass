import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { ProfileStorage } from '../../src/main/profile-storage';

const temporary: string[] = [];
afterEach(() => {
  for (const directory of temporary.splice(0)) fs.rmSync(directory, { recursive: true, force: true });
});

it('copies a legacy profile to the game directory once and preserves both the source and newer settings', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'marketritual-profile-'));
  temporary.push(root);
  const legacy = path.join(root, 'AppData');
  const game = path.join(root, 'Path of Exile 2');
  const profile = new ProfileStorage(legacy);
  for (const file of ['settings.json', 'saved-searches.json', 'search-tools.json', 'farm-journal.json', 'recent-filters.json', 'campaign-rewards.json', 'logs/latest.log', 'logs/tauri-service.log', 'catalogs/item-bases.ru.json', 'campaign-map-samples/sample.png', 'campaign-map-samples/sample.json', 'runtime/node.exe']) {
    const target = path.join(legacy, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, file);
  }
  profile.activate(game);
  expect(profile.directory).toBe(path.join(game,'ExileCompass'));
  expect(profile.rememberedInstall()).toBe(game);
  for (const file of ['settings.json', 'saved-searches.json', 'search-tools.json', 'farm-journal.json', 'recent-filters.json', 'campaign-rewards.json', 'logs/latest.log', 'logs/tauri-service.log', 'catalogs/item-bases.ru.json', 'campaign-map-samples/sample.png', 'campaign-map-samples/sample.json']) {
    expect(fs.readFileSync(profile.file(file), 'utf8')).toBe(file);
    expect(fs.readFileSync(path.join(legacy, file), 'utf8')).toBe(file);
  }
  expect(fs.existsSync(profile.file('runtime', 'node.exe'))).toBe(false);
  fs.writeFileSync(profile.file('settings.json'), 'updated');
  new ProfileStorage(legacy).activate(game);
  expect(fs.readFileSync(profile.file('settings.json'), 'utf8')).toBe('updated');
});

it('migrates the old game profile before fallback data and never overwrites a newer ExileCompass profile',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'profile-rename-'));temporary.push(root);
 const game=path.join(root,'Game'),legacy=path.join(game,'MarketRitual'),current=path.join(game,'ExileCompass');
 const fallback=path.join(root,'AppData','ExileCompass');
 fs.mkdirSync(legacy,{recursive:true});fs.mkdirSync(fallback,{recursive:true});
 fs.writeFileSync(path.join(legacy,'settings.json'),'old-game-settings');
 fs.writeFileSync(path.join(fallback,'settings.json'),'older-fallback-settings');
 fs.writeFileSync(path.join(legacy,'companion.json'),'history-and-layouts');
 fs.writeFileSync(path.join(legacy,'farm-journal.json'),'farm-history');
 fs.mkdirSync(path.join(legacy,'logs'));fs.writeFileSync(path.join(legacy,'logs','latest.log'),'log');
 const profile=new ProfileStorage(fallback);
 expect(profile.existingProfile(game)).toBe(legacy);profile.activate(game);
 expect(profile.directory).toBe(current);expect(fs.readFileSync(profile.file('settings.json'),'utf8')).toBe('old-game-settings');
 expect(fs.readFileSync(profile.file('companion.json'),'utf8')).toBe('history-and-layouts');
 expect(fs.readFileSync(profile.file('farm-journal.json'),'utf8')).toBe('farm-history');
 expect(fs.readFileSync(profile.file('logs','latest.log'),'utf8')).toBe('log');
 fs.writeFileSync(profile.file('settings.json'),'new-settings');
 const restarted=new ProfileStorage(fallback);expect(restarted.existingProfile(game)).toBe(current);restarted.activate(game);
 expect(fs.readFileSync(profile.file('settings.json'),'utf8')).toBe('new-settings');
 expect(fs.readFileSync(path.join(legacy,'settings.json'),'utf8')).toBe('old-game-settings');
});

it('migrates the old AppData locator and settings before game discovery without moving runtime binaries',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'appdata-rename-'));temporary.push(root);
 const legacy=path.join(root,'MarketRitual'),current=path.join(root,'ExileCompass'),game=path.join(root,'Game');
 fs.mkdirSync(path.join(legacy,'startup'),{recursive:true});
 fs.writeFileSync(path.join(legacy,'settings.json'),'personal-settings');
 fs.writeFileSync(path.join(legacy,'game-storage.json'),JSON.stringify({installDir:game}));
 fs.writeFileSync(path.join(legacy,'startup','game-launcher.json'),'startup-config');
 fs.mkdirSync(path.join(legacy,'runtime'));fs.writeFileSync(path.join(legacy,'runtime','node.exe'),'old-runtime');
 const profile=new ProfileStorage(current);
 expect(profile.rememberedInstall()).toBe(game);
 expect(fs.readFileSync(profile.file('settings.json'),'utf8')).toBe('personal-settings');
 expect(fs.readFileSync(profile.file('startup','game-launcher.json'),'utf8')).toBe('startup-config');
 expect(fs.existsSync(profile.file('runtime','node.exe'))).toBe(false);
 expect(fs.existsSync(path.join(legacy,'settings.json'))).toBe(true);
});

it('keeps the active profile and leaves the locator absent when the destination cannot be created', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'marketritual-profile-'));
  temporary.push(root);
  const profile = new ProfileStorage(path.join(root, 'AppData'));
  const blocked = path.join(root, 'blocked');
  fs.writeFileSync(blocked, 'file');
  expect(() => profile.activate(blocked)).toThrow();
  expect(profile.directory).toBe(profile.fallback);
  expect(profile.rememberedInstall()).toBeNull();
});

it('migrates nested sample instances and keeps colliding generations separate',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'profile-samples-'));temporary.push(root);const source=path.join(root,'Source'),game=path.join(root,'Game'),target=path.join(game,'ExileCompass');
 const name='g1_2 - Clearfell';for(const [base,identity,value] of [[source,'old-instance','old'],[target,'new-instance','new']]){const dir=path.join(base!,'campaign-map-samples',name);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'instance.json'),identity!);fs.writeFileSync(path.join(dir,'sample.png'),value!);}
 const profile=new ProfileStorage(source);profile.activate(game);expect(fs.readFileSync(profile.file('campaign-map-samples',name,'sample.png'),'utf8')).toBe('new');expect(fs.readFileSync(profile.file('campaign-map-samples',name+' (2)','sample.png'),'utf8')).toBe('old');profile.activate(game,source);expect(fs.readdirSync(profile.file('campaign-map-samples')).sort()).toEqual([name,name+' (2)']);
});
