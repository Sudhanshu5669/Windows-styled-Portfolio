// A drawing is a fixed number of dots. Each figure decides where its dots rest,
// which way the surface faces there, and a few small numbers its shader needs.
//
// Everything is packed into 16 bytes per dot, so a full-size drawing is a
// 256 KB buffer that is built once and never touched again by the CPU.

import { clamp } from './maths';

export type Vec3 = readonly [number, number, number];

/** Positions are stored as int16 over [-RANGE, RANGE]. */
export const RANGE = 3;
export const STRIDE = 16;

export interface DotOptions {
  /** Unit surface normal, for shading. Omit for flat marks such as lines. */
  n?: Vec3;
  /** The mark is never fainter than this, 0..1. 1 draws a solid line in both themes. */
  tone?: number;
  /** How much of what is behind this dot it hides, in world units (0 = nothing). */
  hide?: number;
  /** Small integer the figure's shader can use (plank number, limb side...). */
  order?: number;
  /** Two spare parameters in [-1, 1]. */
  a?: number;
  b?: number;
  /**
   * What to store instead of the position, for dots whose place the shader works out from
   * something else. The position then only says where in the picture they will turn up.
   */
  store?: Vec3;
}

/** Dots in a full-size drawing. Small screens get fewer. */
export const FULL_SIZE = 16000;

/** Widest `hide` a dot can have, in world units. */
export const MAX_HIDE = 0.16;

// The number formats a dot is packed into.
const int16 = (x: number) => Math.round(clamp(x, -1, 1) * 32767);
const int8 = (x: number) => Math.round(clamp(x, -1, 1) * 127);
const uint8 = (x: number) => Math.round(clamp(x, 0, 1) * 255);

const FLAT: Vec3 = [0, 0, 0];

/** One number for a place in the picture, to sort by: from left to right in strips, and upwards in each. */
const place = (x: number, y: number) => Math.floor((x + 1.4) * 9) * 10 + y / RANGE;
/** Another one, for the sides of a wide drawing: how far it is from the middle. */
export const outwards = (x: number) => Math.abs(x);

/** How many of these numbers are below another one. They have to be in order. */
export function countBelow(numbers: ArrayLike<number>, limit: number): number {
  let from = 0, to = numbers.length;
  while (from < to) {
    const middle = (from + to) >> 1;
    if (numbers[middle] < limit) from = middle + 1;
    else to = middle;
  }
  return from;
}

/** Seeded random numbers: every visitor gets the same drawing, and tests repeat. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Stipple {
  readonly count: number;
  readonly rand: () => number;
  /** How far to the side the part is that you are drawing now (see `aside` in figure.ts). */
  aside = 0;
  private readonly view: DataView;
  /** Where each dot turns up in the picture, as one number to sort by. */
  private readonly keys: Float32Array;
  private used = 0;

  /** `scale` is how many dots there are for each one in a full-size drawing. Part of a drawing has to be told. */
  constructor(count: number, seed: number, readonly scale = count / FULL_SIZE, private readonly key = place) {
    this.count = count;
    this.rand = seeded(seed);
    this.view = new DataView(new ArrayBuffer(count * STRIDE));
    this.keys = new Float32Array(count);
  }

  get left(): number {
    return this.count - this.used;
  }

  /** Share of the whole drawing, rounded to whole dots and never over budget. */
  share(fraction: number): number {
    return Math.min(this.left, Math.round(this.count * fraction));
  }

  between(lo: number, hi: number): number {
    return lo + (hi - lo) * this.rand();
  }

  dot(part: number, p: Vec3, o: DotOptions = {}): void {
    if (this.used >= this.count) return;
    this.keys[this.used] = this.key(p[0] + this.aside, p[1]);
    const at = this.used++ * STRIDE;
    const v = this.view;
    const n = o.n ?? FLAT, [x, y, z] = o.store ?? p;
    v.setInt16(at, int16(x / RANGE), true);
    v.setInt16(at + 2, int16(y / RANGE), true);
    v.setInt16(at + 4, int16(z / RANGE), true);
    v.setInt16(at + 6, int16(o.a ?? 0), true);
    v.setInt8(at + 8, int8(n[0]));
    v.setInt8(at + 9, int8(n[1]));
    v.setInt8(at + 10, int8(n[2]));
    v.setInt8(at + 11, int8(o.b ?? 0));
    v.setUint8(at + 12, part);
    v.setUint8(at + 13, uint8(o.tone ?? 0));
    v.setUint8(at + 14, uint8((o.hide ?? 0) / MAX_HIDE));
    v.setUint8(at + 15, o.order ?? 0);
  }

  /**
   * Puts down all dots of another drawing once more, for something that there are many of. They are sorted as if they were at `x`, and
   * get this `order`, and this `a` unless they should keep their own.
   */
  repeat(from: Stipple, x: number, order: number, a?: number): void {
    const dots = Math.min(from.used, this.left), start = this.used, v = this.view;
    new Uint8Array(v.buffer).set(new Uint8Array(from.view.buffer, 0, dots * STRIDE), start * STRIDE);
    for (let at = start * STRIDE; at < (start + dots) * STRIDE; at += STRIDE) {
      if (a !== undefined) v.setInt16(at + 6, int16(a), true);
      v.setUint8(at + 15, order);
    }
    this.keys.fill(this.key(x + this.aside, 0), start, start + dots);
    this.used += dots;
  }

  /**
   * Point `i` of an evenly scattered set over the unit square (the R2 sequence).
   * Random points clump; an engraver's do not.
   */
  even(i: number): [number, number] {
    const a = 0.5 + i * 0.7548776662466927, b = 0.5 + i * 0.5698402909980532;
    return [a - Math.floor(a), b - Math.floor(b)];
  }

  /**
   * A dotted line along `curve(0..1)`, evenly spaced whatever the curve does.
   * `gap` is the spacing in a full-size drawing; smaller drawings space it out.
   * `o` can depend on how far along the line the dot is; return null to skip.
   * To space it like another line, pass that one as `like`.
   */
  line(
    part: number,
    gap: number,
    curve: (t: number) => Vec3,
    o: DotOptions | ((t: number) => DotOptions | null) = {},
    like = curve,
  ): void {
    const steps = 64;
    const walked = [0];
    let before = like(0);
    for (let i = 1; i <= steps; i++) {
      const p = like(i / steps);
      walked.push(walked[i - 1] + Math.hypot(p[0] - before[0], p[1] - before[1], p[2] - before[2]));
      before = p;
    }
    const length = walked[steps];
    const count = Math.max(2, Math.round((length / gap) * this.scale));
    let step = 1;
    for (let i = 0; i < count; i++) {
      const goal = ((i + 0.5) / count) * length;
      while (step < steps && walked[step] < goal) step++;
      const span = walked[step] - walked[step - 1] || 1;
      const t = (step - 1 + (goal - walked[step - 1]) / span) / steps;
      const options = typeof o === 'function' ? o(t) : o;
      if (options) this.dot(part, curve(t), { tone: 1, ...options });
    }
  }

  /**
   * For drawings that have their first `shared` dots in common. The others are sorted as if they were
   * spread evenly over a box around (x, y), whatever they draw. So the common ones end up in the same
   * place in line every time, and don't move when one of these drawings turns into another.
   */
  keep(shared: number, halfWidth: number, halfHeight: number, x = 0, y = 0): void {
    const own = this.keys.subarray(shared, this.used);
    const spread = own.map((_, i) => {
      const [a, b] = this.even(i);
      return place(x + (a * 2 - 1) * halfWidth, y + (b * 2 - 1) * halfHeight);
    }).sort();
    const order = Uint32Array.from(own, (_, i) => i).sort((a, b) => own[a] - own[b]);
    order.forEach((dot, i) => { own[dot] = spread[i]; });
  }

  /**
   * The finished buffer, ordered so that dot i sits in roughly the same part of
   * the picture in every figure. When one drawing turns into another the dots
   * then flow across instead of exploding through each other.
   */
  finish(): ArrayBuffer {
    const { count, view, keys } = this;
    if (this.used !== count) {
      throw new Error(`Figure used ${this.used} of ${count} dots`);
    }
    // A large drawing may have put them down in order already.
    let last = 1;
    while (last < count && keys[last - 1] <= keys[last]) last++;
    if (last >= count) return view.buffer as ArrayBuffer;
    const order = new Uint32Array(count);
    for (let i = 0; i < count; i++) order[i] = i;
    order.sort((a, b) => keys[a] - keys[b]);

    const from = new Uint32Array(view.buffer);
    const to = new Uint32Array(from.length);
    const words = STRIDE / 4;
    for (let i = 0; i < count; i++) {
      const src = order[i] * words;
      for (let w = 0; w < words; w++) to[i * words + w] = from[src + w];
    }
    keys.sort();
    return to.buffer;
  }

  /** Which of the finished dots hide something. */
  static hiding(marks: ArrayBuffer): Uint32Array {
    const bytes = new Uint8Array(marks), found = new Uint32Array(bytes.length / STRIDE);
    let hiding = 0;
    for (let i = 0; i < found.length; i++) if (bytes[i * STRIDE + 14]) found[hiding++] = i;
    return found.slice(0, hiding);
  }

  /** How many of the finished dots come before this place. */
  before(key: number): number {
    return countBelow(this.keys, key);
  }
}
