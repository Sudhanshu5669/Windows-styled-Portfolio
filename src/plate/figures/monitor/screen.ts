// What is on the screen of the monitor: things that move in one piece, and a pen to draw them.
//
// The screen is 180 dots wide and 135 high, with (0, 0) in the middle and y going up. On every
// frame an act (see acts/) says where its things are, a few hundred numbers, and the graphics
// card brings the dots along. It works like the skeletons in rig.ts, only flat.

import { FULL_SIZE, type Stipple, type Vec3 } from '../../stipple';
import { ADVANCE, glyph } from './font';
import { THING } from './parts';

export const WIDE = 180;
export const HIGH = 135;
/** Where text starts and ends. The corners are round. */
export const LEFT = -80;
export const RIGHT = 80;
/** How large a dot of the screen is in the drawing. */
export const DOT = 1.6 / WIDE;

/**
 * How many things there can be at a time. With the frame before, which the engine keeps in the
 * second half, they just fill the smallest block of numbers that every graphics card can take.
 */
export const MAX_THINGS = 256;
/** Numbers for each: where it is, which way its x and y point, how much of it there is and how much of that is lit. */
const EACH = 8;
export const things = new Float32Array(MAX_THINGS * EACH * 2);

type Place = readonly [x: number, y: number];
type Path = (t: number) => Place;

/** Something on the screen that moves in one piece: a box, a word, a line between two others. */
export class Thing {
  private readonly at: number;

  constructor(
    readonly id: number,
    /** Draws it around (0, 0). A line that gets stretched between two places goes from x = 0 to 1 instead. */
    readonly draw: (pen: Pen) => void,
    /** What is on a higher level hides what is below it. */
    readonly level: number,
  ) {
    this.at = id * EACH;
  }

  /** Puts it somewhere. `show` is how much of it there is, and `lit` how much of that has the accent colour. */
  put(x: number, y: number, show = 1, lit = 0, wide = 1, high = wide): void {
    this.set(x, y, wide, 0, 0, high, show, lit);
  }

  /** Stretches it from one place to another, leaving out a little at both ends. */
  join(x1: number, y1: number, x2: number, y2: number, show = 1, lit = 0, gap1 = 0, gap2 = gap1): void {
    const dx = x2 - x1, dy = y2 - y1, long = Math.sqrt(dx * dx + dy * dy) || 1;
    const k = Math.max(0, long - gap1 - gap2) / long, start = gap1 / long;
    this.set(x1 + dx * start, y1 + dy * start, dx * k * DOT, dy * k * DOT, -dy / long, dx / long, show, lit);
  }

  private set(x: number, y: number, ax: number, ay: number, bx: number, by: number, show: number, lit: number): void {
    const { at } = this;
    things[at] = x * DOT;
    things[at + 1] = y * DOT;
    things[at + 2] = ax;
    things[at + 3] = ay;
    things[at + 4] = bx;
    things[at + 5] = by;
    things[at + 6] = show;
    things[at + 7] = lit;
  }
}

export interface Look {
  /** How strong it is, from 0 to 1. */
  tone?: number;
  /** Dots of the screen from one of its dots to the next. */
  gap?: number;
  /** As `show` goes up it appears from start to end, instead of all at once. */
  grows?: boolean;
  /** As `lit` goes up the colour runs along it, instead of changing everywhere at once. */
  runs?: boolean;
}

/** Draws one thing, in dots of the screen. */
export class Pen {
  constructor(private readonly s: Stipple, private readonly id: number, private readonly level: number) {}

  /** Where in the picture a place on the thing is right now. */
  private find(x: number, y: number): Vec3 {
    const at = this.id * EACH, t = things;
    return [t[at] + x * t[at + 2] + y * t[at + 4], t[at + 1] + x * t[at + 3] + y * t[at + 5], 0];
  }

  private options(x: number, y: number, along: number, look: Look) {
    // Nothing starts at exactly 0, which means that it doesn't grow or run at all.
    const from = Math.max(0.01, along);
    return {
      store: [x, y, this.level * 0.1] as Vec3,
      order: this.id,
      tone: look.tone ?? 1,
      a: look.runs ? from : 0,
      b: look.grows ? from : 0,
    };
  }

  private dot(x: number, y: number, along: number, look: Look): void {
    this.s.dot(THING, this.find(x * DOT, y * DOT), this.options(x * DOT, y * DOT, along, look));
  }

  /** Hides whatever is behind a circle around (x, y). */
  cover(radius: number, x = 0, y = 0): void {
    this.s.dot(THING, this.find(x * DOT, y * DOT), {
      ...this.options(x * DOT, y * DOT, 0, { tone: 0.02 }), hide: 2 * radius * DOT,
    });
  }

  /** The same for a box around it. */
  coverBox(wide: number, high: number, x = 0, y = 0): void {
    const each = 5, across = Math.ceil(wide / each), up = Math.ceil(high / each);
    for (let i = 0; i < across; i++) {
      for (let j = 0; j < up; j++) {
        this.cover(3.6, x + ((i + 0.5) / across - 0.5) * (wide - 2), y + ((j + 0.5) / up - 0.5) * (high - 2));
      }
    }
  }

  /** How many dots a line gets. In a drawing with fewer dots they are further apart. */
  private many(long: number, look: Look): number {
    return Math.max(1, Math.round((long / (look.gap ?? 1)) * (this.s.count / FULL_SIZE)));
  }

  /** Lines that follow each other. */
  paths(paths: readonly Path[], look: Look = {}): void {
    const longs = paths.map(path => {
      let long = 0;
      for (let i = 0; i < 16; i++) {
        const a = path(i / 16), b = path((i + 1) / 16);
        long += Math.hypot(b[0] - a[0], b[1] - a[1]);
      }
      return long;
    });
    const all = longs.reduce((sum, long) => sum + long, 0) || 1;
    let before = 0;
    paths.forEach((path, i) => {
      const dots = this.many(longs[i], look);
      for (let k = 0; k < dots; k++) {
        const t = (k + 0.5) / dots, [x, y] = path(t);
        this.dot(x, y, (before + longs[i] * t) / all, look);
      }
      before += longs[i];
    });
  }

  /** Straight from corner to corner. */
  line(places: readonly Place[], look?: Look): void {
    this.paths(places.slice(1).map(([x2, y2], i): Path => {
      const [x1, y1] = places[i];
      return t => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
    }), look);
  }

  /**
   * For a thing that is stretched between two places, `long` apart or as far as they are when the act starts.
   * `wide` is how many lines there are next to each other.
   */
  link(look: Look = {}, wide = 1, long = this.apart()): void {
    const dots = this.many(long, look);
    for (let i = 0; i < wide; i++) {
      const y = (i - (wide - 1) / 2) * DOT;
      for (let k = 0; k < dots; k++) {
        const t = (k + 0.5) / dots;
        this.s.dot(THING, this.find(t, y), this.options(t, y, t, look));
      }
    }
  }

  private apart(): number {
    const at = this.id * EACH;
    return Math.hypot(things[at + 2], things[at + 3]) / DOT;
  }

  /** The outline of a box with round corners, around (x, y). */
  box(wide: number, high: number, look?: Look, round = 2, x = 0, y = 0): void {
    const w = wide / 2, h = high / 2, r = Math.min(round, w, h);
    const corner = (cx: number, cy: number, from: number): Path => t => {
      const a = (from + t) * Math.PI / 2;
      return [x + cx + r * Math.sin(a), y + cy + r * Math.cos(a)];
    };
    const side = (x1: number, y1: number, x2: number, y2: number): Path => t => [x + x1 + (x2 - x1) * t, y + y1 + (y2 - y1) * t];
    const all = [
      side(-w + r, h, w - r, h), corner(w - r, h - r, 0), side(w, h - r, w, -h + r), corner(w - r, -h + r, 1),
      side(w - r, -h, -w + r, -h), corner(-w + r, -h + r, 2), side(-w, -h + r, -w, h - r), corner(-w + r, h - r, 3),
    ];
    this.paths(r ? all : all.filter((_, i) => i % 2 === 0), look);
  }

  ring(radius: number, look?: Look, x = 0, y = 0): void {
    this.paths([t => [x + radius * Math.sin(t * 2 * Math.PI), y + radius * Math.cos(t * 2 * Math.PI)]], look);
  }

  /** A solid circle. */
  disc(radius: number, look: Look = {}, x = 0, y = 0): void {
    const gap = look.gap ?? 1;
    this.dot(x, y, 0, look);
    for (let r = radius; r > gap * 0.6; r -= gap) this.ring(r, look, x, y);
  }

  /** A solid block, from corner to corner. */
  block(left: number, bottom: number, right: number, top: number, look: Look = {}): void {
    const gap = look.gap ?? 1, across = Math.max(1, Math.round((right - left) / gap));
    for (let i = 0; i <= across; i++) {
      const x = left + ((right - left) * i) / across;
      this.line([[x, bottom], [x, top]], look);
    }
  }

  /** Text, starting at `x` and centred on `y`. */
  text(words: string, x: number, y: number, look: Look = {}, size = 1): void {
    [...words].forEach((character, i) => {
      for (const [dx, dy] of glyph(character)) {
        for (let k = 0; k < size * size; k++) {
          this.dot(
            x + ((i * ADVANCE + 2 + dx) + 0.5) * size - 0.5 - (size - 1) / 2 + (k % size),
            y + dy * size - (size - 1) / 2 + Math.floor(k / size),
            (i + 1) / words.length, look,
          );
        }
      }
    });
  }

  /** Text with its middle at (x, y). */
  label(words: string, x: number, y: number, look?: Look, size = 1): void {
    this.text(words, x - ((words.length * ADVANCE - 1) * size - 1) / 2, y, look, size);
  }
}

export interface Act {
  /** What it says at the top of the screen. */
  readonly name: string;
  /** What the line under the drawing says about it. */
  readonly note: string;
  /** Seconds it takes. */
  readonly long: number;
  /** When it looks its best. Visitors who prefer reduced motion only see this. */
  readonly best: number;
  /** Puts everything where it is `t` seconds after the start. */
  pose(t: number): void;
}

/** Adds a thing to an act. */
export type Add = (draw: (pen: Pen) => void, level?: number) => Thing;
