import { expect, it } from 'vitest';
import { calibrateFloor, floorPlan, scanTrialFloor } from '../../../src/core/features/trial-scan';

it('detects room frames and visible branches without connecting an unlinked room', () => {
  const width = 222, height = 140;
  const data = new Uint8ClampedArray(width * height * 4);
  const centers = [[34, 70], [104, 35], [104, 105], [181, 35], [181, 105]] as const;
  const segments = [[0, 1], [0, 2], [1, 3]] as const;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      for (const [a, b] of segments) {
        const [ax, ay] = centers[a], [bx, by] = centers[b];
        const fraction = (x - ax) / (bx - ax);
        if (fraction >= 0 && fraction <= 1 && Math.abs(y - (ay + fraction * (by - ay))) < 1.5) data.set([164, 87, 30, 255], offset);
      }
      for (const [cx, cy] of centers) {
        const radius = Math.hypot(x - cx, y - cy);
        if (radius < 8) data.set([25, 30, 25, 255], offset);
        else if (radius <= 12) data.set([215, 187, 108, 255], offset);
      }
    }
  }
  const image = { width, height, data };
  const points = [{ x: 2, y: 2 }, { x: 218, y: 136 }, { x: 34, y: 70 }, { x: 44, y: 70 }, { x: 68, y: 53 }];
  const calibration = calibrateFloor(image, points, 'right');
  expect(calibration).not.toBeNull();
  const rooms = floorPlan(scanTrialFloor(image, calibration!));
  expect(rooms.map(room => room.from)).toEqual(['0', '1', '1', '2', '?']);
  expect(scanTrialFloor({ ...image, width: width - 1 }, calibration!)).toEqual([]);
});
