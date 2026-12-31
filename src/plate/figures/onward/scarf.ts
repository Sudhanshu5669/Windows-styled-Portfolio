// The scarf. It's the only thing that stays, whoever has it on.

import { turn, type Turn } from '../../film/bones';
import type { Take, Thing } from '../../film';
import { mix } from '../../maths';
import type { Vec3 } from '../../stipple';
import { bonesOf, mix3, type Walker } from './cast';

const bones = bonesOf('storm', 'scarf');
/** The ring around his neck, and both ends. These have to be the same as in scarf.py. */
const RING = 8, ENDS = [['tail', 11], ['end', 7]] as const;
/** Between which bones of the ring both ends come out. */
const LEAVES = [3, 4] as const;

/** What the scarf has to go around: how much wider than his bare neck that is, to his sides and to his front and back, and how much further up, in metres. */
export type Collar = Vec3;

/** What the air does to it, or the water. */
export interface Wind {
  /** How fast waves go along it, in radians a second, and how far they swing. */
  fast: number;
  wild: number;
  /** How far it hangs down, in radians. Below 0 it floats upwards. */
  hangs: number;
  /** How far from one wave to the next: with 1 there is about one of them on it. */
  short: number;
}

export const mixWind = (a: Wind, b: Wind, k: number): Wind => ({ fast: mix(a.fast, b.fast, k), wild: mix(a.wild, b.wild, k), hangs: mix(a.hangs, b.hangs, k), short: mix(a.short, b.short, k) });

const NECK = bones.was('neck');
/** Every wave has to be back where it began when the film is over, so all of them are a whole number of hundredths as fast as the wind (see WHOLE in index.ts). */
const even = (fast: number) => Math.round(fast * 100) / 100;

/**
 * Puts it around his neck. `phase` is how many radians of waves have gone along it so far. While it changes hands, `next` is whoever gets
 * it, and `k` how far it has already got: no two of them hold their head in quite the same way.
 */
export function scarf(take: Take, { who, bones: his }: Walker, [wide, deep, up]: Collar, { wild, hangs, short }: Wind, phase: number, next?: Walker, k = 0): Thing {
  const theirs = next?.bones ?? his, thing = take.add('scarf'), now = mix3(his.at('neck', NECK), theirs.at('neck', NECK), k), there = theirs.turned('neck'), turned = his.turned('neck').map((n, i) => mix(n, there[i], k)) as unknown as Turn;
  thing.at.copy(who.at);
  // It never keeps still, so its light can't be baked in.
  Object.assign(thing, { baked: 0, finer: 2.5, largest: 1.3, gap: 1.2 });
  bones.rest().move(now[0] - NECK[0], now[1] - NECK[1], now[2] - NECK[2]).hold('neck', turned);
  // The ring gets as wide as whatever he has on there, without getting any thicker.
  const out = (i: number): Vec3 => {
    const [x, y, z] = bones.was(`ring${i}`), a = x - NECK[0], b = y - NECK[1], c = z - NECK[2], size = Math.hypot(a, b, c), side = Math.abs(a) / size, much = (mix(deep, wide, side * side)) / size;
    // Up is along his neck.
    const [p, q, r] = [a * much, b * much + up * 0.6, c * much + up * 0.8];
    return [turned[0] * p + turned[1] * q + turned[2] * r, turned[3] * p + turned[4] * q + turned[5] * r, turned[6] * p + turned[7] * q + turned[8] * r];
  };
  const moved = Array.from({ length: RING }, (_, i) => out(i));
  moved.forEach((way, i) => bones.move(...way, `ring${i}`));
  const [a, b] = LEAVES.map(i => moved[i]);
  ENDS.forEach(([name, many], k) => {
    bones.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, `${name}0`);
    for (let i = 0; i < many; i++) {
      const s = i / (many - 1), grown = 0.35 + 0.65 * s;
      // Quick waves and slow ones go along it, and nobody sees them come back in the same way.
      const quick = (f: number, from: number) => Math.sin(phase * even((k ? 1.13 : 1) * f) + (k * 2.1 - i * 0.62 * short) * f + from);
      const slow = (f: number, from: number) => Math.sin(phase * even(0.37 * f) + (k - i * 0.31 * short) * f + from);
      const lift = -hangs * (0.35 + 0.65 * Math.min(1, s * 2)) + wild * grown * (0.62 * quick(1, 0) + 0.30 * slow(1.7, 0) + 0.20 * quick(1.63, 1.3));
      const aside = (k ? 0.16 : -0.10) * (1 - s) + wild * grown * (0.38 * quick(0.83, 1.9) + 0.22 * slow(1, 0.7));
      bones.hold(`${name}${i}`, turn(lift, aside, wild * (0.9 * slow(1.3, 0.8) + 0.5 * quick(0.71, 2.4)) * s));
    }
  });
  thing.pose = bones.done();
  return thing;
}
