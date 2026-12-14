import fs from 'node:fs';
import path from 'node:path';
import { validateSavedSearch, validFavoritePatch, type SavedSearch, type FavoritePatch } from '../core/features/price-check/favorites';

export class FavoriteStore {
  constructor(private readonly location: string | (() => string)) {}
  private get file(): string { return typeof this.location === 'string' ? this.location : this.location(); }
  list(): SavedSearch[] {
    if (!fs.existsSync(this.file)) return [];
    if (fs.statSync(this.file).size > 8 * 1024 * 1024) throw new Error('Invalid favorites file');
    const data = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    if (data?.version !== 1 || !Array.isArray(data.entries) || data.entries.length > 200) throw new Error('Invalid favorites file');
    const entries = data.entries.map(validateSavedSearch) as SavedSearch[];
    if (new Set(entries.map(entry => entry.id)).size !== entries.length) throw new Error('Duplicate favorite ID');
    return entries;
  }
  private write(entries: SavedSearch[]): void {
    const data = JSON.stringify({ version: 1, entries }, null, 2);
    if (Buffer.byteLength(data, 'utf8') > 8 * 1024 * 1024) throw new Error('Favorites file is too large');
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const temporary = this.file + '.tmp';
    fs.writeFileSync(temporary, data, 'utf8');
    fs.renameSync(temporary, this.file);
  }
  add(value: SavedSearch): void {
    const saved = validateSavedSearch(value), entries = this.list();
    if (entries.length >= 200 || entries.some(entry => entry.id === saved.id)) throw new Error('Cannot add favorite');
    this.write([saved, ...entries]);
  }
  update(id: string, patch: FavoritePatch): boolean {
    if (!validFavoritePatch(patch)) throw new Error('Invalid favorite patch');
    const entries = this.list(), index = entries.findIndex(entry => entry.id === id);
    if (index < 0) return false;
    entries[index] = validateSavedSearch({ ...entries[index], name: patch.name, league: patch.league, sort: patch.sort, order: patch.order });
    this.write(entries); return true;
  }
  remove(id: string): boolean {
    const entries = this.list(), remaining = entries.filter(entry => entry.id !== id);
    if (remaining.length === entries.length) return false;
    this.write(remaining); return true;
  }
}
