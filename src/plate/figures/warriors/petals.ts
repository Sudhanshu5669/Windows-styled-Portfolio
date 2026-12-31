// What falls: petals and whole flowers. They are sculptures like everything else here, so they come down in front of somebody as well
// as behind.

import type { Take, Thing } from '../../film';
import { SPOT, type Flock } from '../../film/reel';
import { mix, smooth } from '../../maths';
import { seeded, type Vec3 } from '../../stipple';

/** There are never more than this at once. */
const MOST = 320;
/** What makes each of them different: five numbers from 0 to 1. */
const OWN = 5, rand = seeded(29), own = Float32Array.from({ length: MOST * OWN }, rand);
const flock = { many: 0, rows: new Float32Array(MOST * SPOT), at: [0, 0, 0], size: 1, largest: 1, moving: true } satisfies Flock;

export interface Fall {
  /** How many there are, from 0 to 1, and how large. */
  many: number;
  large: number;
  /** The middle of the box of air that they are in, and how long its sides are. Whoever leaves it comes in again on the other side. */
  middle: Vec3;
  box: number;
  /** Where they go in a second, how far they sway, and how fast they tumble. */
  wind: Vec3;
  sway: number;
  tumble: number;
  /** How many of them have the accent colour. */
  pink: number;
}

/** They fall for ever. Each one has its own way down, and all of it only depends on the time. */
export function fall(take: Take, name: string, time: number, { many, large, middle, box, wind, sway, tumble, pink }: Fall): Thing {
  const { rows } = flock, { eye } = take.camera, thing = take.add(name);
  flock.many = Math.ceil(many * MOST);
  flock.at = middle.map(v => v - box / 2 - sway);
  flock.size = box + 2 * sway;
  flock.largest = large * 1.2;
  for (let i = 0; i < flock.many; i++) {
    const [a, b, c, d, e] = own.subarray(i * OWN, i * OWN + OWN), speed = mix(0.7, 1.3, d), turning = time * tumble * mix(0.7, 1.3, e) + a * 40, to = i * SPOT;
    let left = smooth(0, 0.12, many - i / MOST);
    [a, b, c].forEach((begin, axis) => {
      const gone = (begin + (wind[axis] * speed * time) / box) % 1, q = gone < 0 ? gone + 1 : gone;
      rows[to + axis] = middle[axis] + (q - 0.5) * box;
      left *= smooth(0, 0.07, Math.min(q, 1 - q));
    });
    rows[to] += sway * Math.sin(turning);
    rows[to + 1] += 0.25 * sway * Math.sin(turning * 2 + 1);
    rows[to + 2] += sway * Math.cos(turning * 0.8 + b * 6);
    // One right in front of the camera would hide everything.
    left *= smooth(1.1, 2.2, Math.hypot(rows[to] - eye[0], rows[to + 1] - eye[1], rows[to + 2] - eye[2]));
    rows[to + 3] = large * mix(0.8, 1.2, c) * left;
    // It leans into the way that it sways, and slowly turns around.
    const y = turning * 0.65, x = 1.25 * Math.sin(turning * 0.9 + e * 9) - 0.35, z = 0.7 * Math.cos(turning) + d * 6;
    const [sx, cx, sy, cy, sz, cz] = [Math.sin(x), Math.cos(x), Math.sin(y), Math.cos(y), Math.sin(z), Math.cos(z)];
    rows.set([sx * cy * cz + cx * sy * sz, cx * sy * cz - sx * cy * sz, cx * cy * sz - sx * sy * cz, cx * cy * cz + sx * sy * sz, 1, 1, 1, b < pink ? 0.62 : 0.2], to + 4);
  }
  thing.flock = flock;
  thing.baked = 0;
  thing.pale = 1;
  return thing;
}

/** The petals of the last scene are still in the air when it begins again. */
export const PETALS: Fall = { many: 0.42, large: 0.05, middle: [0, 1.5, 1.4], box: 4.4, wind: [-0.16, -0.2, 0.03], sway: 0.11, tumble: 0.75, pink: 0.55 };
