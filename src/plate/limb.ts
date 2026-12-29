// Ways to draw on the limbs and the cloth of a rig (see rig.ts): fill them in, outline them,
// and put lines on them. A place on a limb is `u`, counted in joints from its start, and
// `across`, from -1 at its left edge to 1 at its right.

import { clamp, mix, unit } from './maths';
import { LONG, type Curve, type Rig, type Strip } from './rig';
import type { Stipple, Vec3 } from './stipple';

/** Half the width of a limb and half its depth, at any point along it. */
export type Shape = (u: number) => readonly [width: number, depth: number];

/**
 * A smooth shape through a few measurements: how far along, half the width and half the
 * depth. Without a depth, the limb is round.
 */
export function shape(rows: readonly (readonly [u: number, width: number, depth?: number])[], scale = 1): Shape {
  const last = rows.length - 1;
  const size = (i: number, k: 1 | 2) => (rows[i][k] ?? rows[i][1]) * scale;
  const slope = (i: number, k: 1 | 2) => {
    const a = Math.max(0, i - 1), b = Math.min(last, i + 1);
    return (size(b, k) - size(a, k)) / (rows[b][0] - rows[a][0]);
  };
  /** The curve from one measurement to the next, as a + bt + ct² + dt³. */
  const cubic = (i: number, k: 1 | 2) => {
    const long = rows[i + 1][0] - rows[i][0], rise = size(i + 1, k) - size(i, k);
    const p = slope(i, k) * long, q = slope(i + 1, k) * long;
    return [size(i, k), p, 3 * rise - 2 * p - q, p + q - 2 * rise];
  };
  const at = ([a, b, c, d]: number[], t: number) => Math.max(0.001, a + t * (b + t * (c + t * d)));
  const pieces = rows.slice(1).map(([to], i) => ({ from: rows[i][0], to, width: cubic(i, 1), depth: cubic(i, 2) }));

  return u => {
    let i = 0;
    while (i < last - 1 && u > pieces[i].to) i++;
    const { from, to, width, depth } = pieces[i], t = clamp((u - from) / (to - from), 0, 1);
    return [at(width, t), at(depth, t)];
  };
}

export interface Look {
  /** See DotOptions in stipple.ts. */
  tone?: number;
  hide?: number;
  /** How much of the accent colour is in it. */
  accent?: number;
  /** For something that turns round: these dots slide along with the side we see, whichever that is. Good for plain surfaces. */
  sliding?: boolean;
  /** Between the dots of a line, in a full-size drawing. */
  gap?: number;
  /** Spaces the dots of a line as if the limb were straight. Then the same line looks the same anywhere on it. */
  straight?: boolean;
}

/** Dots this far apart touch. */
const TOUCHING = 0.0088;

/** What to do with a place on a surface: draw it like this, or leave it out. */
type Looks = Look | ((u: number, across: number) => Look | null);

/**
 * Scatters dots evenly over a surface. `size` is how much of it there is around `u`, for each joint,
 * and `density` is how many dots go on one unit by one unit of a full-size drawing.
 */
function scatter(
  s: Stipple, from: number, to: number, density: number, looks: Looks,
  size: (u: number) => number, put: (u: number, across: number, look: Look) => void,
): void {
  const steps = 80, step = (to - from) / steps;
  const area = new Float64Array(steps + 1);
  for (let i = 0; i < steps; i++) area[i + 1] = area[i] + size(from + step * (i + 0.5)) * step;
  const dots = Math.min(s.left, Math.round(area[steps] * density * s.scale));
  for (let k = 0; k < dots; k++) {
    const [a, b] = s.even(k), goal = a * area[steps];
    let i = 1;
    while (i < steps && area[i] < goal) i++;
    const u = from + step * (i - 1 + (goal - area[i - 1]) / (area[i] - area[i - 1])), across = (b * 2 - 1) * 0.98;
    const look = typeof looks === 'function' ? looks(u, across) : looks;
    if (look) put(u, across, look);
  }
}

/** How much of what is behind it a dot hides, this far from the edge. Reaching past that would hide the outline. */
const cover = (room: number, most = 0.045) => clamp(1.6 * room, 0.008, most);

/** Gives you a way to pick up one limb of a rig after the other, to draw on it. */
export const limbsOf = (s: Stipple, rig: Rig) => (curve: Curve, shape: Shape, part = 0) => new Limb(s, rig, curve, shape, part);

export class Limb {
  constructor(
    private readonly s: Stipple,
    private readonly rig: Rig,
    private readonly curve: Curve,
    readonly shape: Shape,
    private readonly part: number,
  ) {}

  /** A place on the surface, on the side we see. `lift` raises it a little, so that lines lie on top. */
  private on(u: number, across: number, lift = 0): Vec3 {
    const [w, d] = this.shape(u);
    return [across * w, u, Math.sqrt(1 - across * across) * d + lift];
  }

  private normal(u: number, across: number): Vec3 {
    const e = 0.02, [w, d] = this.shape(u), [w1, d1] = this.shape(u - e), [w2, d2] = this.shape(u + e);
    const front = 1 - across * across, long = this.rig.speed(this.curve, u) * 2 * e;
    return unit([across * d * long, -across * across * d * (w2 - w1) - front * w * (d2 - d1), Math.sqrt(front) * w * long]);
  }

  private dot(u: number, across: number, look: Look): void {
    const [x, , z] = this.on(u, across), [w, d] = this.shape(u), { sliding } = look;
    this.s.dot(this.part, this.rig.find(this.curve, x, u, z), {
      tone: look.tone,
      a: look.accent,
      n: this.normal(u, across),
      // 0 would mean that it stays where it is.
      b: sliding ? across || 0.01 : 0,
      hide: cover(w - Math.abs(x), look.hide),
      store: sliding ? [w, u / LONG, d] : [x, u / LONG, z],
      order: this.curve.id,
    });
  }

  /** Dots all over it. `density` is how many go on one unit by one unit of a full-size drawing. */
  fill(from: number, to: number, density: number, looks: Looks = {}): void {
    const { s, rig, curve } = this, size = (u: number) => 2 * this.shape(u)[0] * rig.speed(curve, u);
    scatter(s, from, to, density, looks, size, (u, across, look) => this.dot(u, across, look));
  }

  /**
   * Scales: rows of `n` dots, each row half a dot further round than the last. They are
   * spaced evenly round the limb, so they crowd towards its edges, which makes it look round.
   * There are as many rows as fit, unless you say how many.
   */
  scales(from: number, to: number, n: number, look: Look = {}, rows?: number): void {
    const each = Math.max(3, Math.round(n * Math.sqrt(this.s.scale)));
    for (let u = from, row = 0; rows ? row < rows : u < to; row++) {
      for (let i = 0; i < each; i++) this.dot(u, Math.cos((Math.PI * (i + (row % 2 ? 0.75 : 0.25))) / each), look);
      u += rows ? (to - from) / rows : (2.7 * this.shape(u)[0]) / each / this.rig.speed(this.curve, u);
    }
  }

  /** Both sides of its outline. */
  edge(from: number, to: number, look: Look = {}): void {
    const { rig, curve } = this;
    for (const side of [-1, 1]) {
      const at = (t: number) => from + (to - from) * t;
      this.s.line(this.part, look.gap ?? TOUCHING, t => rig.find(curve, side * this.shape(at(t))[0], at(t), 0), t => {
        const [w, d] = this.shape(at(t));
        return { tone: look.tone ?? 1, a: look.accent, b: side, store: [w, at(t) / LONG, d], order: curve.id };
      });
    }
  }

  /** A line on the surface. */
  trace(path: (t: number) => readonly [u: number, across: number], look: Look = {}): void {
    this.line(t => this.on(...path(t), 0.004), look, t => this.normal(...path(t)));
  }

  /** A line that only moves along with the limb: how far to the side, how far along and how far to the front. */
  mark(path: (t: number) => Vec3, look: Look | ((t: number) => Look) = {}): void {
    this.line(path, look);
  }

  private line(path: (t: number) => Vec3, looks: Look | ((t: number) => Look), normal?: (t: number) => Vec3): void {
    const { rig, curve } = this, at = typeof looks === 'function' ? looks : () => looks, bone = rig.speed(curve, 1);
    const straight = (t: number): Vec3 => {
      const [x, u, z] = path(t);
      return [x, u * bone, z];
    };
    this.s.line(this.part, at(0).gap ?? TOUCHING, t => rig.find(curve, ...path(t)), t => {
      const [x, u, z] = path(t), look = at(t);
      return { tone: look.tone ?? 1, hide: look.hide, a: look.accent, n: normal?.(t), store: [x, u / LONG, z], order: curve.id };
    }, at(0).straight ? straight : undefined);
  }
}

/** For drawing on a strip of cloth. Which way it faces changes all the time, so the shader works that out. */
export class Sheet {
  constructor(
    private readonly s: Stipple,
    private readonly rig: Rig,
    private readonly strip: Strip,
    private readonly part: number,
  ) {}

  /** How wide it is. */
  private width(u: number): number {
    const { rig, strip } = this;
    return apart(rig.between(strip, -1, u), rig.between(strip, 1, u));
  }

  /** Dots all over it, as on a limb. */
  fill(from: number, to: number, density: number, looks: Looks = {}): void {
    const { s, rig, strip, part } = this, e = 0.05;
    const size = (u: number) => (this.width(u) * apart(rig.between(strip, 0, u - e), rig.between(strip, 0, u + e))) / (2 * e);
    scatter(s, from, to, density, looks, size, (u, across, { tone, accent, hide }) => {
      s.dot(part, rig.between(strip, across, u), {
        tone, a: accent, hide: cover((this.width(u) / 2) * (1 - Math.abs(across)), hide), ...this.keep(u, across),
      });
    });
  }

  /** Both of its edges. */
  edge(from: number, to: number, look: Look = {}): void {
    for (const side of [-1, 1]) this.trace(t => [mix(from, to, t), side], look);
  }

  /** A line on it. */
  trace(path: (t: number) => readonly [u: number, across: number], { tone = 1, accent, hide, gap = TOUCHING }: Look = {}): void {
    const { s, rig, strip, part } = this;
    s.line(part, gap, t => {
      const [u, across] = path(t);
      return rig.between(strip, across, u);
    }, t => ({ tone, a: accent, hide, ...this.keep(...path(t)) }));
  }

  /** What the shader has to know to find a place on it again. */
  private keep(u: number, across: number): { store: Vec3; order: number } {
    return { store: [across, u / LONG, 0], order: this.strip[0].id };
  }
}

const apart = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
