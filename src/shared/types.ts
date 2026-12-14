export type Lang = 'ru' | 'en';

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Point = {
  x: number;
  y: number;
};

export type Size = {
  width: number;
  height: number;
};

export type PanelPlacement = Point & { size?: Size };

export function validPanelSize(value: unknown): value is Size {
  if (!value || typeof value !== 'object') return false;
  const { width, height } = value as Size;
  return Number.isInteger(width) && width >= 100 && width <= 10000 &&
    Number.isInteger(height) && height >= 80 && height <= 10000;
}
