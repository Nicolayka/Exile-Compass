import fs from 'node:fs';
import path from 'node:path';
import { accountKey, type SearchTools } from '../core/features/price-check/search-tools';

export class SearchToolsStore {
  constructor(private readonly location: string | (() => string)) {}
  private get file(): string { return typeof this.location === 'string' ? this.location : this.location(); }
  load(): SearchTools {
    if (!fs.existsSync(this.file)) return { excluded: [], templates: [] };
    if (fs.statSync(this.file).size > 1024 * 1024) throw new Error('Invalid search tools file');
    const data = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    this.validate(data); return data;
  }
  private validate(data: SearchTools): void {
    const text = (value: unknown, max: number): value is string => typeof value === 'string' && !!value.trim() && value.length <= max && !/[\r\n\0]/u.test(value);
    if (!data || !Array.isArray(data.excluded) || data.excluded.length > 1000 || !data.excluded.every(name => text(name, 150)) || !Array.isArray(data.templates) || data.templates.length > 100) throw new Error('Invalid search tools');
    if (new Set(data.excluded.map(accountKey)).size !== data.excluded.length || new Set(data.templates.map(t => t?.id)).size !== data.templates.length) throw new Error('Duplicate search tools');
    for (const t of data.templates) {
      if (!t || !text(t.id, 100) || !text(t.name, 80) || !text(t.itemClass, 200) || !Array.isArray(t.filters) || !t.filters.length || t.filters.length > 64) throw new Error('Invalid template');
      const ids = new Set<string>();
      for (const f of t.filters) {
        if (!f || !text(f.id, 200) || !/^[a-z]+\.[a-zA-Z0-9_]+$/.test(f.id) || !text(f.label, 5000) || ids.has(f.id)) throw new Error('Invalid template filter');
        ids.add(f.id);
        for (const bound of [f.min, f.max]) if (bound !== undefined && (typeof bound !== 'number' || !Number.isFinite(bound) || Math.abs(bound) > 1e9)) throw new Error('Invalid range');
        if (f.min !== undefined && f.max !== undefined && f.min > f.max) throw new Error('Invalid range');
      }
    }
  }
  save(data: SearchTools): void {
    this.validate(data);
    const text = JSON.stringify(data, null, 2);
    if (Buffer.byteLength(text) > 1024 * 1024) throw new Error('Search tools file too large');
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file + '.tmp', text, 'utf8'); fs.renameSync(this.file + '.tmp', this.file);
  }
}
