import catalog from '../../../data/atlas-maps';
import type { FarmVisit } from './farm-journal';

type Text = readonly [ru: string, en: string];
type Layout = 'hub' | 'open' | 'loop' | 'linear' | 'maze' | 'unknown';
type AtlasMap = { name: Text; boss: Text; layout: Layout; area: string | null; aliases?: readonly string[] };

export type AtlasId = keyof typeof catalog;
export const atlasMaps: Readonly<Record<AtlasId, AtlasMap>> = catalog;
export const atlasMapIds = Object.keys(atlasMaps) as AtlasId[];

const normalize = (text: string) => text.toLowerCase().replace(/ё/gu, 'е').replace(/[^\p{L}\p{N}]/gu, '');
const titleIndex = new Map<string, Set<AtlasId>>();
const areaIndex = new Map<string, AtlasId>();

for (const id of atlasMapIds) {
  const { name, area, aliases } = atlasMaps[id];
  if (area) areaIndex.set(normalize(area), id);
  for (const title of [...name, ...(aliases ?? [])].map(normalize)) {
    const matches = titleIndex.get(title) ?? new Set<AtlasId>();
    matches.add(id);
    titleIndex.set(title, matches);
  }
}

function titleMatches(text: string): ReadonlySet<AtlasId> | undefined {
  return titleIndex.get(normalize(text.replace(/^(?:map|карта|area|область)\s*:\s*/iu, '')));
}

export function matchAtlasTitle(text: string): AtlasId | undefined {
  const names = titleMatches(text);
  return names?.size === 1 ? names.values().next().value : undefined;
}

export function matchAtlasScreen(lines: readonly string[]): AtlasId | undefined {
  const names = new Set(lines.flatMap(line => [...(titleMatches(line) ?? [])]));
  return names.size === 1 ? names.values().next().value : undefined;
}

export function matchAtlasArea(area: string): AtlasId | undefined {
  const normalized = normalize(area);
  const known = areaIndex.get(normalized);
  if (known) return known;
  // Older history includes some area IDs in the form Map<English name>.
  const legacy = normalized.replace(/^(?:g?map)/u, '');
  return Object.hasOwn(atlasMaps, legacy) ? legacy as AtlasId : undefined;
}

export function atlasAverage(id: AtlasId, visits: readonly FarmVisit[]): { count: number; durationMs: number } | null {
  const matching = visits.filter(visit => visit.durationMs > 0 && (visit.atlasId ?? matchAtlasArea(visit.area)) === id);
  return matching.length ? {
    count: matching.length,
    durationMs: Math.round(matching.reduce((total, visit) => total + visit.durationMs, 0) / matching.length),
  } : null;
}

export type AtlasCard = { id: AtlasId | null; averages: Partial<Record<AtlasId, NonNullable<ReturnType<typeof atlasAverage>>>> };
