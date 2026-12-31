// Sculptures made of dots, and how they come over the wire. They were made in Blender, and packed by a script.
//
// A file holds several of them. All the numbers of one kind stand together, and each one is stored as the step from the one
// before, because neighbours are alike and that makes a file small. Here they turn into rows again, 16 bytes for each dot, the
// way the graphics card reads them. There are two files for every bundle: with the first one you see everything, and the
// second one has as many dots again.

import type { Joints } from './bones';

export interface Piece {
  /** How many dots it has, and how many of them are on one square unit where they are closest together. */
  dots: number;
  dense: number;
  /** The corner of the box around it, how long that is, and in how many bits a place in it is stored. */
  at: readonly number[];
  size: number;
  bits: number;
  /** What is known about its dots, with a letter for each: see COLUMNS. */
  has: string;
  /** The hull that hides whatever is behind it: its corners, its triangles, and how far behind the surface it is. */
  points: number;
  triangles: number;
  back: number;
  /** True if the camera comes so close to some of it that all of its dots are needed, wherever it is. */
  whole?: boolean;
  /** The point it turns around. */
  pivot?: readonly number[];
  /** How far its dots can go when it opens its mouth. */
  reach?: number;
  /** For an arm: where its hand holds something, the way from the little finger to the thumb, and the way out of the palm. */
  grip?: readonly number[];
  /** For somebody who moves: the bones that the dots follow. */
  joints?: Joints;
  /**
   * If the camera comes closer to some of it than to the rest: how many dots there are in each group. The first group is where they
   * are closest together, and with every second group, there are half as many of them on the same area.
   */
  groups?: readonly number[];
  /** If something else hangs on it many times, such as the flowers on a tree: how many there are, the box they are in, and how large the largest one is. */
  spots?: { many: number; at: readonly number[]; size: number; largest: number };
}

/** The places of something that is there many times. */
export interface Flock {
  /** How many of them there are, and SPOT numbers for each: where it is and how large, how it's turned, and what the light is like there (see `a_where` in shaders.ts). */
  many: number;
  rows: Float32Array;
  /** The corner of the box that all of them are in, how long that is, and how large the largest one can get. */
  at: readonly number[];
  size: number;
  largest: number;
  /** Whether they have gone somewhere else by the next frame. */
  moving?: boolean;
}

export interface Reel {
  files: readonly string[];
  pieces: Readonly<Record<string, Piece>>;
}

/** Bytes for each dot, and for each corner of a hull. */
export const ROW = 16, CORNER = 8;
/** Numbers for each one in a flock. */
export const SPOT = 12;

/** What the numbers that fit into so many bits stand for: something from 0 to 1, in the 255 steps that the graphics card knows. */
const parts = (bits: number) => Uint8Array.from({ length: 2 ** bits }, (_, n) => (n * 255) / (2 ** bits - 1));
/** Or something from -1 to 1, in 127 steps to either side. */
const WAYS = Int8Array.from({ length: 128 }, (_, n) => (n - 64) * 2);
/** The same for places in a flock, which are stored as they are. */
const SHARES = Float32Array.from({ length: 32 }, (_, n) => n / 31), TURNS = Float32Array.from({ length: 128 }, (_, n) => (n - 64) / 63);
/** In how many bits each axis of those places comes. */
const SPOT_BITS = 12;

type Column = readonly [at: number, means: Uint8Array];
/** Where in its row each number goes, and what it stands for. */
const COLUMNS: Record<string, Column> = {
  t: [10, parts(5)], // how light the material is
  c: [11, parts(3)], // how much accent colour it has
  f: [12, parts(5)], // the light from the front
  r: [13, parts(4)], // the light from behind
  a: [14, parts(5)], // how open the place is
  q: [15, parts(4)], // how rare dots are around here: every step halves them
  d: [6, parts(3)], // which way its helpers sit (see the shader)
  l: [7, parts(4)], // how loose it is
};
/** Which way it looks is always known, and takes two numbers. */
const LOOK: readonly Column[] = [[8, parts(5)], [9, parts(5)]];

/** For somebody with bones: which three of them a dot follows, and how much it follows the second and the third, in 5 bits each. */
const FOLLOWS = 5;

/** Where every level of detail ends. Each one has as many dots as all the ones before it. */
export function levels(dots: number): number[] {
  const ends = [dots];
  while (ends[0] > 200) ends.unshift(Math.round(ends[0] / 2));
  return [0, ...ends];
}

/** How many of them come with the first file: half of them, unless there are only a few. */
export function early(dots: number): number {
  const ends = levels(dots);
  return ends[Math.max(1, ends.length - 2)];
}

/** The same 32 bits from right to left. */
function mirrored(n: number): number {
  n = ((n >>> 1) & 0x55555555) | ((n & 0x55555555) << 1);
  n = ((n >>> 2) & 0x33333333) | ((n & 0x33333333) << 2);
  n = ((n >>> 4) & 0x0f0f0f0f) | ((n & 0x0f0f0f0f) << 4);
  n = ((n >>> 8) & 0x00ff00ff) | ((n & 0x00ff00ff) << 8);
  return ((n >>> 16) | (n << 16)) >>> 0;
}

/**
 * Neighbours follow each other in a file, but a drawing can stop after any dot, so the first few have to be all over the place.
 * Counting with the bits from right to left does that. Says which place in line each of them gets.
 */
function shuffled(count: number): Uint32Array {
  const place = new Uint32Array(count), shift = 32 - Math.max(1, Math.ceil(Math.log2(count)));
  for (let i = 0, next = 0; next < count; i++) {
    const j = mirrored(i) >>> shift;
    if (j < count) place[j] = next++;
  }
  return place;
}

export interface Unpacked {
  name: string;
  piece: Piece;
  /** The dots in this file, and which one of all of them is the first. */
  first: number;
  rows: Uint8Array;
  /** The way each dot goes when the mouth opens. */
  open?: Int8Array;
  /** The bones it follows (see `inside` in shaders.ts). */
  bones?: Uint32Array;
  hull?: { corners: Uint16Array; open?: Int8Array; bones?: Uint32Array; triangles: Uint16Array };
  /** Where something else hangs on it. */
  spots?: Flock;
}

/**
 * Unpacks one sculpture after the other. There is a lot to unpack, so in between it often comes back with nothing, in case the
 * page has something else to do. `half` is 0 or 1.
 */
export function* unpack(bytes: Uint8Array, reel: Reel, half: number): Generator<Unpacked | undefined> {
  let at = 0;
  const take = (n: number) => bytes.subarray(at, (at += n));

  /** One number for everybody in line. Only the step from the one before is stored, and it can go all the way around. */
  function numbers(line: Uint32Array, means: Uint8Array | Int8Array | Float32Array, to: Uint8Array | Int8Array | Float32Array, first: number, stride: number): void {
    const steps = take(line.length), most = means.length - 1;
    for (let i = 0, value = 0; i < line.length; i++) {
      value = (value + steps[i]) & most;
      to[first + line[i] * stride] = means[value];
    }
  }
  /** One axis of their places. These steps take two bytes: how far, and whether that is back. */
  function places(line: Uint32Array, scale: number, to: Uint16Array | Float32Array, first: number, stride: number): void {
    const small = take(line.length), large = take(line.length);
    for (let i = 0, value = 0; i < line.length; i++) {
      const step = small[i] | (large[i] << 8);
      value += (step >>> 1) ^ -(step & 1);
      to[first + line[i] * stride] = value * scale;
    }
  }

  /** All the numbers about bones, which share 32 bits. */
  function follows(line: Uint32Array, to: Uint32Array, first: number): void {
    for (let k = 0; k < FOLLOWS; k++) {
      const steps = take(line.length);
      for (let i = 0, value = 0; i < line.length; i++) {
        value = (value + steps[i]) & 31;
        to[first + line[i]] |= value << (k * 5);
      }
    }
  }

  for (const [name, piece] of Object.entries(reel.pieces)) {
    const { dots, has, reach, points, joints } = piece, scale = 65535 / (2 ** piece.bits - 1), columns = [...LOOK, ...[...has].map(letter => COLUMNS[letter])];
    // The levels that are in this file: where each of them begins, and where it ends.
    const groups = piece.groups ?? [dots], first = half ? groups.reduce((sum, n) => sum + early(n), 0) : 0, mine: [number, number][] = [];
    let count = 0;
    for (const n of groups) {
      const ends = levels(n).filter(end => (half ? end >= early(n) : end <= early(n)));
      for (let k = 0; k + 1 < ends.length; k++) mine.push([count + ends[k] - ends[0], count + ends[k + 1] - ends[0]]);
      count += ends[ends.length - 1] - ends[0];
    }
    const rows = new Uint8Array(count * ROW), words = new Uint16Array(rows.buffer), open = reach ? new Int8Array(count * 4) : undefined, bones = joints && new Uint32Array(count);

    // Where nothing is known about it, a place is open to the light.
    if (!has.includes('a')) for (let i = COLUMNS.a[0]; i < rows.length; i += ROW) rows[i] = 255;
    for (const [from, to] of mine) {
      if (to === from) continue;
      const line = shuffled(to - from);
      for (let axis = 0; axis < 3; axis++) {
        yield;
        places(line, scale, words, from * (ROW / 2) + axis, ROW / 2);
      }
      for (const [column, means] of columns) {
        yield;
        numbers(line, means, rows, from * ROW + column, ROW);
      }
      if (open) for (let axis = 0; axis < 3; axis++) numbers(line, WAYS, open, from * 4 + axis, 4);
      if (bones) follows(line, bones, from);
    }

    if (half) {
      yield { name, piece, first, rows, open, bones };
      continue;
    }
    const corners = new Uint16Array(points * (CORNER / 2)), triangles = new Uint16Array(piece.triangles * 3), wide = open && new Int8Array(points * 4), held = joints && new Uint32Array(points), line = new Uint32Array(points).map((_, i) => i);
    for (let axis = 0; axis < 3; axis++) places(line, scale, corners, axis, CORNER / 2);
    // A corner is either new, or it is as many back as it says.
    const small = take(triangles.length), large = take(triangles.length);
    for (let i = 0, next = 0; i < triangles.length; i++) {
      const back = small[i] | (large[i] << 8);
      triangles[i] = back ? next - back : next++;
    }
    if (has.includes('l')) take(points).forEach((value, i) => { corners[i * (CORNER / 2) + 3] = (value * 17) << 8; });
    if (wide) for (let axis = 0; axis < 3; axis++) numbers(line, WAYS, wide, axis, 4);
    if (held) follows(line, held, 0);
    let spots: Flock | undefined;
    if (piece.spots) {
      const { many, at: from, size, largest } = piece.spots, each = new Float32Array(many * SPOT), queue = new Uint32Array(many).map((_, i) => i);
      for (let axis = 0; axis < 3; axis++) places(queue, size / (2 ** SPOT_BITS - 1), each, axis, SPOT);
      for (let k = 3; k < SPOT; k++) numbers(queue, k > 3 && k < 8 ? TURNS : SHARES, each, k, SPOT);
      for (let i = 0; i < each.length; i += SPOT) {
        for (let axis = 0; axis < 3; axis++) each[i + axis] += from[axis];
        each[i + 3] *= largest;
      }
      spots = { many, rows: each, at: from, size, largest };
    }
    yield { name, piece, first, rows, open, bones, hull: { corners, open: wide, bones: held, triangles }, spots };
  }
}
