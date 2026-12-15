import {stripFilterExportNotice} from '../../../src/core/features/filter-export-notice';
import { expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { defaultFilterDirectory, saveLootFilter } from '../../../src/main/loot-filter-store';
import { defaultLootRule, renderLootRule } from '../../../src/core/features/loot-filter';
import { inspectCraft } from '../../../src/core/features/crafting';

it('builds exact base rules and rejects injected filter commands', () => {
  const rule = { ...defaultLootRule(), base: 'Iron Ring', rarity: 'Rare' as const, minLevel: 82 };
  expect(renderLootRule(rule)).toContain('BaseType == "Iron Ring"');
  expect(renderLootRule(rule)).toContain('ItemLevel >= 82');
  expect(() => renderLootRule({ ...rule, base: 'Iron Ring"\nHide' })).toThrow();
});
it('writes the selected melody and volume and refuses unsafe custom sound paths', () => {
  const rule = { ...defaultLootRule(), base: 'Gold', sound: 7, volume: 120 };
  expect(renderLootRule(rule)).toContain('PlayAlertSound 7 120');
  const file = 'ExileCompass-alert-' + 'a'.repeat(20) + '.mp3';
  expect(renderLootRule({ ...rule, soundFile: file })).toContain('CustomAlertSound "' + file + '" 120');
  expect(renderLootRule({ ...rule, soundFile: file })).not.toContain('PlayAlertSound');
  expect(renderLootRule({ ...rule, show: false })).not.toContain('PlayAlertSound');
  expect(() => renderLootRule({ ...rule, soundFile: '../sound.mp3' })).toThrow();
  expect(() => renderLootRule({ ...rule, volume: 301 })).toThrow();
});
it('exports custom sounds alongside the filter and rejects tampered data', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'exile-filter-audio-'));
  try {
    const bytes = Buffer.from('RIFF0000WAVEdata');
    const name = 'ExileCompass-alert-' + createHash('sha256').update(bytes).digest('hex').slice(0,20) + '.wav';
    const assets = [{ name, data: bytes.toString('base64') }];
    const text = renderLootRule({ ...defaultLootRule(), base: 'Gold', soundFile: name });
    const result = saveLootFilter(dir, text, assets);
    expect(fs.readFileSync(path.join(dir,name))).toEqual(bytes);
    expect(fs.readFileSync(result.file, 'utf8')).toContain(name);
    expect(() => saveLootFilter(dir, 'Hide', [{ name, data: Buffer.from('invalid').toString('base64') }])).toThrow();
    expect(stripFilterExportNotice(fs.readFileSync(result.file, 'utf8'))).toBe(text);
    expect(fs.readFileSync(result.file,'utf8')).toContain('Copyright (c) 2026 Nicolayka');
    expect(() => saveLootFilter(dir, 'Hide', [{ ...assets[0]!, name: '../outside.wav' }])).toThrow();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

it('saves a filter copy and preserves a backup before replacing it', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'exile-filter-'));
  try {
    const file = path.join(dir,'ExileCompass.filter');
    fs.writeFileSync(file, 'Show\n    BaseType "Gold"\n');
    const result = saveLootFilter(dir, 'Hide\n    BaseType "Iron Ring"\n');
    expect(fs.readFileSync(result.backup!, 'utf8')).toContain('Gold');
    expect(fs.readFileSync(result.file, 'utf8')).toContain('Iron Ring');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

it('counts grouped affixes once and restricts corrupted crafting', () => {
  const raw = 'Item Class: Rings\nRarity: Magic\nIron Ring\n--------\nItem Level: 80\n--------\n{ Prefix Modifier "Healthy" (Tier: 3) }\n+30 to maximum Life\n+10 to maximum Mana';
  const craft = inspectCraft(raw)!;
  expect(craft.prefixes).toHaveLength(1);
  expect(craft.action).toBe('craft.augment');
  expect(inspectCraft(raw + '\n--------\nCorrupted')!.action).toBe('craft.locked');
  expect(inspectCraft(raw + '\n--------\nNote: ~b/o 2 exalted')?.item.baseType).toBe('Iron Ring');
  expect(inspectCraft('not an item')).toBeNull();
  expect(inspectCraft('Item Class: Rings\nIron Ring')).toBeNull();
});
it('refuses missing required dependencies or self-imports before replacing a working filter',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'exile-filter-dependencies-'));const file=path.join(dir,'ExileCompass.filter');
 try{
  const original='# working\nShow\n';fs.writeFileSync(file,original);
  expect(()=>saveLootFilter(dir,'Hide\n    BaseType == "Iron Ring"\nImport "missing.filter"')).toThrow('Filter dependency missing');expect(fs.readFileSync(file,'utf8')).toBe(original);
  expect(()=>saveLootFilter(dir,'Hide\nImport "ExileCompass.filter" Optional')).toThrow('Filter imports itself');expect(fs.readFileSync(file,'utf8')).toBe(original);
  expect(()=>saveLootFilter(dir,'Show\n    CustomAlertSound "missing.wav" 100')).toThrow('Filter dependency missing');expect(fs.readFileSync(file,'utf8')).toBe(original);
  fs.writeFileSync(path.join(dir,'base.filter'),'Show');
  const result=saveLootFilter(dir,'Import "base.filter"');expect(fs.readFileSync(result.backup!,'utf8')).toBe(original);
  expect(()=>saveLootFilter(dir,'Show\nImport "optional.filter" Optional\n    CustomAlertSoundOptional "optional.mp3" 100')).not.toThrow();
 }finally{if(path.dirname(dir)!==os.tmpdir())throw Error('Unsafe test cleanup');fs.rmSync(dir,{recursive:true,force:true});}
});

it('defaults to the current user Documents game folder and still saves to an explicitly chosen directory',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'filter-default-'));
 try {
  const documents=path.join(root,'OneDrive','Documents');
  const directory=defaultFilterDirectory(documents);
  expect(directory).toBe(path.join(documents,'My Games','Path of Exile 2'));
  expect(fs.statSync(directory).isDirectory()).toBe(true);
  expect(defaultFilterDirectory(documents)).toBe(directory);
  const other=path.join(root,'Other');fs.mkdirSync(other);
  const saved=saveLootFilter(other,'Show\n',[],'Custom');
  expect(saved.file).toBe(path.join(other,'ExileCompass-Custom.filter'));
  expect(fs.readdirSync(directory)).toEqual([]);
 } finally { fs.rmSync(root,{recursive:true,force:true}); }
});
