import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { SearchToolsStore } from '../../src/main/search-tools-store';
const dirs: string[] = [];
function store() { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marketritual-tools-')); dirs.push(dir); const file = path.join(dir, 'search-tools.json'); return { file, book: new SearchToolsStore(file) }; }
afterEach(() => { for (const dir of dirs.splice(0)) { if (path.dirname(path.resolve(dir)) !== path.resolve(os.tmpdir()) || !path.basename(dir).startsWith('marketritual-tools-')) throw new Error('Invalid test directory'); fs.rmSync(dir, { recursive: true, force: true }); } });
it('persists exclusions and templates across store instances', () => {
  const { book, file } = store(); expect(book.load()).toEqual({ excluded: [], templates: [] });
  book.save({ excluded: ['Seller#1234'], templates: [{ id: 'one', name: 'Shield', itemClass: 'Body Armours', filters: [{ id: 'property.es', label: 'Shield', min: 100 }] }] });
  expect(new SearchToolsStore(file).load()).toEqual(book.load());
  book.save({ excluded: [], templates: [] }); expect(book.load()).toEqual({ excluded: [], templates: [] });
});
it('rejects invalid filters and duplicate accounts without replacing saved data', () => {
  const { book } = store(); book.save({ excluded: ['Seller'], templates: [] });
  expect(() => book.save({ excluded: ['Seller', 'seller'], templates: [] })).toThrow();
  expect(() => book.save({ excluded: [], templates: [{ id: 'one', name: 'x', itemClass: 'x', filters: [{ id: 'property.es', label: 'x', min: 20, max: 10 }] }] })).toThrow();
  expect(book.load().excluded).toEqual(['Seller']);
});
