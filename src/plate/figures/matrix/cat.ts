import { mix, smooth } from '../../maths';
import { limbsOf, shape } from '../../limb';
import type { Stipple } from '../../stipple';
import { HOME, HOUSES, leftOf, rightOf, topOf } from './city';
import { GRAVITY, TALL } from './course';
import { CAT, HAIR, OUTLINE } from './parts';
import { cycle, rig } from './runner';

// A black cat. It comes over the roofs, sits down for a moment, and jumps over the gap as if it were nothing. Then somebody else tries that.
// When it all starts again, so does the cat: it's the same function, a few seconds later.

const spine = rig.curve(5), head = rig.curve(2), tail = rig.curve(5);
/** The front ones first, and of two the right one. */
const legs = [0, 1, 2, 3].map(() => rig.curve(4, 0.3));
/** Everybody shares one rig, so somebody has to know which of its joints belong to the cat. */
export const isCats = (joint: number) => joint >= spine.first && joint <= legs[3].last;

/** How high its shoulders are, in heights of a person. It's a rather large cat. */
const SIZE = 0.19;

/**
 * A pose, in heights of its shoulders and in degrees: x and y of five joints from the rump to the neck · where the nose points, up and
 * towards us · how far up from straight back the four parts of the tail point · x and y of every paw
 */
type Pose = readonly number[];

const SIT: Pose = [-0.36, 0.28, -0.42, 0.62, -0.25, 0.95, -0.03, 1.2, 0.09, 1.42, -4, 0, -36, -8, 0, 24, 0.16, 0, 0.24, 0, 0.02, 0, 0.1, 0];
const blend = (a: Pose, b: Pose, k: number): Pose => a.map((x, i) => mix(x, b[i], k));

/** Where a paw is while the cat gallops: how far in front of the middle, and how high. */
const FRONT = cycle([[0, 0.98, 0], [0.085, 0.385, 0], [0.17, -0.21, 0], [0.3, -0.3, 0.38], [0.48, 0.1, 0.62], [0.68, 0.75, 0.72], [0.86, 1.18, 0.42]], 0.17);
const HIND = cycle([[0, 0.3, 0], [0.085, -0.3, 0], [0.17, -0.9, 0], [0.3, -1.38, 0.34], [0.46, -1.42, 0.62], [0.64, -0.85, 0.6], [0.82, -0.1, 0.36]], 0.17);
/** The front paws come down at 0, and the hind ones push off here. From there to 1 it's in the air, so a jump is only a long way from here to there. */
const OFF = 0.58, STRIDE = 0.8;

function gallop(at: number): Pose {
  const wave = (from: number) => Math.cos(2 * Math.PI * (at - from));
  // Curled up while the paws pass each other, and stretched in the air.
  const curl = wave(0.34), high = 1.02 + 0.12 * wave(0.79), tip = -0.12 * wave(0.1), c = Math.cos(tip), s = Math.sin(tip);
  const back = [[-0.62 + 0.15 * curl, -0.02 - 0.09 * curl], [-0.3 + 0.06 * curl, 0.04 + 0.1 * curl], [0.05, 0.03 + 0.13 * curl], [0.43 - 0.08 * curl, 0], [0.7 - 0.1 * curl, 0.15 - 0.05 * curl]];
  return [
    ...back.flatMap(([x, y]) => [x * c - y * s, high + x * s + y * c]), -6, 0, ...[4, 10, 18, 26].map((up, i) => up + 24 * wave(0.44 + 0.1 * i)),
    ...[0, 0.07].flatMap(late => [FRONT(at - late, 1), FRONT(at - late, 2)]), ...[0.4, 0.47].flatMap(late => [HIND(at - late, 1), HIND(at - late, 2)]),
  ];
}

/** Puts its joints there. Everything is in heights of a person. */
function pose(p: Pose, x: number, y: number, z: number): void {
  const put = (joint: number, a: number, b: number, c = 0) => rig.put(joint, x + a * SIZE, y + b * SIZE, z + c * SIZE), rad = (degrees: number) => (degrees * Math.PI) / 180;
  for (let i = 0; i < 5; i++) put(spine.first + i, p[i * 2], p[i * 2 + 1]);
  const nose = rad(p[10]), aside = rad(p[11]), skull = [p[8] + 0.02, p[9] + 0.08];
  put(head.first, skull[0], skull[1]);
  put(head.last, skull[0] + 0.38 * Math.cos(nose) * Math.cos(aside), skull[1] + 0.38 * Math.sin(nose), 0.38 * Math.cos(nose) * Math.sin(aside));
  let a = p[0] - 0.08, b = p[1] + 0.06;
  put(tail.first, a, b);
  for (let i = 0; i < 4; i++) {
    a -= 0.3 * Math.cos(rad(p[12 + i]));
    b = Math.max(0.05, b + 0.3 * Math.sin(rad(p[12 + i])));
    put(tail.first + 1 + i, a, b);
  }
  legs.forEach((leg, i) => {
    const front = i < 2, side = i % 2 ? -0.13 : 0.13, joint = front ? 6 : 0;
    const hip = [p[joint] + (front ? 0.04 : 0.1), p[joint + 1] - 0.09], paw = [p[16 + i * 2], p[17 + i * 2] + 0.05];
    // On a hind leg, the heel is far up and points back.
    const far = Math.hypot(hip[0] - paw[0], hip[1] - paw[1]), heel = front ? 0 : 0.45, up = [mix((hip[0] - paw[0]) / far, -0.75, heel), mix((hip[1] - paw[1]) / far, 0.66, heel)];
    const long = (front ? 0.14 : 0.3) / Math.hypot(up[0], up[1]);
    put(leg.first, hip[0], hip[1], side);
    put(leg.first + 2, paw[0] + up[0] * long, paw[1] + up[1] * long, side);
    put(leg.last, paw[0] + 0.04, paw[1], side);
    rig.reach(leg, 0.42 * SIZE, 0.42 * SIZE, front ? -1 : 1, 0.2, 0);
  });
}

// --- Where it goes ---

interface Moment {
  pose: Pose;
  x: number;
  y: number;
}
const way: { from: number; at(t: number): Moment }[] = [];
let clock = 0;
function then(long: number, at: (t: number) => Moment): number {
  way.push({ from: clock, at });
  return (clock += long) - long;
}

/** Along a roof, from where it comes down to where it jumps. */
function along(from: number, to: number, y: number, speed: number, start = 0): void {
  const far = to - from, steps = Math.max(1, Math.round(far / STRIDE + start - OFF)) + OFF - start;
  then(far / speed, t => ({ pose: gallop(start + (steps * speed * t) / far), x: from + speed * t, y }));
}
/** Through the air. */
const over = (from: number, to: number, low: number, high: number, speed: number) => {
  const long = (to - from) / speed;
  return then(long, t => ({ pose: gallop(mix(OFF, 1, t / long)), x: from + speed * t, y: mix(low, high, t / long) + 0.5 * GRAVITY * t * (long - t) }));
};

/** How close to the edge it jumps, and how far from it it comes down. Next to the runner it sits down. */
const CLOSE = 0.05, INSIDE = 0.14, SEAT = -0.56;
const before = HOUSES[HOME - 1], here = leftOf(HOUSES[HOME]) + INSIDE, FAST = 2.4;
along(leftOf(before) + 0.2, rightOf(before) - CLOSE, topOf(before), FAST);
over(rightOf(before) - CLOSE, here, topOf(before), 0, FAST);
{
  const far = SEAT - here, brakes = 0.8, long = (far - brakes) / FAST + (2 * brakes) / FAST, steps = Math.round(far / STRIDE);
  then(long, t => {
    const left = Math.max(0, long - t), gone = left > (2 * brakes) / FAST ? FAST * t : far - (left * FAST) ** 2 / (4 * brakes);
    return { pose: blend(gallop((steps * gone) / far), SIT, smooth(long - 0.34, long, t)), x: here + gone, y: 0 };
  });
}
/** It looks at us, and waves with the tip of its tail. */
const SITS = then(1, t => {
  const looks = smooth(0.12, 0.3, t) * (1 - smooth(0.72, 0.9, t));
  return { pose: SIT.map((x, i) => x + (i === 11 ? 58 * looks : i === 10 ? 8 * looks : i > 12 && i < 16 ? (i - 12) * 13 * Math.sin(t * 11 - i) * smooth(0, 0.2, t) : 0)), x: SEAT, y: 0 };
});
then(0.2, t => ({ pose: blend(SIT, gallop(0.42), smooth(0, 0.2, t)), x: SEAT, y: 0 }));
along(SEAT, -CLOSE, 0, 1.7, 0.42);
const JUMPS = clock;
for (let i = HOME; i < HOUSES.length - 1; i++) {
  const [house, next] = [HOUSES[i], HOUSES[i + 1]], speed = i === HOME ? 3.1 : 3.4;
  over(rightOf(house) - CLOSE, leftOf(next) + INSIDE, topOf(house), topOf(next), speed);
  along(leftOf(next) + INSIDE, rightOf(next) - CLOSE, topOf(next), i === HOME ? 2.7 : speed);
}

/** When it comes, both times. It jumps over the gap just before somebody else does. */
export const COMES = [7.5 - JUMPS, 16.15 - JUMPS] as const;
/** The second time, something is wrong for a moment. */
const GLITCH = COMES[1] + SITS + 0.48;

interface Cat {
  x: number;
  y: number;
  /** How wrong it looks, from 0 to 1. */
  wrong: number;
}

/** Moves it, and says where it is. `z` is how much closer to us than the runner it walks, in heights of a person. Nothing if there's no cat right now. */
export function prowl(t: number, z: number): Cat | null {
  const since = t - COMES[t < COMES[1] ? 0 : 1];
  if (since < 0 || since >= clock) return null;
  const { from, at } = way.findLast(({ from }) => from <= since)!, { pose: p, x, y } = at(since - from);
  pose(p, x / TALL, y / TALL, z);
  return { x, y, wrong: t > GLITCH && t < GLITCH + 0.2 ? 1 : 0 };
}

// --- What it looks like ---

/** Half the width and half the depth of everything. */
const BACK = shape([[-0.25, 0.08, 0.08], [0, 0.19, 0.16], [1, 0.21, 0.17], [2, 0.24, 0.18], [3, 0.23, 0.17], [4, 0.14, 0.13]], SIZE * TALL);
const SKULL = shape([[0, 0.1], [0.3, 0.18, 0.17], [0.6, 0.165, 0.15], [0.85, 0.1], [1.05, 0.04]], SIZE * TALL);
const TAIL = shape([[0, 0.06], [2, 0.045], [4, 0.04]], SIZE * TALL);
const FORELEG = shape([[0, 0.15, 0.1], [1, 0.085], [2, 0.055], [3, 0.06]], SIZE * TALL), THIGH = shape([[0, 0.2, 0.12], [1, 0.13, 0.1], [2, 0.055], [3, 0.06]], SIZE * TALL);

/** Has to stand somewhere while it's drawn. */
export const still = () => pose(gallop(0.02), 0, 0, 0);

export function drawCat(s: Stipple): void {
  const limb = limbsOf(s, rig), fur = { tone: HAIR, hide: 0.012 }, line = { tone: OUTLINE, gap: 0.0095 }, k = SIZE * TALL;
  const body = limb(spine, BACK, CAT), skull = limb(head, SKULL, CAT), long = limb(tail, TAIL, CAT);
  body.fill(-0.2, 4, 15000, fur);
  body.edge(-0.25, 4, line);
  skull.fill(0, 1, 18000, fur);
  skull.edge(0.1, 1.05, line);
  long.mark(t => [0, 4 * t, 0], { ...line, hide: 0.008 });
  legs.forEach((leg, i) => {
    const one = limb(leg, i < 2 ? FORELEG : THIGH, CAT);
    one.fill(0, 3, 15000, fur);
    one.edge(0.5, 3, line);
  });
  for (const side of [-1, 1]) {
    // Ears, and an eye that shines.
    skull.mark(t => [(-0.12 - 0.22 * (1 - Math.abs(2 * t - 1))) * k, 0.12 + 0.34 * t, side * 0.09 * k], { ...line, hide: 0.006 });
    skull.mark(t => [-0.03 * k, 0.62 + 0.08 * t, side * 0.16 * k], { tone: OUTLINE, accent: 1, gap: 0.004 });
  }
}
