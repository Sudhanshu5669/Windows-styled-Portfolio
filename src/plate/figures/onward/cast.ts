// What all worlds have in common: who is in them, where the ground is, and where the camera is.

import { Skeleton, type Joints } from '../../film/bones';
import type { Moment } from '../../figure';
import type { Take, Thing } from '../../film';
import type { Camera, Key } from '../../film/space';
import { mix } from '../../maths';
import type { Vec3 } from '../../stipple';
import reels from './reels.json';
import type { Collar, Wind } from './scarf';
import { CYCLE, foothold, PACE, type Feet, type Way } from './walk';

type Pieces = Readonly<Record<string, { joints?: unknown }>>;
/** Somebody's bones, the way they were sculpted. */
export const bonesOf = (reel: keyof typeof reels, name: string) => new Skeleton((reels[reel].pieces as Pieces)[name].joints as Joints);

/** What every world gets to know. */
export interface Stage {
  take: Take;
  m: Moment;
  /** Seconds since the front went over him. While it's still on its way, this is below 0. */
  t: number;
  /** Seconds for everything that never stops, such as the wind. */
  time: number;
  /** Where he is: how far he has come in this world, how high the ground is there, and what his legs need to know. */
  x: number;
  y: number;
  way: Way;
  /** Whether a sculpture has arrived. */
  has(name: string): boolean;
  /** Which half of the weather belongs to this world: 0 is ahead of the front, 1 behind it. */
  side: number;
}

/** What the rest of the picture has to know about him, such as where his scarf is tied. */
export interface Walker {
  who: Thing;
  bones: Skeleton;
  feet: Feet;
}

/** How high the ground is where his feet come down: for the right one and the left one, step by step from the third one before he enters. */
export interface Steps {
  right: readonly number[];
  left: readonly number[];
}
/** So many of them were made before he enters. */
const BEFORE = 2;

/** One of the worlds. */
export interface World {
  /** How high the ground is, all in all. */
  rise?(x: number): number;
  steps?: Steps;
  /** How much thicker his soles are than most, in metres. */
  sole?: number;
  /** Where the camera is while he's here, compared to where he is. It's always the same at both ends, so that one world follows the other. */
  keys: readonly Key[];
  /** What his scarf goes around here, and what the wind does to it. */
  collar: Collar;
  wind: Wind;
  /** Puts everything into the picture. */
  show(stage: Stage): Walker;
}

/** Where the camera is when a front goes by. */
export const BESIDE: Omit<Key, 't'> = { eye: [0.5, 0.95, 7.4], target: [0.5, 1.14, 0], lens: 5.2 };

/** Where he is in a world, after so many seconds. */
export function wayIn({ rise = () => 0, steps, sole }: Pick<World, 'rise' | 'steps' | 'sole'>, t: number): Way {
  const x = PACE * t, count = t / CYCLE;
  return {
    steps: count,
    x,
    height: rise(x),
    sole,
    ground(at, side) {
      const first = foothold(side < 0 ? 0 : 0.5, { steps: 0, x: 0 }), which = Math.round((at - first) / (CYCLE * PACE)) + BEFORE;
      return steps?.[side < 0 ? 'right' : 'left'][which] ?? rise(at);
    },
  };
}

export const add3 = (a: Vec3, b: Vec3, much = 1): Vec3 => [a[0] + b[0] * much, a[1] + b[1] * much, a[2] + b[2] * much];
export const mix3 = (a: Vec3, b: Vec3, k: number): Vec3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

/**
 * Puts him where he is. He was sculpted with his face towards us, and he walks to the right. On white paper nothing around him is as
 * dark as he is, and on black paper nothing is as bright, so everybody finds him at once.
 */
export function stand(who: Thing, x: number, y: number): Thing {
  who.at.move(x, y, 0).turn(1, Math.PI / 2);
  return Object.assign(who, { gap: 2, finer: 2, front: 1.15, behind: 1.5, bright: 0.38, largest: 1.3, pale: 0.35 });
}

/** Puts parts of a set into the picture. We look along the ground, so if it had an outline, it would be nothing but that. */
export function set(take: Take, names: string, light: Partial<Thing>): void {
  for (const name of names.split(' ')) Object.assign(take.add(name), { bright: 1.3, largest: 1.4, finer: 4, outline: name.endsWith('ground') ? 0.15 : 0.8 }, light);
}

/** Something heavy has come down, and the camera feels it. `much` is how many metres it moves. */
export function shake(camera: Camera, much: number, time: number): void {
  if (much < 1e-4) return;
  const [a, b] = [Math.sin(time * 61) + 0.6 * Math.sin(time * 97 + 1), Math.sin(time * 73 + 2) + 0.6 * Math.sin(time * 109)].map(v => v * much * 0.6);
  camera.eye = add3(camera.eye, [a, b, 0]);
  camera.target = add3(camera.target, [a * 0.7, b * 0.7, 0]);
  camera.aim();
}
