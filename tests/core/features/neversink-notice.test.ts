import { it, expect } from 'vitest';
import { neverSinkLicense, licensedNeverSinkFilter } from '../../../src/core/features/neversink-notice';
import { defaultLootRule } from '../../../src/core/features/loot-filter';
import { readLootFilter, serializeLootFilter } from '../../../src/core/features/loot-filter-document';
it('preserves the complete NeverSink license and original filter when adding, reloading and removing custom rules',()=>{
 const original='# Original author header\r\n# Path of Exile 2\r\nShow\r\n';
 const source=licensedNeverSinkFilter(original);
 expect(source.endsWith(original)).toBe(true);
 expect(source).toContain('# Copyright (c) 2026 NeverSink');
 for(const line of neverSinkLicense.split(/\r?\n/u))expect(source).toContain('# '+line);
 expect(licensedNeverSinkFilter(source)).toBe(source);
 const output=serializeLootFilter([{...defaultLootRule(),base:'Iron Ring'}],source);
 const restored=readLootFilter(output);
 expect(restored.source).toBe(source);
 expect(serializeLootFilter([],restored.source)).toBe(source);
});
