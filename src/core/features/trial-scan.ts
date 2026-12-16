import type { TrialRoom } from './endgame';
import { trialContrast } from './trial-contrast';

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
type FloorNode = ScanPoint & { id: number; parents: number[]; entry: boolean; radius: number };

const offsets = Array.from({ length: 16 }, (_, index) => {
  const angle = index * Math.PI / 8;
  return { x: Math.cos(angle), y: Math.sin(angle) };
});
const contourOffsets = Array.from({ length: 48 }, (_, index) => {
  const angle = index * Math.PI / 24;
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

function luminance(color: RGB) { return color[0] * 0.299 + color[1] * 0.587 + color[2] * 0.114; }
function median(values: number[]) { values.sort((a, b) => a - b); return values[Math.floor(values.length / 2)]!; }

function findRooms(image: PixelImage, c: FloorCalibration, contrast?: Float32Array): ScanPoint[] {
  const light = (x: number, y: number) => contrast
    ? contrast[Math.round(y) * image.width + Math.round(x)]!
    : luminance(read(image, x, y));
  const [a, b] = c.crop;
  const margin = Math.ceil(c.radius * 1.3 + 2);
  const left = Math.ceil(Math.min(a.x, b.x) + margin), right = Math.floor(Math.max(a.x, b.x) - margin);
  const top = Math.ceil(Math.min(a.y, b.y) + margin), bottom = Math.floor(Math.max(a.y, b.y) - margin);
  const candidates: (ScanPoint & { score: number })[] = [];
  for (let y = top; y <= bottom; y += 2) {
    for (let x = left; x <= right; x += 2) {
      let matches = 0, score = 0;
      const supported: boolean[] = [];
      for (const [i, offset] of offsets.entries()) {
        const sample = light(x + offset.x * c.radius, y + offset.y * c.radius);
        // Icons can cover one inner sample (especially the red reward icon).
        // Use the darker of two inner bands instead of mistaking the icon for parchment.
        const inner = Math.min(light(x + offset.x * c.radius * 0.5, y + offset.y * c.radius * 0.5),
          light(x + offset.x * c.radius * 0.7, y + offset.y * c.radius * 0.7));
        const outer = light(x + offset.x * c.radius * 1.3, y + offset.y * c.radius * 1.3);
        // A circular dark interior and a surrounding rim, regardless of its hue.
        // Matching gold RGB alone also matches the parchment above the rooms.
        const hit = sample - inner >= 12 && (sample - outer >= 6 || outer - inner >= 20);
        supported.push(hit);
        if (hit) matches++;
        score -= Math.min(60, Math.max(0, sample - inner));
        if (i - matches >= 4) break;
      }
      const oppositePairs = supported.slice(0, 8).filter((hit, i) => hit && supported[i + 8]).length;
      if (matches < 12 || oppositePairs < 5) continue;
      // The coarse samples can accidentally line up with separate letters or
      // decorative flecks. Verify the whole contour between them as well.
      let contour = 0, darkInterior = 0;
      for (const offset of contourOffsets) {
        const rim = light(x + offset.x * c.radius, y + offset.y * c.radius);
        const inside = Math.min(light(x + offset.x * c.radius * 0.5, y + offset.y * c.radius * 0.5),
          light(x + offset.x * c.radius * 0.7, y + offset.y * c.radius * 0.7));
        const outside = light(x + offset.x * c.radius * 1.3, y + offset.y * c.radius * 1.3);
        if (rim - inside >= 12 && (rim - outside >= 6 || outside - inside >= 20)) contour++;
        if (outside - inside >= 10 || (rim - outside >= 30 && rim - inside >= 30)) darkInterior++;
      }
      if (contour < 36 || darkInterior < 36) continue;
      // Check the disk in the ORIGINAL image too. Contrast normalization may
      // turn tiny ink flecks into convincing radial samples, but not a dark disk.
      const disk: number[] = [];
      for (let iy = -3; iy <= 3; iy++) for (let ix = -3; ix <= 3; ix++) {
        if (ix * ix + iy * iy <= 10) disk.push(luminance(read(image,
          x + ix * c.radius * 0.2, y + iy * c.radius * 0.2)));
      }
      const inside = median(disk);
      const outside = median(offsets.map(o => luminance(read(image,
        x + o.x * c.radius * 1.3, y + o.y * c.radius * 1.3))));
      const rim = median(offsets.map(o => luminance(read(image,
        x + o.x * c.radius, y + o.y * c.radius))));
      if (outside - inside >= Math.max(3, outside * 0.1) ||
        (outside < inside * 0.5 && rim - outside >= 30 && rim - inside >= 30)) {
        candidates.push({ x, y, score });
      }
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
  const forward = c.direction === 'right' || c.direction === 'left' ? Math.abs(dx) : Math.abs(dy);
  const sideways = c.direction === 'right' || c.direction === 'left' ? Math.abs(dy) : Math.abs(dx);
  // Adjacent columns only connect horizontally or to the adjacent staggered row.
  // A line crossing two rows can overlap unrelated gold paths at its ends.
  if (sideways > forward * 1.05) return false;
  const length = Math.hypot(dx, dy), margin = c.radius * 1.15 / length;
  if (margin >= 0.48) return false;
  const automatic = c.path.every(channel => channel === 0);
  const samples = automatic ? Math.max(25, Math.ceil(length * (1 - 2 * margin))) : 17;
  let hits = 0;
  const corridor = Math.max(2, Math.min(5, Math.round(c.radius * 0.13)));
  const laneHits = new Array<number>(corridor * 2 + 1).fill(0);
  let run = 0;
  let longestGap = 0;
  for (let index = 0; index < samples; index++) {
    const fraction = margin + (1 - 2 * margin) * index / (samples - 1);
    const px = from.x + dx * fraction, py = from.y + dy * fraction;
    const supported = Array.from({ length: corridor * 2 + 1 }, (_, i) => i - corridor).map(side => {
      const color = read(image, px - dy * side / length, py + dx * side / length);
      if (!automatic) return distance(c.path, color) <= 67;
      if (color[0] < color[1] * 1.08 || color[1] < color[2] * 1.12 || color[0] - color[2] < 8 || luminance(color) < 6) return false;
      const separation = Math.max(3, c.radius * 0.22);
      const beside = [-1, 1].map(sign => read(image,
        px - dy * (side + sign * separation) / length, py + dx * (side + sign * separation) / length));
      const gold = (pixel: RGB) => (pixel[0] - pixel[2]) / Math.max(1, pixel[0] + pixel[1] + pixel[2]);
      // Unvisited paths can be darker than parchment. Require a line on BOTH
      // sides, rather than a bright pixel; the parchment itself is also gold.
      return beside.every(background => distance(color, background) > 24) &&
        gold(color) > (gold(beside[0]!) + gold(beside[1]!)) / 2 + 0.025 &&
        Math.abs(luminance(color) - (luminance(beside[0]!) + luminance(beside[1]!)) / 2) > 7;
    });
    const found = supported.some(Boolean);
    for (let lane = 0; lane < laneHits.length; lane++) {
      if (supported.slice(Math.max(0, lane - 1), lane + 2).some(Boolean)) laneHits[lane]!++;
    }
    if (found) { hits++; run = 0; }
    else { run++; longestGap = Math.max(longestGap, run); }
  }
  return automatic
    ? hits >= samples * 0.85 && Math.max(...laneHits) >= samples * 0.8 && longestGap <= Math.max(2, Math.floor(samples * 0.07))
    : hits >= 8 && longestGap <= 6;
}

export function scanTrialFloor(image: PixelImage, c: FloorCalibration): FloorNode[] {
  if (image.width !== c.width || image.height !== c.height) return [];
  return connectRooms(image, c, findRooms(image, c));
}

function connectRooms(image: PixelImage, c: FloorCalibration, found: readonly ScanPoint[], allowIsolated = false): FloorNode[] {
  const axis = (p: ScanPoint) => c.direction === 'right' ? p.x : c.direction === 'left' ? -p.x : c.direction === 'down' ? p.y : -p.y;
  const across = (p: ScanPoint) => c.direction === 'right' || c.direction === 'left' ? p.y : p.x;
  const points = [...found].sort((a, b) => axis(a) - axis(b));
  let groups: ScanPoint[][] = [];
  let previousOrigin = -Infinity;
  for (const point of points) {
    if (axis(point) - previousOrigin > c.radius) {
      groups.push([]);
      previousOrigin = axis(point);
    }
    groups.at(-1)!.push(point);
  }
  // Use established column spacing only when it is consistent. A legitimate
  // single-room column on that grid must not disappear along with stray marks.
  const dense = groups.filter(group => group.length >= 2).map(group =>
    group.reduce((sum, p) => sum + axis(p), 0) / group.length);
  if (dense.length >= 2) {
    const pitch = Math.min(...dense.slice(1).map((origin, i) => origin - dense[i]!));
    const residual = (origin: number) => Math.abs((origin - dense[0]!) - Math.round((origin - dense[0]!) / pitch) * pitch);
    if (pitch > c.radius * 2 && dense.every(origin => residual(origin) <= c.radius * 0.6)) {
      groups = groups.filter((group, i) => group.length >= 2 || i === 0 || i === groups.length - 1 ||
        residual(axis(group[0]!)) <= c.radius * 0.6);
    }
  }
  const columns: FloorNode[][] = [];
  let id = 0;
  for (const group of groups) {
    const previous = columns.at(-1);
    columns.push(group.sort((a, b) => across(a) - across(b)).map(point => ({
      ...point, radius: c.radius, id: ++id, entry: !previous,
      parents: (previous ?? []).filter(room => hasPath(image, c, room, point)).map(room => room.id),
    })));
  }
  const rooms = columns.flat();
  return allowIsolated || rooms.some(room => room.parents.length) ? rooms : [];
}

/** Finds the common circular room size without sampling a room or path manually. */
export function scanTrialFloorAuto(image: PixelImage, direction: Direction = 'right'): FloorNode[] {
  // Bound work on high resolution captures; coordinates still refer to the original crop.
  const scale = Math.min(1, 480 / Math.max(image.width, image.height));
  if (scale < 1) {
    const width = Math.round(image.width * scale), height = Math.round(image.height * scale);
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      data.set([...read(image, x * image.width / width, y * image.height / height), 255], (y * width + x) * 4);
    }
    const small = scanTrialFloorAuto({ width, height, data }, direction);
    const points = small.map(p => ({
      ...p, x: p.x * image.width / width, y: p.y * image.height / height,
    }));
    // Detect circles cheaply at reduced resolution, but inspect the narrow
    // connectors in the original pixels so short paths are not lost.
    if (!points.length) return [];
    return connectRooms(image, {
      width: image.width, height: image.height,
      crop: [{ x: 0, y: 0 }, { x: image.width - 1, y: image.height - 1 }],
      radius: small[0]!.radius / scale, ring: [], path: [0, 0, 0], direction,
    }, points, true);
  }
  let best: FloorNode[] = [];
  const contrast = trialContrast(image);
  const maxRadius = Math.min(70, Math.floor(Math.min(image.width, image.height) / 7));
  for (let radius = 6; radius <= maxRadius; radius += 2) {
    const calibration: FloorCalibration = {
      width: image.width, height: image.height,
      crop: [{ x: 0, y: 0 }, { x: image.width - 1, y: image.height - 1 }],
      radius, ring: offsets.map(() => [0, 0, 0]), path: [0, 0, 0], direction,
    };
    const rooms = connectRooms(image, calibration, findRooms(image, calibration, contrast), true);
    if (rooms.length > best.length) best = rooms;
  }
  return best;
}

export function floorPlan(nodes: readonly FloorNode[]): TrialRoom[] {
  return nodes.map(({ id, parents, entry, x, y }) => ({
    id, from: entry ? '0' : parents.join(', ') || '?', name: '', risk: 0, reward: 0, blocked: false,
    position: {x,y},
  }));
}
