import type { Point, Rect, Size } from '../../../shared/types';

export type PanelId = 'price' | 'cards' | 'status';

/**
 * Позиция панели внутри окна оверлея. Панели двигаются, а рамка ячейки тайника считается
 * от окна игры — поэтому панель обязана оставаться **целиком** в пределах области:
 * иначе текст уходит за край монитора и часть строк не видна.
 */
export function clampPanelPosition(desired: Point, panel: Size, bounds: Rect): Point {
  const maxX = bounds.x + Math.max(0, bounds.width - panel.width);
  const maxY = bounds.y + Math.max(0, bounds.height - panel.height);

  return {
    x: Math.round(Math.max(bounds.x, Math.min(maxX, desired.x))),
    y: Math.round(Math.max(bounds.y, Math.min(maxY, desired.y))),
  };
}

/** Смещение панели при перетаскивании: курсор берём в экранных координатах. */
export function dragOffset(pointer: Point, panelOrigin: Point): Point {
  return { x: pointer.x - panelOrigin.x, y: pointer.y - panelOrigin.y };
}

export function positionFromDrag(pointer: Point, grab: Point): Point {
  return { x: pointer.x - grab.x, y: pointer.y - grab.y };
}
