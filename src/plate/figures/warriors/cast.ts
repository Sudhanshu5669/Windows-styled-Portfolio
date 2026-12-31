// The five of them, their bones, and what they hold.

import type { Moment } from '../../figure';
import type { Take, Thing } from '../../film';
import { Skeleton, type Joints, type Turn } from '../../film/bones';
import { fly as flyPast, type Camera, type Key } from '../../film/space';
import { cross, mix, unit } from '../../maths';
import type { Vec3 } from '../../stipple';
import reels from './reels.json';

type Pieces = Readonly<Record<string, { joints?: unknown }>>;
/** Somebody's bones, the way they were sculpted. */
export const bonesOf = (reel: keyof typeof reels, name: string) => new Skeleton((reels[reel].pieces as Pieces)[name].joints as Joints);

/** The disc that it always comes back to: the sun, a pendant and the moon are in the same place on the page, and equally large. */
export const DISC = { x: 0, y: 0.2, r: 0.72 } as const;

/** What every scene gets to know. */
export interface Stage {
  take: Take;
  m: Moment;
  /** Seconds since it began. */
  t: number;
  /** Whether a sculpture has arrived. */
  has(name: string): boolean;
}

export const add3 = (a: Vec3, b: Vec3, much = 1): Vec3 => [a[0] + b[0] * much, a[1] + b[1] * much, a[2] + b[2] * much];
export const mix3 = (a: Vec3, b: Vec3, k: number): Vec3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
/** Where a turn takes a direction. */
export const turned = (t: Turn, [x, y, z]: Vec3): Vec3 => [t[0] * x + t[1] * y + t[2] * z, t[3] * x + t[4] * y + t[5] * z, t[6] * x + t[7] * y + t[8] * z];
/** The part of a direction that is at a right angle to another one. */
export const beside = (v: Vec3, axis: Vec3): Vec3 => unit(add3(v, axis, -(v[0] * axis[0] + v[1] * axis[1] + v[2] * axis[2])));

/**
 * Puts something into somebody's hand, or on their arm. `at` is where it is held, `up` where its top points and `right` where its right
 * side does, all of it in the pose that they were sculpted in. The bone takes it along from there.
 */
export function carry(thing: Thing, who: Thing, bones: Skeleton, bone: string, at: Vec3, up: Vec3, right: Vec3): Thing {
  const how = bones.turned(bone), y = unit(turned(how, up)), x = beside(turned(how, right), y);
  thing.at.copy(who.at).move(...bones.at(bone, at)).face(x, y, cross(x, y));
  return thing;
}

/** The shield of Achilles looks the same in both scenes that it's in. On white paper it's like a Greek vase, with black figures on a light ground. */
export function vase(shield: Thing): void {
  shield.bright = 2.1;
  shield.pale = 0.15;
  shield.finer = 4;
  shield.largest = 1.2;
  shield.grooves = 0;
}

/** Flies past all of these places with a steady hand. */
export const fly = (camera: Camera, keys: readonly Key[], t: number) => flyPast(camera, keys, t, 8, true);

/** Up and down as slowly as somebody breathes who is calm, from -1 to 1. */
export const breath = (time: number) => Math.sin(time * 1.35) + 0.18 * Math.sin(time * 2.7 + 0.6);

/** How far something has swung that was pushed once: 0 at first, 1 in the end, and back and forth in between. */
export const settle = (t: number, often = 9, calm = 4) => (t <= 0 ? 0 : 1 - Math.cos(t * often) * Math.exp(-t * calm));
