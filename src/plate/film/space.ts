// Where things are, and where the camera is.

import { clamp, cross, unit } from '../maths';
import type { Vec3 } from '../stipple';

/** It divides the world: x, y and z times the first three numbers, plus the fourth, goes up from one side to the other. */
export type Plane = readonly [number, number, number, number];

/** Where something is, how large it is and how it is turned. Every step starts from where the one before has led. */
export class Place {
  /** A matrix, one column after the other. */
  readonly m = new Float32Array(16);

  constructor() {
    this.reset();
  }

  reset(): this {
    this.m.fill(0);
    this.m[0] = this.m[5] = this.m[10] = this.m[15] = 1;
    return this;
  }

  copy({ m }: Place): this {
    this.m.set(m);
    return this;
  }

  move(x: number, y: number, z: number): this {
    const { m } = this;
    for (let i = 0; i < 3; i++) m[12 + i] += m[i] * x + m[4 + i] * y + m[8 + i] * z;
    return this;
  }

  scale(x: number, y = x, z = x): this {
    const { m } = this;
    for (let i = 0; i < 3; i++) {
      m[i] *= x;
      m[4 + i] *= y;
      m[8 + i] *= z;
    }
    return this;
  }

  /** Turns around one of its own axes: 0 is x, 1 is y and 2 is z. */
  turn(axis: 0 | 1 | 2, angle: number): this {
    const { m } = this, a = ((axis + 1) % 3) * 4, b = ((axis + 2) % 3) * 4, c = Math.cos(angle), s = Math.sin(angle);
    for (let i = 0; i < 3; i++) {
      const u = m[a + i], v = m[b + i];
      m[a + i] = u * c + v * s;
      m[b + i] = v * c - u * s;
    }
    return this;
  }

  /** Turns the way three directions say, which have to be at right angles to each other. */
  face(x: Vec3, y: Vec3, z: Vec3): this {
    const { m } = this;
    for (let i = 0; i < 3; i++) {
      const [a, b, c] = [m[i], m[4 + i], m[8 + i]];
      m[i] = a * x[0] + b * x[1] + c * x[2];
      m[4 + i] = a * y[0] + b * y[1] + c * y[2];
      m[8 + i] = a * z[0] + b * z[1] + c * z[2];
    }
    return this;
  }

  /** Where one of its own points ends up. */
  point(x: number, y: number, z: number): Vec3 {
    const { m } = this;
    return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
  }

  /** What a plane in the world is for whatever stands here, in its own places. */
  plane([x, y, z, more]: Plane): Plane {
    const { m } = this, along = (i: number) => x * m[i] + y * m[i + 1] + z * m[i + 2];
    return [along(0), along(4), along(8), along(12) + more];
  }

  /** How much larger it makes things. */
  get size(): number {
    const { m } = this;
    return Math.hypot(m[0], m[1], m[2]);
  }
}

export class Camera {
  eye: Vec3 = [0, 0, 5];
  /** What it looks at, and where on the page that is: how far right and up from the middle of the drawing, in its units. */
  target: Vec3 = [0, 0, 0];
  shift: readonly [number, number] = [0, 0];
  /** Leans to the side, in radians. */
  roll = 0;
  /** How large something of size 1 looks from 1 away, in units of the page. */
  lens = 8;
  /** Whatever is closer or further away than this is not in the picture. */
  near = 0.05;
  far = 60;
  /** The world as it sees it: right, up and towards it, one after the other for each axis of the world. */
  readonly look = new Float32Array(9);

  /** Everything but where it is and what it looks at. */
  reset(): this {
    return Object.assign(this, { shift: [0, 0], roll: 0, lens: 8, near: 0.05, far: 60 });
  }

  /** Has to be done after it has moved. */
  aim(): this {
    const { eye, target, roll, look } = this;
    const back = unit([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
    const side = unit(cross([0, 1, 0], back)), up = cross(back, side), c = Math.cos(roll), s = Math.sin(roll);
    for (let i = 0; i < 3; i++) {
      look[i * 3] = side[i] * c + up[i] * s;
      look[i * 3 + 1] = up[i] * c - side[i] * s;
      look[i * 3 + 2] = back[i];
    }
    return this;
  }

  /** Where a place turns up on the page, in the units of the drawing, and how much larger things look there. */
  project(x: number, y: number, z: number): { x: number; y: number; zoom: number; far: number } {
    const { eye, look: m, lens, shift } = this, a = x - eye[0], b = y - eye[1], c = z - eye[2];
    const far = -(m[2] * a + m[5] * b + m[8] * c), zoom = lens / Math.max(far, this.near);
    return { x: (m[0] * a + m[3] * b + m[6] * c) * zoom + shift[0], y: (m[1] * a + m[4] * b + m[7] * c) * zoom + shift[1], zoom, far };
  }

  /** The other way round: what is this far away, and turns up there on the page. */
  place(x: number, y: number, far: number): Vec3 {
    const { eye, look: m, lens, shift } = this, a = ((x - shift[0]) * far) / lens, b = ((y - shift[1]) * far) / lens;
    return [eye[0] + m[0] * a + m[1] * b - m[2] * far, eye[1] + m[3] * a + m[4] * b - m[5] * far, eye[2] + m[6] * a + m[7] * b - m[8] * far];
  }

  /** How far right in the world something has to be, at this height and this far back, to turn up there on the page. */
  across(x: number, y: number, z: number): number {
    const { eye, look: m, lens, shift } = this, much = (x - shift[0]) / lens, along = (i: number) => m[i] + much * m[i + 2];
    return eye[0] - (along(3) * (y - eye[1]) + along(6) * (z - eye[2])) / along(0);
  }
}

/** Where the camera is at a certain time. */
export interface Key {
  t: number;
  eye: Vec3;
  target: Vec3;
  lens?: number;
  roll?: number;
}

/**
 * Flies past all of these places, in smooth curves. It rests at the first one and at the last one. `lens` is for those that have none.
 * A steady camera never swings further than they are, so whatever it has come for stays in the middle of the picture.
 */
export function fly(camera: Camera, keys: readonly Key[], t: number, lens = 8, steady = false): Camera {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const [a, b, c, d] = [keys[Math.max(i - 1, 0)], keys[i], keys[i + 1], keys[Math.min(i + 2, keys.length - 1)]], long = c.t - b.t, k = clamp((t - b.t) / long, 0, 1);
  const past = (usual: number, before: number, after: number) => (!steady ? usual : before * after <= 0 ? 0 : Math.sign(usual) * Math.min(Math.abs(usual), 2 * Math.abs(before), 2 * Math.abs(after)));
  const curve = (p: number, q: number, r: number, s: number) => {
    const from = i > 0 ? past((r - p) / (c.t - a.t), (q - p) / (b.t - a.t), (r - q) / long) * long : 0, to = i < keys.length - 2 ? past((s - q) / (d.t - b.t), (r - q) / long, (s - r) / (d.t - c.t)) * long : 0;
    return (2 * k ** 3 - 3 * k ** 2 + 1) * q + (k ** 3 - 2 * k ** 2 + k) * from + (3 * k ** 2 - 2 * k ** 3) * r + (k ** 3 - k ** 2) * to;
  };
  const place = (which: 'eye' | 'target'): Vec3 => {
    const along = (n: 0 | 1 | 2) => curve(a[which][n], b[which][n], c[which][n], d[which][n]);
    return [along(0), along(1), along(2)];
  };
  camera.eye = place('eye');
  camera.target = place('target');
  camera.lens = curve(a.lens ?? lens, b.lens ?? lens, c.lens ?? lens, d.lens ?? lens);
  camera.roll = curve(a.roll ?? 0, b.roll ?? 0, c.roll ?? 0, d.roll ?? 0);
  return camera.aim();
}

// --- Timing ---

/** 0 to 1 while `t` goes from `a` to `b`. */
export const during = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);

/** Starts slowly and ends slowly. */
export const ease = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
/** Starts at full speed and comes to rest. */
export const land = (x: number) => 1 - (1 - x) ** 4;
/** Goes too far and comes back, like something that has been thrown open. */
export const spring = (x: number, much = 1.7) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + (much + 1) * (x - 1) ** 3 + much * (x - 1) ** 2);
