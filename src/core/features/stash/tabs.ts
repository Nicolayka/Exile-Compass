import type { TabGrid } from './types';

export type TabGridCatalog = {
  gameVersion: string;
  source: string;
  tabs: TabGrid[];
};

export type CatalogParseResult = {
  catalog: TabGridCatalog;
  problems: string[];
};

const isPositiveInt = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0;

/**
 * Загрузка справочника сеток вкладок. Инвариант: вкладка с verified=true обязана иметь размеры сетки,
 * иначе запись считается ошибкой данных, а не «подтверждённым нулём».
 */
export function parseCatalog(raw: unknown): CatalogParseResult {
  const problems: string[] = [];
  const root = (raw ?? {}) as Record<string, unknown>;
  const tabs: TabGrid[] = [];

  const items = Array.isArray(root.tabs) ? root.tabs : [];
  if (!Array.isArray(root.tabs)) {
    problems.push('tab-grids.json: нет массива tabs');
  }

  for (const [index, item] of items.entries()) {
    const entry = (item ?? {}) as Record<string, unknown>;
    const kind = typeof entry.kind === 'string' ? entry.kind : null;
    if (!kind) {
      problems.push(`tabs[${index}]: нет имени kind, запись пропущена`);
      continue;
    }

    const columns = entry.columns;
    const rows = entry.rows;
    const verified = entry.verified === true;

    if (columns !== null && !isPositiveInt(columns)) {
      problems.push(`tabs.${kind}: columns должен быть null или целым числом больше нуля`);
      continue;
    }
    if (rows !== null && !isPositiveInt(rows)) {
      problems.push(`tabs.${kind}: rows должен быть null или целым числом больше нуля`);
      continue;
    }
    if (verified && (columns === null || rows === null)) {
      problems.push(`tabs.${kind}: verified=true без размеров сетки — данные не приняты`);
      continue;
    }

    tabs.push({
      kind,
      columns: isPositiveInt(columns) ? columns : null,
      rows: isPositiveInt(rows) ? rows : null,
      verified,
      note: typeof entry.note === 'string' ? entry.note : undefined,
    });
  }

  return {
    catalog: {
      gameVersion: typeof root.gameVersion === 'string' ? root.gameVersion : 'unknown',
      source: typeof root.source === 'string' ? root.source : 'не заполнен',
      tabs,
    },
    problems,
  };
}

export function gridFor(catalog: TabGridCatalog, kind: string): TabGrid | null {
  return catalog.tabs.find((tab) => tab.kind === kind) ?? null;
}

export function verifiedKinds(catalog: TabGridCatalog): string[] {
  return catalog.tabs.filter((tab) => tab.verified).map((tab) => tab.kind);
}

export function unverifiedKinds(catalog: TabGridCatalog): string[] {
  return catalog.tabs.filter((tab) => !tab.verified).map((tab) => tab.kind);
}
