// Sculptures made of dots, and how they come over the wire. They were made in Blender, and packed by a script.
//
// A file holds several of them. All the numbers of one kind stand together, and each one is stored as the step from the one
// before, because neighbours are alike and that makes a file small. Here they turn into rows again, 16 bytes for each dot, the
// way the graphics card reads them. There are two files for every bundle: with the first one you see everything, and the
// second one has as many dots again.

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
}

export interface Reel {
  files: readonly string[];
  pieces: Readonly<Record<string, Piece>>;
}

/** Bytes for each dot, and for each corner of a hull. */
export const ROW = 16, CORNER = 8;

/** What the numbers that fit into so many bits stand for: something from 0 to 1, in the 255 steps that the graphics card knows. */
const parts = (bits: number) => Uint8Array.from({ length: 2 ** bits }, (_, n) => (n * 255) / (2 ** bits - 1));
/** Or something from -1 to 1, in 127 steps to either side. */
const WAYS = Int8Array.from({ length: 128 }, (_, n) => (n - 64) * 2);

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

/** Where every level of detail ends. Each one has as many dots as all the ones before it. */
export function levels(dots: number): number[] {
  const ends = [dots];
  while (ends[0] > 200) ends.unshift(Math.round(ends[0] / 2));
  return [0, ...ends];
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
  hull?: { corners: Uint16Array; open?: Int8Array; triangles: Uint16Array };
}

/**
 * Unpacks one sculpture after the other. There is a lot to unpack, so in between it often comes back with nothing, in case the
 * page has something else to do. `half` is 0 or 1.
 */
export function* unpack(bytes: Uint8Array, reel: Reel, half: number): Generator<Unpacked | undefined> {
  let at = 0;
  const take = (n: number) => bytes.subarray(at, (at += n));

  /** One number for everybody in line. Only the step from the one before is stored, and it can go all the way around. */
  function numbers(line: Uint32Array, means: Uint8Array | Int8Array, to: Uint8Array | Int8Array, first: number, stride: number): void {
    const steps = take(line.length), most = means.length - 1;
    for (let i = 0, value = 0; i < line.length; i++) {
      value = (value + steps[i]) & most;
      to[first + line[i] * stride] = means[value];
    }
  }
  /** One axis of their places. These steps take two bytes: how far, and whether that is back. */
  function places(line: Uint32Array, scale: number, to: Uint16Array, first: number, stride: number): void {
    const small = take(line.length), large = take(line.length);
    for (let i = 0, value = 0; i < line.length; i++) {
      const step = small[i] | (large[i] << 8);
      value += (step >>> 1) ^ -(step & 1);
      to[first + line[i] * stride] = value * scale;
    }
  }

  for (const [name, piece] of Object.entries(reel.pieces)) {
    const { dots, has, reach, points } = piece, scale = 65535 / (2 ** piece.bits - 1), columns = [...LOOK, ...[...has].map(letter => COLUMNS[letter])];
    const ends = levels(dots), last = Math.max(1, ends.length - 2);
    const mine = half ? ends.slice(last) : ends.slice(0, last + 1), first = mine[0], count = mine[mine.length - 1] - first;
    const rows = new Uint8Array(count * ROW), words = new Uint16Array(rows.buffer), open = reach ? new Int8Array(count * 4) : undefined;

    // Where nothing is known about it, a place is open to the light.
    if (!has.includes('a')) for (let i = COLUMNS.a[0]; i < rows.length; i += ROW) rows[i] = 255;
    for (let k = 0; k + 1 < mine.length; k++) {
      const from = mine[k] - first, line = shuffled(mine[k + 1] - mine[k]);
      for (let axis = 0; axis < 3; axis++) {
        yield;
        places(line, scale, words, from * (ROW / 2) + axis, ROW / 2);
      }
      for (const [column, means] of columns) {
        yield;
        numbers(line, means, rows, from * ROW + column, ROW);
      }
      if (open) for (let axis = 0; axis < 3; axis++) numbers(line, WAYS, open, from * 4 + axis, 4);
    }

    if (half) {
      yield { name, piece, first, rows, open };
      continue;
    }
    const corners = new Uint16Array(points * (CORNER / 2)), triangles = new Uint16Array(piece.triangles * 3), wide = open && new Int8Array(points * 4), line = new Uint32Array(points).map((_, i) => i);
    for (let axis = 0; axis < 3; axis++) places(line, scale, corners, axis, CORNER / 2);
    // A corner is either new, or it is as many back as it says.
    const small = take(triangles.length), large = take(triangles.length);
    for (let i = 0, next = 0; i < triangles.length; i++) {
      const back = small[i] | (large[i] << 8);
      triangles[i] = back ? next - back : next++;
    }
    if (has.includes('l')) take(points).forEach((value, i) => { corners[i * (CORNER / 2) + 3] = (value * 17) << 8; });
    if (wide) for (let axis = 0; axis < 3; axis++) numbers(line, WAYS, wide, axis, 4);
    yield { name, piece, first, rows, open, hull: { corners, open: wide, triangles } };
  }
}
