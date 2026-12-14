import type { TrialRoom } from './endgame';

export type ScanPoint = { x: number; y: number };
type Direction = 'right' | 'left' | 'down' | 'up';
type RGB = [number, number, number];
export type FloorCalibration = {
  width: number;
  height: number;
  crop: [ScanPoint, ScanPoint];
  radius: number;
  ring: RGB[];
  path: RGB;
  direction: Direction;
};
type PixelImage = Pick<ImageData, 'width' | 'height' | 'data'>;
type FloorNode = ScanPoint & { id: number; parents: number[]; entry: boolean };

const offsets = Array.from({ length: 16 }, (_, index) => {
  const angle = index * Math.PI / 8;
  return { x: Math.cos(angle), y: Math.sin(angle) };
});

function read(image: PixelImage, x: number, y: number): RGB {
  const offset = (Math.round(y) * image.width + Math.round(x)) * 4;
  return [image.data[offset]!, image.data[offset + 1]!, image.data[offset + 2]!];
}

function distance(a: RGB, b: RGB) {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
}

export function validFloorCalibration(value: unknown): value is FloorCalibration {
  if (!value || typeof value !== 'object') return false;
  const c = value as FloorCalibration;
  const dimension = (n: number) => Number.isInteger(n) && n >= 50 && n <= 1200;
  const rgb = (color: RGB) => Array.isArray(color) && color.length === 3 && color.every(channel => Number.isInteger(channel) && channel >= 0 && channel <= 255);
  return dimension(c.width) && dimension(c.height) &&
    Number.isFinite(c.radius) && c.radius >= 5 && c.radius <= 70 &&
    ['right', 'left', 'down', 'up'].includes(c.direction) &&
    Array.isArray(c.crop) && c.crop.length === 2 && c.crop.every(p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= 0 && p.y >= 0 && p.x < c.width && p.y < c.height) &&
    Array.isArray(c.ring) && c.ring.length === offsets.length && c.ring.every(rgb) && rgb(c.path);
}

export function calibrateFloor(image: PixelImage, points: readonly ScanPoint[], direction: Direction): FloorCalibration | null {
  const [a, b, center, edge, path] = points;
  if (!a || !b || !center || !edge || !path) return null;
  const radius = Math.hypot(center.x - edge.x, center.y - edge.y);
  const left = Math.min(a.x, b.x), right = Math.max(a.x, b.x);
  const top = Math.min(a.y, b.y), bottom = Math.max(a.y, b.y);
  if (right - left < radius * 4 || bottom - top < radius * 2 || radius < 5 || radius > 70 ||
    center.x - radius < left || center.x + radius >= right || center.y - radius < top || center.y + radius >= bottom ||
    path.x < left || path.x >= right || path.y < top || path.y >= bottom) return null;
  const ring = offsets.map(({ x, y }) => read(image, center.x + x * radius, center.y + y * radius));
  const surround = offsets.filter(({ x, y }, i) => distance(ring[i]!, read(image, center.x + x * radius * 0.65, center.y + y * radius * 0.65)) > 40);
  if (surround.length < 5) return null;
  const calibration = { width: image.width, height: image.height, crop: [a, b] as [ScanPoint, ScanPoint], radius, ring, path: read(image, path.x, path.y), direction };
  return validFloorCalibration(calibration) ? calibration : null;
}

function findRooms(image: PixelImage, c: FloorCalibration): ScanPoint[] {
  const [a, b] = c.crop;
  const margin = Math.ceil(c.radius + 2);
  const left = Math.ceil(Math.min(a.x, b.x) + margin), right = Math.floor(Math.max(a.x, b.x) - margin);
  const top = Math.ceil(Math.min(a.y, b.y) + margin), bottom = Math.floor(Math.max(a.y, b.y) - margin);
  const candidates: (ScanPoint & { score: number })[] = [];
  for (let y = top; y <= bottom; y += 2) {
    for (let x = left; x <= right; x += 2) {
      let matches = 0, contrast = 0, score = 0;
      for (const [i, offset] of offsets.entries()) {
        const sample = read(image, x + offset.x * c.radius, y + offset.y * c.radius);
        const delta = distance(sample, c.ring[i]!);
        if (delta <= 78) matches++;
        if (distance(sample, read(image, x + offset.x * c.radius * 0.65, y + offset.y * c.radius * 0.65)) > 40) contrast++;
        score += delta;
        if (i - matches >= 5) break;
      }
      if (matches >= 12 && contrast >= 5) candidates.push({ x, y, score });
    }
  }
  candidates.sort((a, b) => a.score - b.score);
  const rooms: ScanPoint[] = [];
  for (const point of candidates) {
    if (rooms.every(room => Math.hypot(room.x - point.x, room.y - point.y) >= c.radius * 1.65)) rooms.push(point);
    if (rooms.length > 40) return [];
  }
  return rooms;
}

function hasPath(image: PixelImage, c: FloorCalibration, from: ScanPoint, to: ScanPoint): boolean {
  const dx = to.x - from.x, dy = to.y - from.y;
  const length = Math.hypot(dx, dy), margin = c.radius * 1.15 / length;
  if (margin >= 0.48) return false;
  let hits = 0;
  let run = 0;
  let longestGap = 0;
  for (let index = 0; index < 17; index++) {
    const fraction = margin + (1 - 2 * margin) * index / 16;
    const px = from.x + dx * fraction, py = from.y + dy * fraction;
    const found = [-2, -1, 0, 1, 2].some(side =>
      distance(c.path, read(image, px - dy * side / length, py + dx * side / length)) <= 67);
    if (found) { hits++; run = 0; }
    else { run++; longestGap = Math.max(longestGap, run); }
  }
  return hits >= 8 && longestGap <= 6;
}

export function scanTrialFloor(image: PixelImage, c: FloorCalibration): FloorNode[] {
  if (image.width !== c.width || image.height !== c.height) return [];
  const axis = (p: ScanPoint) => c.direction === 'right' ? p.x : c.direction === 'left' ? -p.x : c.direction === 'down' ? p.y : -p.y;
  const points = findRooms(image, c).sort((a, b) => axis(a) - axis(b));
  const columns: FloorNode[][] = [];
  let previousOrigin = -Infinity;
  for (const [index, point] of points.entries()) {
    if (axis(point) - previousOrigin > c.radius) {
      columns.push([]);
      previousOrigin = axis(point);
    }
    const previous = columns.at(-2);
    columns.at(-1)!.push({ x: point.x, y: point.y, id: index + 1, entry: !previous,
      parents: (previous ?? []).filter(room => hasPath(image, c, room, point)).map(room => room.id) });
  }
  const rooms = columns.flat();
  return rooms.some(room => room.parents.length) ? rooms : [];
}

export function floorPlan(nodes: readonly FloorNode[]): TrialRoom[] {
  return nodes.map(({ id, parents, entry }) => ({
    id, from: entry ? '0' : parents.join(', ') || '?', name: '', risk: 0, reward: 0, blocked: false,
  }));
}
