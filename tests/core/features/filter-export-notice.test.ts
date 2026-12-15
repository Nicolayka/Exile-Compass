import {it,expect} from 'vitest';
import {licensedFilterExport,stripFilterExportNotice} from '../../../src/core/features/filter-export-notice';
import {licensedFilterPreset} from '../../../src/core/features/filter-preset-notice';
import {serializeHiddenTypes,readHiddenTypes} from '../../../src/core/features/loot-filter-hidden-types';
import {writeFilterEdits,readFilterEdits} from '../../../src/core/features/filter-update';
it('adds the app license and repository once without replacing third-party notices or changing rules',()=>{
 const raw='# Author license stays here\nShow\n';const exported=licensedFilterExport(raw);
 expect(exported).toContain('# Copyright (c) 2026 Nicolayka');expect(exported).toContain('# https://github.com/Nicolayka/Exile-Compass');expect(exported).toContain('# MIT License');expect(exported).toContain('# Permission is hereby granted');expect(exported.endsWith(raw)).toBe(true);
 expect(exported.slice(0,-raw.length).split('\n').every(line=>!line||line.startsWith('#'))).toBe(true);
 expect(licensedFilterExport(exported)).toBe(exported);expect(stripFilterExportNotice(exported)).toBe(raw);expect(stripFilterExportNotice(exported.replace(/\n/gu,'\r\n'))).toBe(raw.replace(/\n/gu,'\r\n'));
});
it('preserves editable sample rules, tracked edits and BOM across an exported-file reload',()=>{
 const hidden=[{base:'',group:'traps' as const,rarity:'Magic' as const}];const source='\uFEFF# Original source\nShow\n';
 const text=writeFilterEdits(serializeHiddenTypes(hidden,source),[],true);const output=licensedFilterExport(text);expect(output.startsWith('\uFEFF')).toBe(true);
 const tracked=readFilterEdits(stripFilterExportNotice(output));expect(readHiddenTypes(tracked.source)).toEqual({source,hidden});
});
it('attributes the community filter to its own authors rather than NeverSink',()=>{
 const preset={id:'community-market' as const,version:'hash',publishedAt:'2026-12-15',text:'Show\n'};const exported=licensedFilterPreset(preset);
 expect(exported).toContain('PoE2 Community Loot Filter Contributors');expect(exported).toContain('KenSnyderCode/Path-of-Filter');expect(exported).not.toContain('NeverSink');expect(licensedFilterPreset({...preset,text:exported})).toBe(exported);
});
