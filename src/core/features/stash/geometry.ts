import type { Point, Rect, Size } from '../../../shared/types';
import type { StashLocation } from './types';

/** Пресет калибровки: шаг сетки и положение первой ячейки в экранных координатах (F-73). */
export type CalibrationPreset = {
  cellWidth: number;
  cellHeight: number;
  originX: number;
  originY: number;
};

export type Grid = {
  columns: number;
  rows: number;
  origin: Point;
  cell: Size;
};

export type Anchor = {
  /** Логическая ячейка: колонка и строка, отсчёт от 0. */
  cell: Point;
  /** Экранные координаты левого верхнего угла этой ячейки. */
  screen: Point;
};

/**
 * Аффинное преобразование по двум отмеченным ячейкам (F-73).
 * Порядок ячеек не важен; одинаковая колонка или строка даёт ошибку, а не деление на ноль.
 */
export function calibrate(first: Anchor, second: Anchor): CalibrationPreset {
  const dxCells = second.cell.x - first.cell.x;
  const dyCells = second.cell.y - first.cell.y;
  if (dxCells === 0 || dyCells === 0) {
    throw new Error('calibrate: ячейки должны различаться и по колонке, и по строке');
  }

  const cellWidth = (second.screen.x - first.screen.x) / dxCells;
  const cellHeight = (second.screen.y - first.screen.y) / dyCells;
  if (cellWidth <= 0 || cellHeight <= 0) {
    throw new Error('calibrate: отрицательный шаг сетки — перепутаны точки или оси');
  }

  return {
    cellWidth,
    cellHeight,
    originX: first.screen.x - cellWidth * first.cell.x,
    originY: first.screen.y - cellHeight * first.cell.y,
  };
}

/**
 * Сетка вкладки из пресета.
 * @param zoom множитель масштаба сетки тайника; 1 = базовый масштаб. Значения из `divination_stash_zoom`
 *             и `unique_stash_zoom` в Config.ini существуют, но их связь с размером ячейки ещё не
 *             не подтверждена, поэтому по умолчанию применяется 1.
 */
export function gridFromPreset(
  preset: CalibrationPreset,
  size: { columns: number; rows: number },
  zoom = 1,
): Grid {
  return {
    columns: size.columns,
    rows: size.rows,
    origin: { x: preset.originX, y: preset.originY },
    cell: { width: preset.cellWidth * zoom, height: preset.cellHeight * zoom },
  };
}

/** Прямоугольник ячейки; column и row считаются от 1, как показывает игра. */
export function cellRect(grid: Grid, column: number, row: number): Rect | null {
  if (column < 1 || row < 1 || column > grid.columns || row > grid.rows) {
    return null;
  }
  return {
    x: grid.origin.x + (column - 1) * grid.cell.width,
    y: grid.origin.y + (row - 1) * grid.cell.height,
    width: grid.cell.width,
    height: grid.cell.height,
  };
}

/** Обратная задача: какая ячейка находится под курсором — нужна мастеру калибровки. */
export function cellAt(grid: Grid, point: Point): Point | null {
  const column = Math.floor((point.x - grid.origin.x) / grid.cell.width) + 1;
  const row = Math.floor((point.y - grid.origin.y) / grid.cell.height) + 1;
  if (column < 1 || row < 1 || column > grid.columns || row > grid.rows) {
    return null;
  }
  return { x: column, y: row };
}

/** Пересчёт пресета при смене разрешения или масштаба экрана (F-03). */
export function scalePreset(preset: CalibrationPreset, factor: number): CalibrationPreset {
  if (factor <= 0) {
    throw new Error('scalePreset: множитель должен быть больше нуля');
  }
  return {
    cellWidth: preset.cellWidth * factor,
    cellHeight: preset.cellHeight * factor,
    originX: preset.originX * factor,
    originY: preset.originY * factor,
  };
}

export type ScrollHint = {
  direction: 'left' | 'right' | 'none';
  steps: number;
};

/** Подсказка прокрутки ленты вкладок: куда и на сколько шагов крутить (F-74). */
export function scrollHint(targetIndex: number, firstVisible: number, lastVisible: number): ScrollHint {
  if (targetIndex >= firstVisible && targetIndex <= lastVisible) {
    return { direction: 'none', steps: 0 };
  }
  if (targetIndex < firstVisible) {
    return { direction: 'left', steps: firstVisible - targetIndex };
  }
  return { direction: 'right', steps: targetIndex - lastVisible };
}

/** Ключ пресета калибровки под пару «разрешение × масштаб UI». */
export function calibrationKey(resolution: Size, uiScale: number): string {
  return `${resolution.width}x${resolution.height}@ui${uiScale}`;
}

/** Структурное описание места для карточки оффера; перевод делает слой i18n. */
export function locationFields(location: StashLocation): {
  tab: string;
  cell: string;
  accuracy: StashLocation['accuracy'];
} {
  return {
    tab: `${location.tabIndex}. ${location.tabName}`,
    cell: `${columnLabel(location.column)}${location.row}`,
    accuracy: location.accuracy,
  };
}

export function columnLabel(column: number): string {
  let label = '';
  let index = column;
  while (index > 0) {
    const remainder = (index - 1) % 26;
    label = String.fromCharCode(65 + remainder) + label;
    index = Math.floor((index - remainder) / 26);
  }
  return label;
}
