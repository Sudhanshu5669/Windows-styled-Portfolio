import { clamp, mix } from '../../maths';
import { Rig } from '../../rig';
import type { Vec3 } from '../../stipple';

// Somebody in a long coat: a skeleton, the poses it can take, and how it runs.
//
// Everything here is measured in heights of a person. x is the way they run, y is up and z is towards us, so their right side is
// the one we see. The coat below the waist is loose, and coat.ts takes care of it.

export const rig = new Rig();

export const torso = rig.curve(5);
export const head = rig.curve(2);
/** Of two, the first is on their right. */
export const arms = [rig.curve(4, 0.3), rig.curve(4, 0.3)];
export const legs = [rig.curve(3, 0.3), rig.curve(3, 0.3)];
export const shoes = [rig.curve(2), rig.curve(2)];

const THIGH = 0.245, SHIN = 0.245, UPPER = 0.165, FORE = 0.145, HAND = 0.085;
/** How high the ankles are above the ground, and how far the hips are above the ankles when they stand. */
const ANKLE = 0.045, TALL = 0.483;
/** Half of how far apart the hips are, and the shoulders. */
const HIP = 0.048, SHOULDER = 0.1;

/**
 * A pose, in degrees, except for the first number: how much lower the hips are than when they stand.
 *
 *   down, lean of the hips, of the chest and of the head · turn of the hips and of the chest, to the left ·
 *   for the right arm and then the left one: swing to the front, out to the side, bend of the elbow, and how far that points inwards ·
 *   for the right leg and then the left one: swing to the front, bend of the knee, tip of the foot down, and out to the side
 */
export type Pose = readonly number[];

const pose = (body: number[], right: number[], left: number[], rightLeg: number[], leftLeg: number[]): Pose => [...body, ...right, ...left, ...rightLeg, ...leftLeg];

export const POSES = {
  stand: pose([0.004, 0, 0, 4, 0, 0], [-4, 9, 12, 20], [4, 9, 14, 20], [3, 2, 0, 5], [-3, 3, 0, 5]),
  /** Looks down into the street. */
  peer: pose([0.02, 6, 16, 26, 0, 8], [-10, 14, 24, 20], [6, 12, 18, 20], [12, 12, 0, 5], [-14, 6, 0, 5]),
  /** Ready to go: low, and leaning into it. */
  ready: pose([0.09, 24, 16, -26, -14, 18], [-52, 12, 70, 10], [46, 10, 84, 30], [52, 72, 0, 4], [-2, 32, 58, 4]),
  /** Pushes off with the left leg. */
  leap: pose([0, 8, 4, -6, 10, -16], [62, 16, 78, 20], [-46, 22, 60, 10], [74, 78, 10, 4], [-30, 8, 50, 4]),
  /** In the middle of a jump: legs wide apart, arms out. */
  soar: pose([0, 14, 2, -14, 8, -14], [28, 74, 30, 0], [-34, 78, 34, 0], [78, 34, 16, 10], [-52, 62, 50, 10]),
  /** Coming down: feet to the front, arms up. */
  land: pose([0, 2, 18, -10, 0, 0], [-34, 58, 44, 0], [-14, 66, 40, 0], [64, 34, -14, 8], [34, 52, 2, 8]),
  /** On the ground, deep in their knees, with one hand down. */
  crouch: pose([0.3, 34, 26, -38, 0, -22], [58, 12, 4, 10], [-58, 40, 26, 0], [104, 128, 0, 10], [6, 62, 78, 12]),
  /** Falling, seen a little from below: everything goes up. */
  fall: pose([0, 40, 14, -30, 6, 10], [118, 52, 34, 0], [70, 70, 58, 0], [44, 66, 30, 14], [-18, 52, 40, 16]),
  flail: pose([0, 52, 6, -34, -8, -12], [56, 74, 62, 0], [132, 48, 26, 0], [-22, 58, 36, 14], [52, 74, 26, 16]),
  /** Just misses the edge. */
  reach: pose([0, 24, 10, -26, 6, -18], [112, 14, 14, 0], [-30, 50, 46, 0], [30, 58, 30, 8], [-34, 48, 46, 10]),
  /** Before taking off. */
  coil: pose([0.33, 40, 32, -30, 0, 0], [30, 14, 26, 20], [-30, 34, 34, 0], [104, 128, 0, 12], [8, 60, 80, 12]),
  /** Hangs from the edge by one hand. */
  hang: pose([0, 4, -4, -24, 0, 24], [172, 6, 6, 0], [54, 26, 74, 20], [12, 26, 40, 6], [-14, 42, 52, 8]),
  /** Looks at the hands: still there. */
  look: pose([0.012, 2, 10, 26, 0, 0], [34, 8, 84, 26], [30, 8, 92, 26], [4, 5, 0, 5], [-4, 6, 0, 5]),
  /** One fist up. */
  fly: pose([0, 0, -8, -14, 0, 14], [174, 4, 6, 0], [-14, 16, 10, 10], [4, 6, 66, 2], [-4, 26, 70, 3]),
} as const satisfies Record<string, Pose>;

export const blend = (a: Pose, b: Pose, k: number): Pose => a.map((x, i) => mix(x, b[i], k));

/** The same with left and right swapped. */
export const mirror = (p: Pose): Pose => [...p.slice(0, 4), -p[4], -p[5], ...p.slice(10, 14), ...p.slice(6, 10), ...p.slice(18, 22), ...p.slice(14, 18)];

/** From one pose to the next without ever stopping in between. `keys` says when to be where. */
export function through(keys: readonly (readonly [when: number, pose: Pose])[], t: number): Pose {
  const last = keys.length - 1;
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[last][0]) return keys[last][1];
  let i = 0;
  while (keys[i + 1][0] < t) i++;
  const [before, from, to, after] = [Math.max(0, i - 1), i, i + 1, Math.min(last, i + 2)].map(k => keys[k]), long = to[0] - from[0], u = (t - from[0]) / long;
  return from[1].map((a, k) => {
    // The first and the last one are where they come to rest.
    const b = to[1][k], out = i ? ((b - before[1][k]) / (to[0] - before[0])) * long : 0, into = i + 1 < last ? ((after[1][k] - a) / (after[0] - from[0])) * long : 0;
    return a + u * (out + u * (3 * (b - a) - 2 * out - into + u * (out + into - 2 * (b - a))));
  });
}

// --- Running ---

/** Where an ankle is while they run, from one step of that foot to the next: how far in front of the hips, how high, and how far the foot is tipped down. */
const STEP = [
  [0, 0.19, 0.045, -4], [0.11, -0.045, 0.045, 0], [0.22, -0.28, 0.095, 46], [0.32, -0.345, 0.225, 84], [0.42, -0.285, 0.35, 96], [0.52, -0.13, 0.385, 78],
  [0.62, 0.075, 0.345, 48], [0.72, 0.235, 0.26, 20], [0.82, 0.3, 0.165, -2], [0.92, 0.265, 0.085, -10],
] as const;
/** For how much of that the foot is on the ground, and how far they get meanwhile. */
const STANCE = 0.22, REACH = STEP[0][1] - STEP[2][1];
/** How far they get with two steps. */
export const STRIDE = REACH / STANCE;

/**
 * What a foot does from one step to the next: a smooth way through all of these, round and round. Each of them has a time from 0 to 1, how far
 * in front that is, and more. Up to `stance` it is on the ground and stays where it is while they go past, so from here it moves back at an
 * even speed. The way takes a time, and which of the numbers you want to know.
 */
export const cycle = (keys: readonly (readonly number[])[], stance: number) => (at: number, k: number): number => {
  const n = keys.length, t = at - Math.floor(at);
  let i = n - 1;
  while (keys[i][0] > t) i--;
  const [a, b, c, d] = [-1, 0, 1, 2].map(j => {
    const key = keys[(i + j + n) % n];
    return { t: key[0] + Math.floor((i + j) / n), v: key[k] };
  });
  if (k === 1 && c.t <= stance) return mix(b.v, c.v, (t - b.t) / (c.t - b.t));
  const long = c.t - b.t, u = (t - b.t) / long, m = ((c.v - a.v) / (c.t - a.t)) * long, o = ((d.v - b.v) / (d.t - b.t)) * long;
  return b.v + u * (m + u * (3 * (c.v - b.v) - 2 * m - o + u * (m + o - 2 * (c.v - b.v))));
};
const path = cycle(STEP, STANCE);

const DEGREES = 180 / Math.PI;

/** The hip and the knee that bring an ankle to a place, seen from the hips. */
function bendTo(x: number, y: number): [hip: number, knee: number] {
  const far = clamp(Math.hypot(x, y), 0.08, THIGH + SHIN - 0.0005);
  const knee = Math.PI - Math.acos((THIGH ** 2 + SHIN ** 2 - far ** 2) / (2 * THIGH * SHIN));
  const up = Math.acos((THIGH ** 2 + far ** 2 - SHIN ** 2) / (2 * THIGH * far));
  return [(Math.atan2(x, -y) + up) * DEGREES, knee * DEGREES];
}

/**
 * A moment of a run. At a whole number the right foot comes down, and half way to the next one the left. `size` is how long the steps
 * are, next to a full sprint. After a jump they `sink` into their knees.
 */
export function run(steps: number, size = 1, sink = 0): Pose {
  const beat = 2 * Math.PI * steps, lean = 13 * size + 90 * sink, most = Math.min(1, size);
  // They sink onto the foot that comes down, and are highest between two steps.
  const down = 0.022 + 0.02 * most * Math.cos(2 * beat - 1.5) + sink;
  const leg = (at: number): number[] => {
    const [hip, knee] = bendTo(path(at, 1) * size, mix(ANKLE, path(at, 2), most) - (ANKLE + TALL - down));
    return [hip + lean, knee, path(at, 3) * most, 2]; // the hips lean, and the legs hang from them
  };
  const swing = Math.cos(beat - 0.8 * 2 * Math.PI) * most, arm = (way: number) => [-8 - 50 * way, 12 + 5 * way, 40 + 52 * most - 14 * way, 16 - 14 * way];
  return pose([down, lean, 3, -10, 9 * swing, -15 * swing], arm(swing), arm(-swing), leg(steps), leg(steps + 0.5));
}

// --- From a pose to where every joint is ---

/** Three directions: to the front, up and to the right. */
type Frame = readonly [Vec3, Vec3, Vec3];

const add = (a: Vec3, b: Vec3, k: number): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/** Part of one direction and part of another one, by an angle. */
const between = (a: Vec3, b: Vec3, angle: number): Vec3 => {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s];
};
const less = (a: Vec3): Vec3 => [-a[0], -a[1], -a[2]];

const lean = ([front, up, right]: Frame, angle: number): Frame => [between(front, less(up), angle), between(up, front, angle), right];
const turnLeft = ([front, up, right]: Frame, angle: number): Frame => [between(front, less(right), angle), up, between(right, front, angle)];

const rad = (degrees: number) => degrees / DEGREES;

/** Which way they face, as an angle around them: 0 is the way they run, and a quarter turn is towards us. */
export interface Stance {
  x: number;
  /** How high up the ground is, or wherever their feet would be if they stood. */
  y: number;
  z: number;
  facing?: number;
  /** How far all of them has tipped over to the front, around their hips. */
  tipped?: number;
}

/** What the coat has to know about the body. */
export interface Hips {
  frame: Frame;
  /** The middle of the waist. */
  waist: Vec3;
}

/** Puts every joint where it belongs in this pose. */
export function take(p: Pose, { x, y, z, facing = 0, tipped = 0 }: Stance): Hips {
  const [down, hipLean, chestLean, headLean, hipTurn, chestTurn] = p;
  const root = lean(turnLeft([[1, 0, 0], [0, 1, 0], [0, 0, 1]], -facing), tipped);
  const low = turnLeft(lean(root, rad(hipLean)), rad(hipTurn)), high = turnLeft(lean(root, rad(hipLean + chestLean)), rad(chestTurn)), skull = lean(turnLeft(root, rad(chestTurn / 3)), rad(hipLean + chestLean + headLean));
  const pelvis: Vec3 = [x, y + ANKLE + TALL - down, z];
  const way = ([front]: Frame) => Math.atan2(front[0], front[2]);
  const put = (joint: number, at: Vec3, turn = 0) => rig.put(joint, ...at, turn);

  const waist = add(pelvis, low[1], 0.075), chest = add(waist, high[1], 0.12), neck = add(chest, high[1], 0.115), chin = add(add(neck, high[1], 0.03), skull[0], 0.012);
  put(torso.first, add(pelvis, low[1], -0.03), way(low));
  put(torso.first + 1, waist, way(low));
  put(torso.first + 2, chest, way(high));
  put(torso.first + 3, neck, way(high));
  put(torso.last, chin, way(high));
  put(head.first, add(chin, skull[1], -0.012), way(skull));
  put(head.last, add(chin, skull[1], 0.128), way(skull));

  [0, 1].forEach(i => {
    const side = i ? -1 : 1, [swing, out, elbow, inwards] = p.slice(6 + i * 4, 10 + i * 4).map(rad), [hip, knee, foot, spread] = p.slice(14 + i * 4, 18 + i * 4).map(rad);
    const outwards = (frame: Frame): Vec3 => (side > 0 ? frame[2] : less(frame[2]));

    // An arm hangs down, swings to the front and then out to the side. Its elbow bends the way the front of it looks.
    const shoulder = add(add(neck, high[2], side * SHOULDER), high[1], -0.012), hangs = between(less(high[1]), high[0], swing);
    const upper = between(hangs, outwards(high), out), front = between(between(high[0], high[1], swing), less(outwards(high)), inwards);
    const fore = between(upper, front, elbow), at = add(shoulder, upper, UPPER), wrist = add(at, fore, FORE);
    put(arms[i].first, shoulder);
    put(arms[i].first + 1, at);
    put(arms[i].first + 2, wrist);
    put(arms[i].last, add(wrist, between(fore, front, 0.25), HAND));

    const socket = add(pelvis, low[2], side * HIP), thigh = between(between(less(low[1]), low[0], hip), outwards(low), spread);
    const shin = between(thigh, less(between(low[0], low[1], hip)), knee), at2 = add(socket, thigh, THIGH), ankle = add(at2, shin, SHIN);
    put(legs[i].first, socket);
    put(legs[i].first + 1, at2);
    put(legs[i].last, ankle);
    // A foot is tipped against all of them, and not against the shin. So it stays flat on the ground.
    const toes = between(root[0], less(root[1]), foot), sole = between(root[1], root[0], foot);
    put(shoes[i].first, add(add(ankle, toes, -0.035), sole, -0.022));
    put(shoes[i].last, add(add(ankle, toes, 0.105), sole, -0.03));
  });
  return { frame: low, waist };
}
