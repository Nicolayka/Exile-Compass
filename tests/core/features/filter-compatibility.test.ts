import {it,expect} from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {migrateFilterBases} from '../../../src/core/features/filter-compatibility';
import {defaultLootRule} from '../../../src/core/features/loot-filter';
import {serializeLootFilter,readLootFilter} from '../../../src/core/features/loot-filter-document';
import {serializeHiddenTypes,readHiddenTypes,capturedFilterCandidates} from '../../../src/core/features/loot-filter-hidden-types';
import {writeFilterEdits,readFilterEdits,planFilterUpdate} from '../../../src/core/features/filter-update';
import {saveLootFilter} from '../../../src/main/loot-filter-store';
import {stripFilterExportNotice} from '../../../src/core/features/filter-export-notice';
it('migrates only exact active base tokens, preserving comments, BOM, line endings and unrelated assets',()=>{
 const text='\uFEFF# Crimson Copper copyright\r\nShow\r\n\tBaseType == "Crimson Copper" "Crimson Leather" "Crimson Silver" "Crimson Iron" "Scarlet Hide" # "Crimson Copper"\r\n    CustomAlertSound "Crimson Copper.mp3"\r\n# BaseType "Crimson Copper"\r\nShow\r\nBaseType "Crimson Copper Shard"';
 const result=migrateFilterBases(text);
 expect(result.text).toBe(text.replace('"Crimson Copper" "Crimson Leather" "Crimson Silver"','"Sanguar Resin" "Sanguar Thread" "Sanguar Oil"'));
 expect(result.changes.map(c=>c.count)).toEqual([1,1,1]);
 expect(migrateFilterBases(result.text)).toEqual({text:result.text,changes:[]});
});
it('keeps sample and grouped rules editable after export and reimport',()=>{
 const original=serializeHiddenTypes([{base:'Crimson Copper',rarity:'Normal'}],serializeLootFilter([{...defaultLootRule(),base:'Crimson Leather'}],'# Author MIT\nShow\n'));
 const migrated=migrateFilterBases(original).text;
 const samples=readHiddenTypes(migrated);expect(samples.hidden[0]?.base).toBe('Sanguar Resin');
 const parsed=readLootFilter(samples.source);expect(parsed.rules[0]?.base).toBe('Sanguar Thread');expect(parsed.source).toBe('# Author MIT\nShow\n');
});
it('recomputes verified update records and preserves appearance edits for the renamed upstream block',()=>{
 const original='Show\n    BaseType == "Crimson Copper"\n    SetFontSize 32';
 const local=original.replace('32','40');
 const migrated=migrateFilterBases(writeFilterEdits('\uFEFF'+local,[{original,local}])).text;
 const tracked=readFilterEdits(migrated);expect(tracked.verified).toBe(true);
 expect(tracked.edits[0]?.original).toContain('Sanguar Resin');
 const update=planFilterUpdate(original.replace('Crimson Copper','Sanguar Resin'),tracked.edits);
 expect(update.conflicts).toEqual([]);expect(update.source).toContain('SetFontSize 40');
});
it('applies compatibility at the file boundary and backs up the previous file',()=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'filter-compat-'));
 try{
  const file=path.join(directory,'ExileCompass.filter');const previous='Show\nBaseType "Crimson Copper"';fs.writeFileSync(file,previous);
  const result=saveLootFilter(directory,previous);
  expect(stripFilterExportNotice(fs.readFileSync(file,'utf8'))).toBe('Show\nBaseType "Sanguar Resin"');
  expect(fs.readFileSync(result.backup!,'utf8')).toBe(previous);
 }finally{fs.rmSync(directory,{recursive:true,force:true});}
});
it('recognizes the current currency names and maps old copied names to their current bases',()=>{
 for(const [old,current] of [['Crimson Copper','Sanguar Resin'],['Crimson Leather','Sanguar Thread'],['Crimson Silver','Sanguar Oil']])for(const base of [old,current])expect(capturedFilterCandidates('Item Class: Stackable Currency\nRarity: Currency\n'+base+'\n--------\nStack Size: 1/20')).toEqual([current]);
});
