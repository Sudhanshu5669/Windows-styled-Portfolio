// The wind, and what it does to loose things that are held at one end: cloth, hair, a feather.
//
// Everything else on a rig follows from the time alone. Loose things can't, because where they go
// next depends on how they were already moving. So they are simulated. Each is a row of points, or
// two for a strip of cloth: one along each edge. Their weight and the wind move them, and then they
// are pulled back to where they can be. They bend and fold, but they don't stretch.

import type { Curve, Rig, Strip } from './rig';
import type { Vec3 } from './stipple';

/** The side it blows to, in every drawing: -1 is the left and 1 the right. NEXT_PUBLIC_WIND_DIRECTION in .env says which. */
export const LEE = process.env.NEXT_PUBLIC_WIND_DIRECTION === 'right' ? 1 : -1;

/** Seconds at a time. Small steps are what keeps things from stretching. */
const STEP = 1 / 480;
/** How fast they fall, if a unit is 1.3 metres. That's about right for a drawing of one person. */
const GRAVITY = 7.5;
/** How easily they fold over sharply. At 0 they never would. */
const FOLD = 6e-6;

/** How far it is from one eddy to the next, and how much of the wind's speed they travel at. */
const EDDY = 0.36;
const CARRY = 0.3;
/** They start small, behind whatever a thing is tied to, and this far along it they have grown up. */
const GROWN = 0.16;

/** Goes up and down once from 0 to 1. It's nearly a sine, but it takes a fraction of the time. */
function swing(x: number): number {
  const part = x - Math.round(x);
  return 8 * part * (1 - 2 * Math.abs(part));
}

/** Never quite the same again, but smooth: a number from -1 to 1 that changes with `x`. */
export const restless = (x: number) => (swing(x) + 0.6 * swing(1.73 * x + 0.18) + 0.35 * swing(2.91 * x + 0.37)) / 1.95;

/** Wind the way it is outside: it comes in gusts, rises and falls, and is full of eddies. */
export class Wind {
  private time = 0;
  private readonly strength: number;
  /** How it blows right now: to the right, up and to the front, in units per second. */
  x = 0;
  y = 0;
  z = 0;
  /** How far the eddies in it have come. */
  travelled = 0;

  /** `way` is how it blows on average. */
  constructor(readonly way: Vec3) {
    this.strength = Math.hypot(...way);
  }

  /** Blows for `dt` seconds. What holds the things is already where it will be by then. */
  blow(things: readonly Loose[], dt: number): void {
    const { way: [x, y, z], strength } = this;
    const steps = Math.ceil(dt / STEP), h = dt / steps;
    for (const thing of things) thing.hold();
    for (let i = 1; i <= steps; i++) {
      this.time += h;
      const gust = 1 + 0.4 * restless(this.time / 7);
      this.x = x * gust;
      this.y = (y + 0.12 * strength * restless(this.time / 11.4 + 3.2)) * gust;
      this.z = z * gust;
      this.travelled += CARRY * strength * gust * h;
      for (const thing of things) thing.step(h, i / steps, this);
    }
    for (const thing of things) thing.show();
  }
}

export interface LooseOptions {
  long: number;
  /** For cloth: half its width at any place along it, from 0 to 1. */
  half?(t: number): number;
  /** How many of its joints are held. The figure moves those, and the wind has the others. */
  held: number;
  /** How well it catches the wind for its weight. Silk does so better than hair. */
  light: number;
  /** How much of that is left when the wind blows past it, and not against it. Next to nothing, unless it has folds. */
  skin?: number;
  /** How strong the eddies are next to the wind itself. */
  rough: number;
  /** How much of the wind gets to it, if there is something in the way. */
  open?: number;
  /** How easily cloth goes askew. A single piece doesn't, but pleats slide along each other. */
  slack?: number;
  /** How hard it springs back to where the figure has put it, like a feather on its quill. Cloth doesn't. */
  spring?: number;
  /** How far it can go to the back and to the front before it touches something. */
  room?: readonly [back: number, front: number];
}

/** Two points that belong a certain distance apart. The more it `gives`, the less they mind. */
interface Link {
  a: number;
  b: number;
  apart: number;
  gives: number;
}

export class Loose {
  private readonly rows: readonly Curve[];
  /** The points, joint by joint: where they are, how they move, and where they will be next. */
  private readonly at: Float64Array;
  private readonly going: Float64Array;
  private readonly next: Float64Array;
  /** Where the held ones were a frame ago, and where the figure has put all of them now. */
  private readonly from: Float64Array;
  private readonly to: Float64Array;
  private readonly links: Link[] = [];
  /** How far it is from one joint to the next. */
  private readonly bone: number;
  private readonly last: number;
  /** How far down the wind it is tied. */
  private downwind = 0;

  constructor(private readonly rig: Rig, what: Curve | Strip, private readonly options: LooseOptions) {
    this.rows = 'id' in what ? [what] : what;
    const { long, half = () => 0, held, slack = 0 } = options, [{ first, last }] = this.rows, n = this.rows.length;
    this.last = last - first;
    this.bone = long / this.last;
    this.at = new Float64Array((this.last + 1) * n * 3);
    this.going = new Float64Array(this.at.length);
    this.next = new Float64Array(this.at.length);
    this.from = new Float64Array(held * n * 3);
    this.to = new Float64Array(this.at.length);

    const link = (a: number, b: number, apart: number, gives = 0) => this.links.push({ a: a * 3, b: b * 3, apart, gives });
    for (let i = held; i <= this.last; i++) {
      const w = half(i / this.last), before = half((i - 1) / this.last), a = i * n, b = a + n - 1;
      for (let k = a; k <= b; k++) link(k - n, k, Math.hypot(this.bone, w - before));
      if (n > 1) {
        const diagonal = Math.hypot(this.bone, w + before);
        link(a, b, 2 * w);
        link(a - 2, b, diagonal, slack);
        link(b - 2, a, diagonal, slack);
      }
      if (i > 1) for (let k = a; k <= b; k++) link(k - 2 * n, k, 2 * this.bone, FOLD);
    }
  }

  /** Lays it straight out into the wind, from the joints that are held. */
  lay({ way }: Wind): void {
    const { at, going, from, to, bone, rows, options: { spring } } = this, far = rows.length * 3, strength = Math.hypot(...way);
    this.hold();
    from.set(to.subarray(0, from.length));
    at.set(to);
    if (!spring) for (let i = from.length; i < at.length; i++) at[i] = at[i - far] + (way[i % 3] / strength) * bone;
    going.fill(0);
    this.downwind = (at[0] * way[0] + at[1] * way[1] + at[2] * way[2]) / strength;
  }

  /** Looks where the figure has put it. */
  hold(): void {
    const { rig: { joints }, rows, from, to, options: { spring } } = this, n = rows.length;
    from.set(to.subarray(0, from.length));
    for (let i = 0, end = spring ? to.length : from.length; i < end; i += 3) {
      const point = i / 3, joint = (rows[point % n].first + Math.floor(point / n)) * 4;
      to[i] = joints[joint];
      to[i + 1] = joints[joint + 1];
      to[i + 2] = joints[joint + 2];
    }
  }

  /** The next `h` seconds. After them, this much `done` of what the held joints have to do in this frame. */
  step(h: number, done: number, wind: Wind): void {
    this.push(h, wind);
    const { at, going, next, from, to, links, options: { room } } = this;
    for (let i = 0; i < next.length; i++) next[i] = i < from.length ? from[i] + (to[i] - from[i]) * done : at[i] + going[i] * h;
    // Twice, because every link that is put right pulls at the ones next to it.
    for (let round = 0; round < 2; round++) for (const link of links) this.pull(link, h);
    if (room) for (let i = from.length + 2; i < next.length; i += 3) next[i] = Math.min(room[1], Math.max(room[0], next[i]));
    for (let i = from.length; i < next.length; i++) going[i] = (next[i] - at[i]) / h;
    at.set(next);
  }

  /** What the wind and its weight do to how it moves. */
  private push(h: number, wind: Wind): void {
    const { at, going, from, to, last, bone, downwind, rows, options: { rough, light, skin = 0.05, open = 1, spring = 0 } } = this;
    const far = rows.length * 3, cloth = far > 3, { travelled } = wind, wx = wind.x * open, wy = wind.y * open, wz = wind.z * open;
    // Eddies push at right angles to the wind: up and down in the picture, and to the front and back.
    const speed = Math.sqrt(wx * wx + wy * wy + wz * wz), flat = Math.sqrt(wx * wx + wy * wy) || 1;
    const lift = (speed * Math.abs(wx)) / flat, aside = (-speed * wy * Math.sign(wx)) / flat;
    // What springs back already hangs the way its weight has bent it.
    const fall = spring ? 0 : GRAVITY * h;
    for (let i = from.length; i < at.length; i += far) {
      const joint = i / far, up = i - far, down = joint < last ? i + far : i;
      let lx = at[down] - at[up], ly = at[down + 1] - at[up + 1], lz = at[down + 2] - at[up + 2];
      let nx = 0, ny = 0, nz = 0;
      if (cloth) {
        // Which way it faces here: at right angles to its length and to its width.
        lx += at[down + 3] - at[up + 3]; ly += at[down + 4] - at[up + 4]; lz += at[down + 5] - at[up + 5];
        const ax = at[i + 3] - at[i], ay = at[i + 4] - at[i + 1], az = at[i + 5] - at[i + 2];
        nx = ly * az - lz * ay; ny = lz * ax - lx * az; nz = lx * ay - ly * ax;
        const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= l; ny /= l; nz /= l;
      }
      const along = joint * bone, swirl = rough * Math.min(1, along / GROWN);
      for (let k = i; k < i + far; k += 3) {
        // Eddies lean over, so one edge of a strip gets them a little before the other. That twists it.
        const eddy = (downwind + along - travelled + (at[k + 1] + at[k + 2]) / 4) / EDDY;
        const across = swirl * restless(eddy), depth = swirl * restless(0.9 * eddy + 0.64);
        // The wind it feels is less when it moves along with it.
        const x = wx + aside * across - going[k], y = wy + lift * across - going[k + 1], z = wz + speed * depth - going[k + 2];
        if (!cloth) {
          // Hair is round, so it always has a side to the wind.
          const a = (x * lx + y * ly + z * lz) / (lx * lx + ly * ly + lz * lz || 1);
          nx = x - a * lx; ny = y - a * ly; nz = z - a * lz;
          const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
          nx /= l; ny /= l; nz /= l;
        }
        const catches = light * Math.sqrt(x * x + y * y + z * z) * h, against = x * nx + y * ny + z * nz;
        // However hard it blows, nothing goes faster than the wind.
        const taken = (skin * catches) / (1 + skin * catches), pushed = against * (catches / (1 + catches) - taken);
        // The further from where it is held, the easier it is to bend.
        const back = spring * h * (last / joint) ** 2;
        going[k] += x * taken + nx * pushed + (to[k] - at[k]) * back;
        going[k + 1] += y * taken + ny * pushed + (to[k + 1] - at[k + 1]) * back - fall;
        going[k + 2] += z * taken + nz * pushed + (to[k + 2] - at[k + 2]) * back;
      }
    }
  }

  /** Moves two points to where they are the right distance apart, unless they are held. */
  private pull({ a, b, apart, gives }: Link, h: number): void {
    const { next, from } = this, free = a < from.length ? 0 : 1;
    const x = next[b] - next[a], y = next[b + 1] - next[a + 1], z = next[b + 2] - next[a + 2];
    const l = Math.sqrt(x * x + y * y + z * z) || 1e-9, k = (l - apart) / l / (1 + free + gives / (h * h));
    next[b] -= x * k; next[b + 1] -= y * k; next[b + 2] -= z * k;
    if (!free) return;
    next[a] += x * k; next[a + 1] += y * k; next[a + 2] += z * k;
  }

  /** Puts the joints of the rig where it is now. */
  show(): void {
    const { rig: { joints }, rows, at, from } = this, n = rows.length;
    for (let i = from.length; i < at.length; i += 3) {
      const point = i / 3, joint = (rows[point % n].first + Math.floor(point / n)) * 4;
      joints[joint] = at[i];
      joints[joint + 1] = at[i + 1];
      joints[joint + 2] = at[i + 2];
    }
  }
}
