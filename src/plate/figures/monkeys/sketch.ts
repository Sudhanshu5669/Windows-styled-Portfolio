import { Stipple, type DotOptions, type Vec3 } from '../../stipple';
import { DEEP, EYE, THIN, YAW } from './space';

export interface Dot extends DotOptions {
  part: number;
  p: Vec3;
}

/** How far apart dots are in the first row of a full-size drawing: on a line, and all over a surface. */
export const LINE = 0.016, SURFACE = 0.029;

/**
 * Remembers the dots of one monkey, so that the same ones can be put down for a whole row of them.
 *
 * There are two kinds. Most of them you can see. The others are discs that you can't see, and which hide what is behind them:
 * a dot that hides something but has no `tone` is one of those (see shader.ts). A few large ones are enough for all of its head.
 */
export class Sketch extends Stipple {
  dots: Dot[] = [];
  /** Between dots on a surface. */
  readonly space: number;

  /**
   * `size` is how large the monkey will look. Further away it takes fewer dots, and small ones can do with even fewer. `scale` is
   * lower on a phone. All of the picture is smaller there, so a surface needs that many fewer dots both across and up.
   */
  constructor(readonly size: number, scale: number) {
    const detail = Math.min(1, 0.35 + size * 1.3);
    super(0, 7, size * scale * detail);
    this.space = SURFACE / size / scale / Math.sqrt(detail);
  }

  override dot(part: number, p: Vec3, o: DotOptions = {}): void {
    this.dots.push({ part, p, ...o });
  }

  /** A line. `unit` is what its places are counted in, if that isn't the unit of the drawing. */
  draw(part: number, curve: (t: number) => Vec3, o: DotOptions = {}, unit = 1): void {
    this.line(part, LINE / unit, curve, o);
  }

  /** Straight lines from one place to the next. */
  path(part: number, places: readonly Vec3[], o: DotOptions = {}): void {
    for (let i = 1; i < places.length; i++) {
      const a = places[i - 1], b = places[i];
      this.draw(part, t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], o);
    }
  }

  /** Dots all over something round. `look` gets the place on a ball of size 1, which is also the way it faces there. */
  ball(part: number, middle: Vec3, radius: Vec3, look: (u: Vec3, at: Vec3) => DotOptions | null, unit = 1): void {
    const space = this.space / unit, mean = (radius[0] + radius[1] + radius[2]) / 3, dots = Math.max(6, Math.round((4 * Math.PI * mean * mean) / (space * space)));
    for (let i = 0; i < dots; i++) {
      const y = 1 - (2 * i + 1) / dots, ring = Math.sqrt(1 - y * y), angle = i * 2.399963;
      const u: Vec3 = [Math.cos(angle) * ring, y, Math.sin(angle) * ring], at: Vec3 = [middle[0] + u[0] * radius[0], middle[1] + u[1] * radius[1], middle[2] + u[2] * radius[2]];
      const o = look(u, at);
      if (o) this.dot(part, at, { n: u, ...o });
    }
  }

  /** Discs that hide what is behind something oval: half as wide as `x` and half as high as `y`. One is in the middle, and `around` are around it. */
  oval(part: number, x: number, y: number, hide: number, around: number, o: DotOptions = {}, unit = 1): void {
    const r = hide / 2 / unit;
    this.dot(part, [0, 0, 0], { ...o, hide });
    for (let i = 0; i < around; i++) {
      const a = ((i + 0.5) / around) * 2 * Math.PI;
      this.dot(part, [Math.max(0, x - r) * Math.sin(a), Math.max(0, y - r) * Math.cos(a), 0], { ...o, hide });
    }
  }

  /** Discs along a line from `a` to `b`, that hide what is behind something this wide. */
  rod(part: number, a: Vec3, b: Vec3, wide: number, o: DotOptions = {}): void {
    const discs = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / (wide * 0.6)) + 1);
    for (let i = 0; i < discs; i++) {
      const t = i / (discs - 1);
      this.dot(part, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], { ...o, hide: wide });
    }
  }

  /**
   * A flat face, from a corner of it along two of its sides, and discs that hide what is behind it. `dense` is how many of the usual
   * dots it takes to shade it. `inside` can leave some of it out.
   */
  face(part: number, corner: Vec3, a: Vec3, b: Vec3, o: DotOptions, dense = 1, inside: (u: number, v: number) => boolean = () => true): void {
    const long = Math.hypot(...a), high = Math.hypot(...b), at = (u: number, v: number): Vec3 => [corner[0] + a[0] * u + b[0] * v, corner[1] + a[1] * u + b[1] * v, corner[2] + a[2] * u + b[2] * v];
    // The discs stay a little away from the edges. The lines there hide the rest.
    const hide = Math.min(0.11, Math.max(0.02, 0.8 * Math.min(long, high))), step = hide * 0.66;
    const across = Math.max(1, Math.round((long - hide) / step) + 1), up = Math.max(1, Math.round((high - hide) / step) + 1);
    const du = (0.36 * hide) / long, dv = (0.36 * hide) / high;
    for (let i = 0; i < across; i++) {
      for (let k = 0; k < up; k++) {
        const u = across > 1 ? (hide / 2 + (i * (long - hide)) / (across - 1)) / long : 0.5, v = up > 1 ? (hide / 2 + (k * (high - hide)) / (up - 1)) / high : 0.5;
        if ([[0, 0], [du, 0], [-du, 0], [0, dv], [0, -dv]].every(([x, y]) => inside(u + x, v + y))) this.dot(part, at(u, v), { hide });
      }
    }
    const dots = Math.round((long * high * dense) / (this.space * this.space));
    for (let i = 0; i < dots; i++) {
      const [u, v] = this.even(i);
      if (inside(u, v)) this.dot(part, at(u, v), o);
    }
  }

  /** Leaves out the dots that have others in front of them. That's only for what always stays where it is. */
  prune(parts: readonly number[]): void {
    const CELL = 0.008, WIDE = 160, HIGH = 165, FLOOR = 40, near = new Float32Array(WIDE * HIGH).fill(-9), cos = Math.cos(YAW), sin = Math.sin(YAW);
    const seen = ([x, y, z]: Vec3) => {
      const side = x * cos + z * sin, front = z * cos - x * sin, zoom = 1 / (1 - (front * DEEP) / 4.2);
      return [side * zoom, EYE - (EYE - y) * zoom, front] as const;
    };
    const mine = (dot: Dot) => parts.includes(dot.part);
    for (const dot of this.dots) {
      if (!mine(dot) || !dot.hide) continue;
      const [x, y, z] = seen(dot.p), r = dot.hide / 2 / CELL, cx = x / CELL + WIDE / 2, cy = y / CELL + FLOOR;
      for (let i = Math.max(0, Math.ceil(cx - r)); i <= Math.min(WIDE - 1, cx + r); i++) {
        for (let k = Math.max(0, Math.ceil(cy - r)); k <= Math.min(HIGH - 1, cy + r); k++) {
          if ((i - cx) ** 2 + (k - cy) ** 2 <= r * r) near[k * WIDE + i] = Math.max(near[k * WIDE + i], z - THIN / DEEP);
        }
      }
    }
    this.dots = this.dots.filter(dot => {
      if (!mine(dot) || (dot.hide && !dot.tone)) return true;
      const [x, y, z] = seen(dot.p), [nx, , nz] = dot.n ?? [0, 0, 0];
      if (dot.n && nz * cos - nx * sin + dot.n[1] * 0.25 < -0.03) return false;
      return near[Math.round(y / CELL + FLOOR) * WIDE + Math.round(x / CELL + WIDE / 2)] <= z + 0.002;
    });
  }
}
