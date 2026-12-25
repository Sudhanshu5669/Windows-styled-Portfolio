// Every face there is, and every arm. The faces come out of his own, to the left and to the right, twice as many with every
// wave. The arms open like the tail of a peacock, one ring after the other.

import type { Take } from '../../film';
import { during, ease, land, spring } from '../../film/space';
import { clamp, cross, mix } from '../../maths';
import type { Vec3 } from '../../stipple';
import { FACE, HEART } from './cast';
import reels from './reels.json';

const PI = Math.PI;

/** They fill a window that is this wide: half of it, in units of the page. For a wider one there have to be more of them. */
const USUAL = 4.2;
/** How many times as wide it is, in steps, so that the crowd doesn't change with every pixel. */
export const widened = (half: number) => Math.round(clamp(half / USUAL, 1, 2.6) * 20) / 20;

/** Remembers what it has worked out last. */
function once<T>(work: (wide: number) => T): (wide: number) => T {
  let last = NaN, result: T;
  return wide => {
    if (wide !== last) result = work(last = wide);
    return result;
  };
}

const names = (pieces: object) => Object.keys(pieces);
/** People and animals take turns. */
export const HEADS = names(reels.heads.pieces);
const POSES = names(reels.arms.pieces).filter(name => name.startsWith('arm'));
export const WEAPONS = names(reels.arms.pieces).filter(name => !name.startsWith('arm'));

/** Where the hand of an arm holds something, and how far up from its shoulder that is, as an angle. */
const GRIPS = POSES.map(name => {
  const g = (reels.arms.pieces as unknown as Record<string, { grip: number[] }>)[name].grip, [at, up, out] = [0, 3, 6].map(i => g.slice(i, i + 3) as unknown as Vec3);
  return { at, up, out, side: cross(out, up), lean: Math.atan2(at[1], at[0]) };
});

// --- Faces ---

/** The rows of faces on one side of him: how many, where the first one is, how high they are above his own, and how far behind it. */
const ROWS = [
  { many: 6, x: 0.5, y: 0.0, z: -0.34 },
  { many: 6, x: 0.27, y: 0.42, z: -0.58 },
  { many: 5, x: 0.46, y: 0.81, z: -0.84 },
  { many: 4, x: 0.25, y: 1.16, z: -1.1 },
  { many: 3, x: 0.43, y: 1.48, z: -1.36 },
  { many: 1, x: 0.25, y: 1.76, z: -1.6 },
];
/** How far apart they are, and how large. */
const APART = 0.47, HEAD = 0.43;
/** Seconds between two waves of faces, and how long it takes one to get to its place. */
const WAVE = 0.17, FLIGHT = 0.42;

interface Seat { name: string; side: number; x: number; y: number; z: number; far: number; born: number; phase: number }

const seats = once(wide => {
  const all: Seat[] = ROWS.flatMap(({ many, x, y, z }) => Array.from({ length: Math.round(many * wide) }, (_, k) => {
    const at = x + k * APART;
    // The rows bend down a little at their ends, like the branches of a tree.
    return { name: '', side: 1, x: at, y: y - 0.022 * (k / wide) ** 2, z: z - k * 0.03, far: Math.hypot(at * 0.62, y), born: 0, phase: k * 2.4 + y * 9 };
  })).flatMap(seat => [seat, { ...seat, side: -1, phase: seat.phase + 1.3 }]);
  // The closer to him, the earlier they come: 2, then 4, 8, 16, and all the others.
  return all.sort((a, b) => a.far - b.far).map((seat, i) => ({ ...seat, name: HEADS[i % HEADS.length], born: WAVE * Math.log2(1 + i / 2) }));
});

/** What all of them do at the moment. */
export interface Mood {
  time: number;
  /** Makes them restless. */
  awe: number;
  /** How far they are on their way into his mouth. */
  drained: number;
  /** How much wider than usual the window is. */
  wide: number;
}

/** `t` is how long ago the first face came. */
export function addHeads(take: Take, t: number, { time, awe, drained, wide }: Mood): void {
  if (t <= 0) return;
  for (const { name, side, x, y, z, far, born, phase } of seats(wide)) {
    // While it flies, a face leaves a trail of itself.
    for (let echo = 0; echo < 3; echo++) {
      const u = (t - born - echo * 0.055) / FLIGHT;
      if (u <= 0 || (echo && u >= 1)) break;
      const go = land(Math.min(u, 1)), big = spring(u, 2.2), sway = Math.sin(time * 1.3 + phase);
      const head = take.add(name);
      head.at
        .move(FACE[0] + side * x * go, FACE[1] + y * go + 0.012 * Math.sin(time * 1.9 + phase) * (1 + awe), FACE[2] + z * go + 0.5 * Math.sin(PI * go))
        .turn(2, side * ((1 - go) * 0.7 - 0.05 * x) + 0.03 * sway * (1 + awe))
        .turn(1, side * ((1 - go) * -2.6 + 0.16) + 0.2 * Math.sin(time * 0.9 + phase * 1.7))
        .turn(0, 0.05 * Math.sin(time * 1.1 + phase * 0.6))
        .scale(HEAD * big);
      head.baked = 0;
      head.there = [1, 0.5, 0.28][echo];
      head.drained = drained;
      head.haze = Math.min(0.4, 0.17 * far);
      head.finer = 4 - 2.5 * drained;
      head.gap = echo ? 0 : 1.4;
      head.glow = 0.4 + 0.3 * awe;
      head.fade = [0, 3, 0, 3.35];
    }
  }
}

// --- Arms ---

/**
 * The rings of arms: how many there are on one side, the ellipse their shoulders are on (around his heart), how far behind him
 * that is, how large they are, from where to where they reach (in turns of the ellipse, 0 is to the side and up is .25), when they
 * come, how they hold what they have, and how much of a wider window they fill.
 */
const RINGS = [
  { many: 6, a: 0.36, b: 0.26, y: 0.0, z: 0.02, size: 1.7, from: -0.19, to: 0.0, born: 0, pose: 0, fills: 0 },
  { many: 11, a: 1.95, b: 0.95, y: 0.45, z: -1.3, size: 1.75, from: -0.05, to: 0.235, born: 0.3, pose: 2, fills: 0.5 },
  { many: 15, a: 2.95, b: 1.45, y: 0.5, z: -1.75, size: 2.15, from: -0.055, to: 0.24, born: 0.62, pose: 0, fills: 0.8 },
  { many: 17, a: 4.6, b: 2.2, y: 0.5, z: -2.3, size: 2.6, from: -0.05, to: 0.2, born: 0.95, pose: 2, fills: 1 },
];
/** Seconds it takes an arm to open. */
const OPENS = 0.5;

/** Places on an ellipse that are equally far from each other, as angles. */
function even(many: number, a: number, b: number, from: number, to: number): number[] {
  const steps = 200, long = [0];
  const at = (i: number) => 2 * PI * mix(from, to, i / steps);
  for (let i = 1; i <= steps; i++) long.push(long[i - 1] + Math.hypot(a * (Math.cos(at(i)) - Math.cos(at(i - 1))), b * (Math.sin(at(i)) - Math.sin(at(i - 1)))));
  return Array.from({ length: many }, (_, k) => at(long.findIndex(l => l >= (long[steps] * k) / (many - 1) - 1e-9)));
}
const fans = once(wide => RINGS.map(({ many, a, fills, ...ring }) => {
  const more = 1 + (wide - 1) * fills, all = Math.round(many * more);
  // However many there are, the last one of a ring comes at the same time.
  return { ...ring, a: a * more, fills, next: (0.025 * many) / all, angles: even(all, a * more, ring.b, ring.from, ring.to) };
}));

/** `t` is how long ago the first arm came. */
export function addArms(take: Take, t: number, { time, awe, drained, wide }: Mood): void {
  if (t <= 0) return;
  let i = 0;
  // Even when all of them are there, they go on growing, until they are wider than the window.
  const grown = 0.2 * ease(during(t, 1.2, 2.3));
  for (const [ring, { b, y, z, size, angles, born, next, pose, fills, ...rest }] of fans(wide).entries()) {
    const grip = GRIPS[pose], a = rest.a * (1 + grown * fills);
    for (const [k, angle] of angles.entries()) {
      for (const side of [1, -1]) {
        const n = i++, u = (t - born - k * next) / OPENS;
        if (u <= 0) continue;
        const open = spring(u, 1.9);
        // They come up from below. Afterwards, neighbouring rings turn against each other.
        const turn = angle - (1 - open) * 1.7 + (ring % 2 ? -1 : 1) * (0.03 + 0.04 * awe) * Math.sin(time * 1.7 + ring) + 0.02 * Math.sin(time * 2.3 + n);
        // An arm looks away from the middle, so on the flat sides of the ellipse most of them reach up.
        const out = Math.atan2(a * Math.sin(turn), b * Math.cos(turn)), way = mix(turn, out, 0.45);
        const arm = take.add(POSES[pose]);
        arm.at
          .move(HEART[0], HEART[1] + y, HEART[2] + z)
          .scale(side, 1, 1)
          .move(a * Math.cos(turn) * open, b * Math.sin(turn) * open, 0)
          .turn(2, way - grip.lean)
          .turn(0, 0.16 * Math.sin(time * 1.3 + n * 1.9))
          .scale(size * during(u, 0, 0.35));
        const held = take.add(WEAPONS[(n * 7) % WEAPONS.length]);
        held.at.copy(arm.at).move(...grip.at).face(grip.out, grip.up, grip.side);
        for (const thing of [arm, held]) {
          thing.baked = 0;
          thing.drained = drained;
          thing.haze = [0, 0.1, 0.25, 0.42][ring];
          thing.finer = 2 - 0.8 * drained;
          thing.gap = 1.4;
          thing.glow = 0.35 + 0.35 * awe;
        }
        arm.fade = [7, 0, 0, 0.5];
      }
    }
  }
}
