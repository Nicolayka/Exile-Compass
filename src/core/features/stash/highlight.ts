import type { Point, Rect, Size } from '../../../shared/types';

/**
 * Якорь сетки тайника внутри окна игры, выраженный **долями** размеров окна.
 *
 * Почему доли, а не пиксели: пользователь играет в окне, которое можно двигать и менять ему размер.
 * Абсолютные координаты ячейки при этом устаревают сразу, а доли остаются теми же — рамка попадает
 * в нужную клетку независимо от того, куда передвинуты панели программы.
 *
 * Значения получают калибровкой (F-73). Пока калибровки нет, якоря нет, и рамка не рисуется:
 * придумывать координаты нельзя — интерфейс игры по этому пункту не замерен.
 */
export type StashAnchor = {
  originX: number;
  originY: number;
  cellWidth: number;
  cellHeight: number;
};

export function anchorFromPreset(preset: StashAnchor, windowSize: Size): StashAnchor {
  return {
    originX: preset.originX / windowSize.width,
    originY: preset.originY / windowSize.height,
    cellWidth: preset.cellWidth / windowSize.width,
    cellHeight: preset.cellHeight / windowSize.height,
  };
}

/** Экранный прямоугольник ячейки: окно игры + доли + номер ячейки (отсчёт от 1). */
export function cellScreenRect(
  gameWindow: Rect,
  anchor: StashAnchor,
  column: number,
  row: number,
  itemSize: Size = { width: 1, height: 1 },
): Rect | null {
  if (column < 1 || row < 1) return null;
  if (anchor.cellWidth <= 0 || anchor.cellHeight <= 0) return null;

  const cellW = anchor.cellWidth * gameWindow.width;
  const cellH = anchor.cellHeight * gameWindow.height;

  return {
    x: gameWindow.x + (anchor.originX + (column - 1) * anchor.cellWidth) * gameWindow.width,
    y: gameWindow.y + (anchor.originY + (row - 1) * anchor.cellHeight) * gameWindow.height,
    width: cellW * Math.max(1, itemSize.width),
    height: cellH * Math.max(1, itemSize.height),
  };
}

/** Перевод экранных координат в координаты внутри окна оверлея. */
export function toOverlayLocal(rect: Rect, overlayOrigin: Point): Rect {
  return { x: rect.x - overlayOrigin.x, y: rect.y - overlayOrigin.y, width: rect.width, height: rect.height };
}
