import type { Lang } from '../../../shared/types';
import { bundledCatalog, type BaseCatalog } from './base-catalog';
const DAY = 86400000;
export class BaseCatalogCache {
  private catalogs = new Map<Lang, BaseCatalog>();
  private pending = new Map<Lang, Promise<BaseCatalog>>();
  private retryAt = new Map<Lang, number>();
  constructor(private readonly port: {
    now: () => number; read: (locale: Lang) => unknown;
    write: (catalog: BaseCatalog) => void; fetch: (locale: Lang) => Promise<BaseCatalog>;
  }) {}
  get(locale: Lang): BaseCatalog {
    const cached = this.catalogs.get(locale); if (cached) return cached;
    let catalog = bundledCatalog(locale);
    try {
      const saved = this.port.read(locale) as BaseCatalog | null;
      if (saved?.locale === locale && Number.isFinite(saved.updatedAt) && saved.updatedAt >= catalog.updatedAt && saved.updatedAt <= this.port.now() + DAY && Array.isArray(saved.types) && saved.types.length > 0 && saved.types.length <= 50000 && saved.types.every(t => typeof t === 'string' && t.trim().length > 0 && t.length <= 300) && (saved.groups === undefined || (Array.isArray(saved.groups) && saved.groups.length <= 200 && saved.groups.every(group => typeof group?.id === 'string' && Array.isArray(group.types) && group.types.length <= 50000 && group.types.every(type => typeof type === 'string' && type.length > 0 && type.length <= 300))))) catalog = saved;
    } catch { /* Corrupt or missing local cache: use the bundled snapshot. */ }
    this.catalogs.set(locale, catalog); return catalog;
  }
  async refresh(locale: Lang): Promise<BaseCatalog> {
    const pending = this.pending.get(locale); if (pending) return pending;
    const request = (async () => {
      try {
        const catalog = await Promise.resolve().then(() => this.port.fetch(locale));
        this.catalogs.set(locale, catalog); this.retryAt.delete(locale);
        try { this.port.write(catalog); } catch { /* A read-only disk must not discard a valid in-memory catalog. */ }
        return catalog;
      } catch (error) { this.retryAt.set(locale, this.port.now() + 300000); throw error; }
      finally { this.pending.delete(locale); }
    })();
    this.pending.set(locale, request); return request;
  }
  async refreshIfStale(locale: Lang): Promise<void> {
    if (this.port.now() - this.get(locale).updatedAt < DAY || this.port.now() < (this.retryAt.get(locale) ?? 0)) return;
    try { await this.refresh(locale); } catch { /* Keep last good data; retry no sooner than five minutes. */ }
  }
}
