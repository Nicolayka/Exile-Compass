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
  for (const file of ['settings.json', 'saved-searches.json', 'search-tools.json', 'farm-journal.json', 'logs/latest.log', 'logs/tauri-service.log', 'catalogs/item-bases.ru.json', 'runtime/node.exe']) {
    const target = path.join(legacy, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, file);
  }
  profile.activate(game);
  expect(profile.rememberedInstall()).toBe(game);
  for (const file of ['settings.json', 'saved-searches.json', 'search-tools.json', 'farm-journal.json', 'logs/latest.log', 'logs/tauri-service.log', 'catalogs/item-bases.ru.json']) {
    expect(fs.readFileSync(profile.file(file), 'utf8')).toBe(file);
    expect(fs.readFileSync(path.join(legacy, file), 'utf8')).toBe(file);
  }
  expect(fs.existsSync(profile.file('runtime', 'node.exe'))).toBe(false);
  fs.writeFileSync(profile.file('settings.json'), 'updated');
  new ProfileStorage(legacy).activate(game);
  expect(fs.readFileSync(profile.file('settings.json'), 'utf8')).toBe('updated');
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
