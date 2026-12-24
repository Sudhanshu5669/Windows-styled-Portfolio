// What stands in the margins is made of pieces. Each is drawn around its own middle, and on every frame it says where it
// is, how it is turned and how large it is. The graphics card then takes its dots there. It works like the skeletons in
// rig.ts, only stiff.

import type { DotOptions, Stipple, Vec3 } from '../../stipple';
import { ADVANCE, glyph } from '../monitor/font';
import { LIT, PLAIN, RIM, SHADED } from './parts';

/** Rows of four numbers for one frame. The engine keeps those of the frame before right behind them. */
export const ROWS = 256;
export const numbers = new Float32Array(ROWS * 4 * 2);

let taken = 0;
/** Sets rows apart, and says which one is the first. */
export function reserve(rows: number): number {
  const first = taken;
  taken += rows;
  if (taken > ROWS) throw new Error(`The margins need ${taken} rows of numbers, and there are only ${ROWS}`);
  return first;
}

const scratch = new Float32Array(12);

/** Where something is, how it is turned and how large it is. */
export class Frame {
  constructor(readonly m = new Float32Array(12)) {}

  /** `yaw` turns it to the right, `pitch` makes it look down, and `roll` tips it over to the left. */
  put(x: number, y: number, z: number, size = 1, yaw = 0, pitch = 0, roll = 0, tall = 1): this {
    const { m } = this, high = size * tall;
    const ca = Math.cos(yaw), sa = Math.sin(yaw), cb = Math.cos(pitch), sb = Math.sin(pitch);
    const cc = Math.cos(roll), sc = Math.sin(roll);
    m[0] = (ca * cc + sa * sb * sc) * size; m[1] = (sa * sb * cc - ca * sc) * high; m[2] = sa * cb * size; m[3] = x;
    m[4] = cb * sc * size; m[5] = cb * cc * high; m[6] = -sb * size; m[7] = y;
    m[8] = (ca * sb * sc - sa * cc) * size; m[9] = (sa * sc + ca * sb * cc) * high; m[10] = ca * cb * size; m[11] = z;
    return this;
  }

  /** Until now it was measured in another frame. From here on it's measured like that one. */
  inside({ m: a }: Frame): this {
    const { m: b } = this;
    for (let row = 0; row < 12; row += 4) {
      for (let i = 0; i < 4; i++) scratch[row + i] = a[row] * b[i] + a[row + 1] * b[4 + i] + a[row + 2] * b[8 + i];
      scratch[row + 3] += a[row + 3];
    }
    b.set(scratch);
    return this;
  }

  /** Where one of its places is, seen from outside. */
  find(x: number, y: number, z: number): Vec3 {
    const { m } = this;
    return [
      m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11],
    ];
  }
}

/** A frame that the graphics card knows about. */
export class Piece extends Frame {
  readonly row: number;

  constructor() {
    const row = reserve(4);
    super(numbers.subarray(row * 4, row * 4 + 12));
    this.row = row;
  }

  /** How much of it there is, and up to three numbers that some kinds of dots need. */
  look(show: number, b = 0, c = 0, d = 0): void {
    const at = this.row * 4 + 12;
    numbers[at] = show;
    numbers[at + 1] = b;
    numbers[at + 2] = c;
    numbers[at + 3] = d;
  }
}

/** From one dot of a line to the next. */
export const GAP = 0.0042;

type Curve = (t: number) => Vec3;
type Look = DotOptions | ((t: number) => DotOptions | null);
type Inside = (x: number, y: number) => boolean;
/** A place on an outline, and which way that faces. */
type Edge = readonly [x: number, y: number, nx: number, ny: number];

/** The outline of a box with round corners, from t = 0 to 1 and to the right from its top left corner. */
export function rounded(wide: number, high: number, round: number): (t: number) => Edge {
  const w = wide / 2 - round, h = high / 2 - round, bend = (Math.PI / 2) * round;
  return t => {
    let along = (t - Math.floor(t)) * 4 * (w + h + bend);
    // Every side with the corner after it is the last one turned by 90 degrees.
    for (let i = 0; ; i++) {
      const [half, reach] = i % 2 ? [h, w] : [w, h];
      const angle = along < 2 * half || !round ? 0 : (along - 2 * half) / round;
      if (along <= 2 * half + bend || i === 3) {
        const nx = Math.sin(angle), ny = Math.cos(angle);
        const x = Math.min(along, 2 * half) - half + round * nx, y = reach + round * ny;
        return i === 0 ? [x, y, nx, ny] : i === 1 ? [y, -x, ny, -nx] : i === 2 ? [-x, -y, -nx, -ny] : [-y, x, -ny, nx];
      }
      along -= 2 * half + bend;
    }
  };
}

/**
 * Draws one thing. Its dots line up about where it is going to stand, so they don't have to cross on their way there.
 * `zoom` is for a drawing in which it's larger than in the margins.
 */
export class Pen {
  constructor(readonly s: Stipple, private readonly x: number, private readonly y: number, private readonly zoom = 1) {}

  /** The same pen, for a piece that stands somewhere else. */
  at(x: number, y: number): Pen {
    return new Pen(this.s, this.x + x * this.zoom, this.y + y * this.zoom, this.zoom);
  }

  private place([x, y]: Vec3): Vec3 {
    return [this.x + x * this.zoom, this.y + y * this.zoom, 0];
  }

  dot(part: number, p: Vec3, o: DotOptions = {}, where: Vec3 = p): void {
    this.s.dot(part, this.place(where), { tone: 1, ...o, hide: (o.hide ?? 0) * this.zoom, store: p });
  }

  line(part: number, curve: Curve, o: Look = {}, gap = GAP): void {
    this.s.line(part, gap, t => this.place(curve(t)), t => {
      const look = typeof o === 'function' ? o(t) : o;
      return look && { ...look, store: curve(t) };
    }, curve);
  }

  /** Straight from corner to corner. */
  path(part: number, corners: readonly Vec3[], o?: Look, gap?: number): void {
    for (let i = 1; i < corners.length; i++) {
      const a = corners[i - 1], b = corners[i];
      this.line(part, t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], o, gap);
    }
  }

  /** Text on one line, starting at `x` and centred on `y`. `size` is how large a dot of the font is. */
  text(part: number, words: string, x: number, y: number, z: number, size: number, o: Look = {}): void {
    [...words].forEach((character, i) => {
      const look = typeof o === 'function' ? o((i + 1) / words.length) : o;
      for (const [dx, dy] of glyph(character)) {
        if (look) this.dot(part, [x + (i * ADVANCE + 2 + dx) * size, y + dy * size, z], look);
      }
    });
  }

  /** Fills a box with dots, `gap` apart, wherever `inside` says so. */
  fill(part: number, wide: number, high: number, z: number, gap: number, o: DotOptions, inside: Inside): void {
    const all = Math.round((wide * high * this.s.scale) / (gap * gap));
    for (let i = 0; i < all; i++) {
      const [a, b] = this.s.even(i), x = (a - 0.5) * wide, y = (b - 0.5) * high;
      if (inside(x, y)) this.dot(part, [x, y, z], o);
    }
  }

  /** Whether there are dots enough for the smallest details. */
  get fine(): boolean {
    return this.s.scale > 0.9;
  }

  /**
   * Hides whatever is behind a box. The dots themselves are too small to be seen. They have to lie a little below its
   * front, or they would hide some of that too when it is turned. A deep box needs a second layer of them around its back.
   */
  cover(row: number, wide: number, high: number, round: number, z: number, around = false): void {
    const reach = 0.031, across = Math.ceil(wide / 0.036), up = Math.ceil(high / 0.036);
    const w = wide / 2 - round, h = high / 2 - round, bend = Math.max(round - reach, 0);
    for (let i = 0; i < across; i++) {
      for (let j = 0; j < up; j++) {
        if (around && i % (across - 1) && j % (up - 1)) continue;
        let x = (i / (across - 1) - 0.5) * (wide - 2 * reach), y = (j / (up - 1) - 0.5) * (high - 2 * reach);
        // None of them may stick out at a round corner.
        const dx = Math.max(Math.abs(x) - w, 0), dy = Math.max(Math.abs(y) - h, 0), far = Math.hypot(dx, dy);
        if (dx && dy && far > bend) {
          x = Math.sign(x) * (w + (dx * bend) / far);
          y = Math.sign(y) * (h + (dy * bend) / far);
        }
        this.dot(PLAIN, [x, y, z], { order: row, tone: 0.02, hide: 2 * reach, b: 1 });
      }
    }
  }

  /** A box with round corners and some depth: the outline of both ends, and what is between them. `apart` spreads out the dots there. */
  box(row: number, wide: number, high: number, deep: number, round: number, part = PLAIN, gap = GAP, apart = 1): void {
    const edge = rounded(wide, high, round), long = 2 * (wide + high) - (8 - 2 * Math.PI) * round, lit = part === LIT ? 1 : 0;
    for (const end of [1, -1]) {
      this.line(part, t => {
        const [x, y] = edge(t);
        return [x, y, (end * deep) / 2];
      }, t => {
        const [, , nx, ny] = edge(t);
        return { order: row, n: [nx, ny, 0], b: end };
      }, end > 0 ? gap : gap * 1.8);
    }
    // Where a round corner bends away from you, a line joins the two outlines. There is one on either side.
    for (const side of [1, -1]) {
      const [x, y] = [wide / 2 - round, high / 2 - round], many = Math.round(((deep * 1.4) / gap) * this.s.scale);
      for (let i = 0; i < many; i++) {
        this.dot(RIM, [x, y, ((i + 0.5) / many - 0.5) * deep], { order: row, a: side * round, b: lit }, [side * x, y, 0]);
      }
    }
    // The sides are in the shade.
    const rows = Math.max(1, Math.round(deep / (0.022 * apart)));
    for (let i = 0; i < rows; i++) {
      const z = ((i + 0.5) / rows - 0.5) * deep;
      this.line(SHADED, t => {
        const [x, y] = edge(t + (i % 2) * (0.007 / long));
        return [x, y, z];
      }, t => {
        const [, , nx, ny] = edge(t);
        return { order: row, n: [nx, ny, 0], a: lit, tone: 0.5 };
      }, 0.0165 * apart);
    }
  }
}
