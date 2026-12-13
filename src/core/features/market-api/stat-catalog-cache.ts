import type { Lang } from '../../../shared/types';
import { bundledStats, parseStatCatalog, type StatCatalog } from './stat-catalog';
export class StatCatalogCache {
  private entries = new Map<Lang, StatCatalog>();
  private pending = new Map<Lang, Promise<StatCatalog>>();
  private retryAt = new Map<Lang, number>();
  constructor(private readonly port: { now: () => number; read: (locale: Lang) => unknown; write: (catalog: StatCatalog) => void; fetch: (locale: Lang) => Promise<StatCatalog> }) {}
  get(locale: Lang): StatCatalog {
    if (this.entries.has(locale)) return this.entries.get(locale)!;
    let catalog = bundledStats(locale);
    try {
      const saved = this.port.read(locale) as StatCatalog;
      if (saved?.locale === locale && Number.isFinite(saved.updatedAt) && saved.updatedAt >= catalog.updatedAt && saved.updatedAt <= this.port.now() + 86400000 && Array.isArray(saved.entries)) catalog = parseStatCatalog({ result: [{ entries: saved.entries }] }, locale, saved.updatedAt);
    } catch { /* Missing or invalid cache: use public bundled data. */ }
    this.entries.set(locale, catalog); return catalog;
  }
  async refresh(locale: Lang): Promise<StatCatalog> {
    const pending = this.pending.get(locale); if (pending) return pending;
    const request = (async () => {
      try {
        const catalog = await Promise.resolve().then(() => this.port.fetch(locale));
        this.entries.set(locale, catalog); this.retryAt.delete(locale);
        try { this.port.write(catalog); } catch { /* Keep the valid in-memory update. */ }
        return catalog;
      } catch (error) { this.retryAt.set(locale, this.port.now() + 300000); throw error; }
      finally { this.pending.delete(locale); }
    })();
    this.pending.set(locale, request); return request;
  }
  async refreshIfStale(locale: Lang): Promise<void> {
    if (this.port.now() - this.get(locale).updatedAt < 86400000 || this.port.now() < (this.retryAt.get(locale) ?? 0)) return;
    try { await this.refresh(locale); } catch { /* Last-good data remain available offline. */ }
  }
}
