import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  calibrate,
  calibrationKey,
  cellAt,
  cellRect,
  columnLabel,
  gridFromPreset,
  locationFields,
  scalePreset,
  scrollHint,
} from '../../../src/core/features/stash/geometry';
import { parseCatalog, verifiedKinds } from '../../../src/core/features/stash/tabs';

describe('calibrate и cellRect', () => {
  it('считает шаг и начало сетки по двум ячейкам', () => {
    const preset = calibrate(
      { cell: { x: 0, y: 0 }, screen: { x: 1180, y: 300 } },
      { cell: { x: 3, y: 2 }, screen: { x: 1360, y: 444 } },
    );

    expect(preset.cellWidth).toBeCloseTo(60);
    expect(preset.cellHeight).toBeCloseTo(72);
    expect(preset.originX).toBeCloseTo(1180);

    const grid = gridFromPreset(preset, { columns: 12, rows: 12 });
    expect(cellRect(grid, 1, 1)).toEqual({ x: 1180, y: 300, width: 60, height: 72 });
    expect(cellRect(grid, 4, 3)).toEqual({ x: 1360, y: 444, width: 60, height: 72 });
  });

  it('отказывается считать сетку по двум ячейкам одной колонки', () => {
    expect(() =>
      calibrate({ cell: { x: 0, y: 0 }, screen: { x: 10, y: 10 } }, { cell: { x: 0, y: 5 }, screen: { x: 10, y: 60 } }),
    ).toThrowError(/колонк/);
  });

  it('не выходит за пределы сетки', () => {
    const grid = gridFromPreset({ cellWidth: 40, cellHeight: 40, originX: 0, originY: 0 }, { columns: 12, rows: 12 });

    expect(cellRect(grid, 13, 1)).toBeNull();
    expect(cellRect(grid, 0, 5)).toBeNull();
  });

  it('обратно находит ячейку под точкой', () => {
    const grid = gridFromPreset({ cellWidth: 50, cellHeight: 50, originX: 100, originY: 100 }, { columns: 12, rows: 12 });

    expect(cellAt(grid, { x: 101, y: 101 })).toEqual({ x: 1, y: 1 });
    expect(cellAt(grid, { x: 150, y: 200 })).toEqual({ x: 2, y: 3 });
    expect(cellAt(grid, { x: 50, y: 50 })).toBeNull();
  });
});

describe('масштаб и ключи пресетов', () => {
  it('пересчитывает пресет при смене разрешения', () => {
    const preset = { cellWidth: 40, cellHeight: 40, originX: 1000, originY: 300 };
    const scaled = scalePreset(preset, 1.5);

    expect(scaled).toEqual({ cellWidth: 60, cellHeight: 60, originX: 1500, originY: 450 });
    expect(() => scalePreset(preset, 0)).toThrowError();
  });

  it('ключ пресета включает разрешение и масштаб UI', () => {
    expect(calibrationKey({ width: 2560, height: 1440 }, 1.2)).toBe('2560x1440@ui1.2');
  });

  it('аффинное преобразование даёт ту же логическую ячейку на другом разрешении', () => {
    const base = { cellWidth: 60, cellHeight: 72, originX: 1180, originY: 300 };
    const scaled = scalePreset(base, 2560 / 1920);
    const grid = gridFromPreset(scaled, { columns: 12, rows: 12 });
    const rect = cellRect(grid, 7, 5)!;

    expect(cellAt(grid, { x: rect.x + 1, y: rect.y + 1 })).toEqual({ x: 7, y: 5 });
  });
});

describe('лента вкладок', () => {
  it('не подсказывает прокрутку, когда вкладка видима', () => {
    expect(scrollHint(5, 1, 12)).toEqual({ direction: 'none', steps: 0 });
  });

  it('указывает направление и число шагов', () => {
    expect(scrollHint(14, 3, 12)).toEqual({ direction: 'right', steps: 2 });
    expect(scrollHint(1, 3, 12)).toEqual({ direction: 'left', steps: 2 });
  });

  it('нумерует колонки буквами и форматирует карточку', () => {
    expect(columnLabel(1)).toBe('A');
    expect(columnLabel(26)).toBe('Z');
    expect(columnLabel(27)).toBe('AA');

    expect(
      locationFields({
        tabIndex: 14,
        tabName: 'Essences',
        tabKind: 'essence',
        column: 4,
        row: 7,
        accuracy: 'confirmed',
      }),
    ).toEqual({ tab: '14. Essences', cell: 'D7', accuracy: 'confirmed' });
  });
});

describe('справочник сеток вкладок', () => {
  const raw = JSON.parse(fs.readFileSync(path.join('data', 'tab-grids.json'), 'utf8')) as unknown;

  it('принимает все записи и знает два подтверждённых типа сетки', () => {
    const { catalog, problems } = parseCatalog(raw);

    expect(problems).toEqual([]);
    expect(catalog.tabs.length).toBeGreaterThan(5);
    expect(verifiedKinds(catalog)).toEqual(['standard', 'double']);

    const standard = catalog.tabs.find((tab) => tab.kind === 'standard');
    const double = catalog.tabs.find((tab) => tab.kind === 'double');
    expect([standard?.columns, standard?.rows]).toEqual([12, 12]);
    expect([double?.columns, double?.rows]).toEqual([24, 24]);
    expect(catalog.tabs.filter((tab) => tab.verified).every((tab) => tab.columns && tab.rows)).toBe(true);
  });

  it('не принимает verified=true без размеров', () => {
    const { catalog, problems } = parseCatalog({ tabs: [{ kind: 'currency', columns: null, rows: null, verified: true }] });

    expect(problems.join(' ')).toContain('verified=true');
    expect(catalog.tabs).toEqual([]);
  });

  it('не принимает мусор в размерах', () => {
    const { problems } = parseCatalog({ tabs: [{ kind: 'quad', columns: 0, rows: 12, verified: false }] });

    expect(problems.join(' ')).toContain('columns');
  });
});
