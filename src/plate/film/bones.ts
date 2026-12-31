// People who move.
//
// A sculpture of somebody knows where the joints are, and every dot on it knows which bones it follows, and how much. On every
// frame the figure turns some bones, or says where a hand or a foot should be, and the graphics card takes the dots there.
//
// All of it is measured in the axes of the sculpture: x goes to our right, y goes up, and z comes towards us.

import { cross, unit } from '../maths';
import type { Vec3 } from '../stipple';

/** Which bone each bone hangs on, and where it begins in the pose that it was sculpted in. Nobody comes before the one they hang on. */
export type Joints = Readonly<Record<string, readonly [on: string | null, x: number, y: number, z: number]>>;

/** Where three directions go, one row after the other. */
export type Turn = readonly [number, number, number, number, number, number, number, number, number];

/** Dots have room for three bones out of 32, and the shader has as much room for them. */
export const MOST = 32;
/** Numbers for each bone: three rows of four. The last one in a row is how far it has moved. */
const ROOM = 12;

const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const along = (a: Vec3, b: Vec3, much: number): Vec3 => [a[0] + b[0] * much, a[1] + b[1] * much, a[2] + b[2] * much];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Turns around x, then around y, and then around z, in radians. */
export function turn(x: number, y = 0, z = 0): Turn {
  const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  return [e * c, e * d * b - f * a, e * d * a + f * b, f * c, f * d * b + e * a, f * d * a - e * b, -d, c * b, c * a];
}

/** One turn, and then another one. */
export function chain(a: Turn, b: Turn): Turn {
  const at = (row: number, column: number) => b[row] * a[column] + b[row + 1] * a[column + 3] + b[row + 2] * a[column + 6];
  return [at(0, 0), at(0, 1), at(0, 2), at(3, 0), at(3, 1), at(3, 2), at(6, 0), at(6, 1), at(6, 2)];
}

/** The turn that takes one direction, and another one at a right angle to it, to where two more point. */
export function between(from: Vec3, side: Vec3, to: Vec3, toSide: Vec3): Turn {
  const a = [from, side, cross(from, side)], b = [to, toSide, cross(to, toSide)];
  const at = (row: number, column: number) => b[0][row] * a[0][column] + b[1][row] * a[1][column] + b[2][row] * a[2][column];
  return [at(0, 0), at(0, 1), at(0, 2), at(1, 0), at(1, 1), at(1, 2), at(2, 0), at(2, 1), at(2, 2)];
}

/** The part of a direction that is at a right angle to another one. */
const across = (v: Vec3, axis: Vec3): Vec3 => unit(along(v, axis, -dot(v, axis)));

export class Skeleton {
  /** What the graphics card needs to know. */
  readonly rows = new Float32Array(MOST * ROOM);
  private readonly names: readonly string[];
  private readonly on: readonly number[];
  private readonly joints: readonly Vec3[];
  /** Which of them have their place on this frame. The others just go along. */
  private readonly placed: Uint8Array;

  constructor(joints: Joints) {
    this.names = Object.keys(joints);
    this.on = this.names.map(name => (joints[name][0] === null ? -1 : this.names.indexOf(joints[name][0])));
    this.joints = this.names.map(name => [joints[name][1], joints[name][2], joints[name][3]]);
    this.placed = new Uint8Array(this.names.length);
    this.rest();
  }

  private index(name: string): number {
    const i = this.names.indexOf(name);
    if (i < 0) throw new Error(`Nobody has a bone called ${name}`);
    return i;
  }

  /** Back to the pose it was sculpted in. Every frame begins like this, and goes on from the hips outwards. */
  rest(): this {
    this.placed.fill(0);
    for (let i = 0; i < MOST; i++) this.write(i, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0);
    return this;
  }

  private write(bone: number, ...[a, b, c, d, e, f, g, h, i, x, y, z]: readonly number[]): void {
    this.rows.set([a, b, c, x, d, e, f, y, g, h, i, z], bone * ROOM);
  }

  /** Makes sure that a bone went where the one it hangs on has taken it. */
  private find(bone: number): number {
    if (this.placed[bone]) return bone * ROOM;
    this.placed[bone] = 1;
    if (this.on[bone] >= 0) this.rows.copyWithin(bone * ROOM, this.find(this.on[bone]), this.on[bone] * ROOM + ROOM);
    return bone * ROOM;
  }

  private carried(at: number, [x, y, z]: Vec3): Vec3 {
    const { rows: r } = this;
    return [r[at] * x + r[at + 1] * y + r[at + 2] * z + r[at + 3], r[at + 4] * x + r[at + 5] * y + r[at + 6] * z + r[at + 7], r[at + 8] * x + r[at + 9] * y + r[at + 10] * z + r[at + 11]];
  }

  /** How a bone has turned since it was sculpted. */
  turned(name: string): Turn {
    const at = this.find(this.index(name)), { rows: r } = this;
    return [r[at], r[at + 1], r[at + 2], r[at + 4], r[at + 5], r[at + 6], r[at + 8], r[at + 9], r[at + 10]];
  }

  /** Where a place on a bone is now. Without one, it's the joint where the bone begins. */
  at(name: string, place?: Vec3): Vec3 {
    const bone = this.index(name);
    return this.carried(this.find(bone), place ?? this.joints[bone]);
  }

  /** Where a joint was in the sculpture. */
  was(name: string): Vec3 {
    return this.joints[this.index(name)];
  }

  /** Puts a bone somewhere, turned like this, wherever the one it hangs on may be. */
  private set(bone: number, [x, y, z]: Vec3, t: Turn): void {
    const [a, b, c] = this.joints[bone];
    this.write(bone, ...t, x - (t[0] * a + t[1] * b + t[2] * c), y - (t[3] * a + t[4] * b + t[5] * c), z - (t[6] * a + t[7] * b + t[8] * c));
    this.placed[bone] = 1;
  }

  /** Moves all of it, or only one bone and whatever hangs on that. */
  move(x: number, y: number, z: number, name?: string): this {
    const at = this.find(name === undefined ? 0 : this.index(name));
    this.rows[at + 3] += x;
    this.rows[at + 7] += y;
    this.rows[at + 11] += z;
    return this;
  }

  /** Turns a bone around its joint, on top of what the bones before it do. */
  turn(name: string, x: number, y = 0, z = 0): this {
    return this.hold(name, chain(turn(x, y, z), this.turned(name)));
  }

  /** Turns a bone like this in the world of the sculpture, whatever the bones before it do. */
  hold(name: string, how: Turn): this {
    const bone = this.index(name);
    this.set(bone, this.carried(this.find(bone), this.joints[bone]), how);
    return this;
  }

  /** Bends a limb of two bones so that the third one begins at a place, or as close to it as it gets. The joint in the middle goes towards `out`. */
  reach(upper: string, lower: string, end: string, goal: Vec3, out: Vec3): this {
    const [a, b, c] = [upper, lower, end].map(name => this.index(name)), [p, q, r] = [a, b, c].map(bone => this.joints[bone]);
    const first = minus(q, p), second = minus(r, q), one = Math.hypot(...first), two = Math.hypot(...second), from = this.carried(this.find(a), p);
    const way = minus(goal, from), far = Math.min(Math.max(Math.hypot(...way), Math.abs(one - two) * 1.001 + 1e-4), (one + two) * 0.9995), ahead = unit(way);
    // How the limb was bent, and how it has to be bent now. If it was almost straight, nobody can tell which way.
    const straight = unit(minus(r, p)), bend = along(first, straight, -dot(first, straight)), was = cross(across(Math.hypot(...bend) > one * 0.02 ? bend : out, straight), straight);
    const side = across(out, ahead), now = cross(side, ahead), much = (one * one + far * far - two * two) / (2 * one * far);
    const middle = along(along(from, ahead, one * much), side, one * Math.sqrt(Math.max(1 - much * much, 0))), last = along(from, ahead, far);
    this.set(a, from, between(unit(first), was, unit(minus(middle, from)), now));
    this.set(b, middle, between(unit(second), was, unit(minus(last, middle)), now));
    this.placed[c] = 0;
    return this;
  }

  /** Turns a bone in the middle of a limb half of the way around it that the one after it has turned, as the skin of a lower arm does. */
  twist(name: string, next: string): this {
    const bone = this.index(name), axis = unit(minus(this.was(next), this.joints[bone])), a = this.turned(name), b = this.turned(next);
    // What is left of the second turn when the first one is taken away, as a quaternion.
    const at = (row: number, column: number) => a[row] * b[column] + a[row + 3] * b[column + 3] + a[row + 6] * b[column + 6];
    const w = 1 + at(0, 0) + at(1, 1) + at(2, 2), s = dot([at(2, 1) - at(1, 2), at(0, 2) - at(2, 0), at(1, 0) - at(0, 1)], axis), half = Math.atan2(s, w);
    const [x, y, z] = axis, c = Math.cos(half), d = Math.sin(half), e = 1 - c;
    return this.hold(name, chain([c + x * x * e, x * y * e - z * d, x * z * e + y * d, y * x * e + z * d, c + y * y * e, y * z * e - x * d, z * x * e - y * d, z * y * e + x * d, c + z * z * e], a));
  }

  /** Has to be called when everything is where it should be. */
  done(): Float32Array {
    for (let i = 0; i < this.names.length; i++) this.find(i);
    return this.rows;
  }
}
