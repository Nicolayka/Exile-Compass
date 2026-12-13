#!/usr/bin/env node
/**
 * Замер сетки тайника по скриншоту: определяет период ячеек и число колонок/строк.
 * PNG декодируется на месте (zlib из Node), внешних зависимостей нет.
 *
 *   node tools/measure-grid.mjs <файл.png> [--band x0,y0,x1,y1]
 *
 * Координаты --band в пикселях исходного изображения; без него берётся центральная область кадра.
 */

import fs from 'node:fs';
import zlib from 'node:zlib';

function decodePng(buffer) {
  if (buffer.readUInt32BE(0) !== 0x89504e47) {
    throw new Error('не PNG');
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idat = [];

  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);

    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + length;
  }

  if (bitDepth !== 8 || interlace !== 0) {
    throw new Error(`поддерживаются только 8-битные прогрессивные отсутствия: depth=${bitDepth} interlace=${interlace}`);
  }

  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[colorType];
  if (!channels) {
    throw new Error(`неизвестный colorType=${colorType}`);
  }

  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const pixels = Buffer.alloc(height * stride);

  let previous = Buffer.alloc(stride);
  let read = 0;

  for (let y = 0; y < height; y += 1) {
    const filter = raw[read];
    read += 1;
    const line = Buffer.from(raw.subarray(read, read + stride));
    read += stride;
    const out = Buffer.alloc(stride);

    for (let x = 0; x < stride; x += 1) {
      const a = x >= channels ? out[x - channels] : 0;
      const b = previous[x] ?? 0;
      const c = x >= channels ? previous[x - channels] : 0;
      const value = line[x];

      let result;
      switch (filter) {
        case 0:
          result = value;
          break;
        case 1:
          result = value + a;
          break;
        case 2:
          result = value + b;
          break;
        case 3:
          result = value + ((a + b) >> 1);
          break;
        case 4: {
          const p = a + b - c;
          const pa = Math.abs(p - a);
          const pb = Math.abs(p - b);
          const pc = Math.abs(p - c);
          result = value + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
          break;
        }
        default:
          throw new Error(`неизвестный фильтр ${filter}`);
      }
      out[x] = result & 0xff;
    }

    out.copy(pixels, y * stride);
    previous = out;
  }

  return { width, height, channels, pixels };
}

function luminance(image, x, y) {
  const index = (y * image.width + x) * image.channels;
  const r = image.pixels[index] ?? 0;
  const g = image.pixels[index + 1] ?? 0;
  const b = image.pixels[index + 2] ?? 0;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function profile(image, axis, from, to, acrossStart, acrossEnd) {
  const length = axis === 'x' ? image.width : image.height;
  const otherLength = axis === 'x' ? image.height : image.width;
  const result = new Array(length).fill(0);

  for (let i = 0; i < length; i += 1) {
    let sum = 0;
    let count = 0;
    for (let j = acrossStart; j < acrossEnd; j += 1) {
      const [x, y] = axis === 'x' ? [i, j] : [j, i];
      sum += luminance(image, x, y);
      count += 1;
    }
    result[i] = count > 0 ? sum / count : 0;
  }

  const windowSize = 1;
  const smoothed = result.map((_, i) => {
    let sum = 0;
    let count = 0;
    for (let k = -windowSize; k <= windowSize; k += 1) {
      const index = i + k;
      if (index >= 0 && index < length) {
        sum += result[index];
        count += 1;
      }
    }
    return sum / count;
  });

  return smoothed.slice(from, to);
}

/** Пики яркости = линии сетки между ячейками. */
function peaks(signal, minDistance) {
  const mean = signal.reduce((sum, value) => sum + value, 0) / Math.max(1, signal.length);
  const variance = signal.reduce((sum, value) => sum + (value - mean) ** 2, 0) / Math.max(1, signal.length);
  const deviation = Math.sqrt(variance);
  const threshold = mean + deviation * 0.35;
  const found = [];

  for (let i = 2; i < signal.length - 2; i += 1) {
    const value = signal[i];
    if (value === undefined || value < threshold) continue;
    const neighbours = [signal[i - 2], signal[i - 1], signal[i + 1], signal[i + 2]];
    if (neighbours.every((neighbour) => value >= (neighbour ?? 0))) {
      if (found.length === 0 || i - (found[found.length - 1]?.index ?? -minDistance) >= minDistance) {
        found.push({ index: i, value });
        continue;
      }
      if (value > (found[found.length - 1]?.value ?? 0)) {
        found[found.length - 1] = { index: i, value };
      }
    }
  }

  return found;
}

/** Рамка вкладки цветная (красная, оранжевая, зелёная, пурпурная). Ищем её по насыщенности. */
function frameBox(image) {
  let minX = image.width;
  let maxX = 0;
  let minY = image.height;
  let maxY = 0;
  let found = 0;

  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      const index = (y * image.width + x) * image.channels;
      const r = image.pixels[index] ?? 0;
      const g = image.pixels[index + 1] ?? 0;
      const b = image.pixels[index + 2] ?? 0;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const bright = max > 90 && max > min * 2.2;
      const colored = max - min > 60 && (r > 110 || g > 110 || b > 110);
      if (bright && colored) {
        found += 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (found < 400) {
    return null;
  }
  return { minX, maxX, minY, maxY, found };
}

/** Период по автокорреляции: устойчив к пропущенным линиям и к шуму иконок. */
function bestPeriod(signal, minLag = 10, maxLag = 90) {
  const mean = signal.reduce((sum, value) => sum + value, 0) / Math.max(1, signal.length);
  const centered = signal.map((value) => value - mean);
  const energy = centered.reduce((sum, value) => sum + value * value, 0);
  if (energy === 0) {
    return { lag: 0, strength: 0 };
  }

  let lagBest = 0;
  let strength = 0;
  for (let lag = minLag; lag <= maxLag && lag < centered.length / 2; lag += 1) {
    let sum = 0;
    for (let i = 0; i + lag < centered.length; i += 1) {
      sum += (centered[i] ?? 0) * (centered[i + lag] ?? 0);
    }
    const normalized = sum / energy;
    if (normalized > strength) {
      strength = normalized;
      lagBest = lag;
    }
  }
  return { lag: lagBest, strength };
}

/** Полоса с самым сильным периодическим сигналом — там меньше всего иконок. */
function scanBands(image, axis, from, to, acrossFrom, acrossTo, bandThickness) {
  const results = [];
  const otherLength = axis === 'x' ? image.height : image.width;

  for (let start = acrossFrom; start + bandThickness <= Math.min(acrossTo, otherLength); start += 12) {
    const signal = profile(image, axis, from, to, start, start + bandThickness);
    const { lag, strength } = bestPeriod(signal);
    results.push({ start, lag, strength });
  }

  results.sort((a, b) => b.strength - a.strength);
  return results.slice(0, 5);
}

function describe(name, signal, offset) {
  // Предпериод ищем автокорреляцией: он устойчив к шуму и к пропуску отдельных линий.
  let period = 0;
  let best = 0;
  for (let lag = 10; lag <= 80; lag += 1) {
    let sum = 0;
    let count = 0;
    for (let i = 0; i + lag < signal.length; i += 1) {
      const a = signal[i];
      const b = signal[i + lag];
      if (a === undefined || b === undefined) continue;
      sum += a * b;
      count += 1;
    }
    const value = count > 0 ? sum / count : 0;
    if (value > best) {
      best = value;
      period = lag;
    }
  }

  const list = peaks(signal, Math.max(6, Math.round(period * 0.6)));
  const gaps = list.slice(1).map((peak, i) => peak.index - (list[i]?.index ?? 0)).filter((gap) => gap > 0);
  const medianGap = gaps.length ? [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)] : 0;
  const span = list.length > 1 ? (list[list.length - 1]?.index ?? 0) - (list[0]?.index ?? 0) : 0;
  const byPeriod = period > 0 ? signal.length / period : 0;

  console.log(
    `${name}: период ~${period}px, линий ${list.length}, охват ${span}px, ` +
      `медианный шаг ${medianGap}px, ячеек по ширине полосы ≈ ${byPeriod.toFixed(2)}`,
  );
  console.log(`   позиции (смещение ${offset}): ${list.slice(0, 30).map((peak) => peak.index + offset).join(' ')}`);
}

const file = process.argv[2];
if (!file) {
  console.log('Использование: node tools/measure-grid.mjs <скриншот.png> [--band x0,y0,x1,y1]');
  process.exit(1);
}

const image = decodePng(fs.readFileSync(file));
const bandIndex = process.argv.indexOf('--band');
let band;

if (bandIndex > 0) {
  band = process.argv[bandIndex + 1].split(',').map((part) => Number.parseInt(part, 10));
}

const frame = frameBox(image);
console.log(`${file}: ${image.width}x${image.height}`);
console.log(
  frame
    ? `рамка: x ${frame.minX}..${frame.maxX} (${frame.maxX - frame.minX + 1}px), ` +
      `y ${frame.minY}..${frame.maxY} (${frame.maxY - frame.minY + 1}px), пикселей ${frame.found}`
    : 'рамка: не найдена',
);

const area = band ?? (frame ? [frame.minX + 4, frame.minY + 4, frame.maxX - 3, frame.maxY - 3] : [Math.floor(image.width * 0.05), Math.floor(image.height * 0.15), Math.floor(image.width * 0.95), Math.floor(image.height * 0.9)]);
const [x0, y0, x1, y1] = area;
console.log(`область замера: ${area.join(',')}`);

const bestX = scanBands(image, 'x', x0, x1, y0, y1, 24)[0];
const bestY = scanBands(image, 'y', y0, y1, x0, x1, 24)[0];

if (bestX && bestY && bestX.lag > 0 && bestY.lag > 0) {
  const width = x1 - x0;
  const height = y1 - y0;
  console.log(
    `итог: колонок ≈ ${(width / bestX.lag).toFixed(2)} (период ${bestX.lag}px, сила ${bestX.strength.toFixed(2)}), ` +
      `строк ≈ ${(height / bestY.lag).toFixed(2)} (период ${bestY.lag}px, сила ${bestY.strength.toFixed(2)})`,
  );
} else {
  console.log('итог: период не определён — сетка не читается на этом кадре');
}

describe('горизонталь', profile(image, 'x', x0, x1, bestX?.start ?? y0, (bestX?.start ?? y0) + 24), x0);
describe('вертикаль', profile(image, 'y', y0, y1, bestY?.start ?? x0, (bestY?.start ?? x0) + 24), y0);
