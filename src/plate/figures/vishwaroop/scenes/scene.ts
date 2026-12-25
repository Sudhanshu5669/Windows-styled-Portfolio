// What a scene inside of his mouth is made of. Most of them begin as a window in the one before: his mouth, a city on a planet, a
// painted moon. The camera goes through it, and the next window is already in sight.

import type { Moment } from '../../../figure';
import type { Take } from '../../../film';
import type { Camera } from '../../../film/space';
import { clamp } from '../../../maths';
import type { Vec3 } from '../../../stipple';
import type { Dawn, Kind, Song } from '../sky';

/** What the dots behind everything are: which kind, since when, how large, how strong, and how much the stars stretch (see sky.ts). */
export interface Backdrop {
  kind: Kind;
  t?: number;
  size?: number;
  strength?: number;
  speed?: number;
  /** What a black hole turns into, and what the stars do. */
  dawn?: Dawn;
  song?: Song;
  /**
   * On a phone, everything moves to the middle of the screen, but not the middle of the sky. If that has to come along, this is
   * how far the two of them have come, from 0 to 1.
   */
  centred?: number;
}

/** A hole in the picture, in units of the page: its middle, half of its size, and how round its corners are. */
export interface Window {
  x: number;
  y: number;
  w: number;
  h: number;
  corner: number;
}
export const round = (x: number, y: number, r: number): Window => ({ x, y, w: r, h: r, corner: r });

export interface Scene {
  /** Seconds. */
  long: number;
  note: string;
  /** The sculptures it can't do without. */
  needs?: readonly string[];
  /**
   * Moves the camera, and puts in what there is to see. `t` is below 0 as long as we only see it through a window, or as long as
   * the scene before turns into it (see `from`). `turned` is true if that one was there.
   */
  show(take: Take, t: number, m: Moment, turned: boolean): Backdrop;
  /** Through this you can see the next one. It has to grow until it's as large as the picture. */
  window?(take: Take, t: number): Window | undefined;
  /**
   * Or the other way round: this many seconds before it begins, the scene before it turns out to be a picture in this one,
   * outside of a window or on a television. It has to be as large as the whole picture then.
   */
  early?: number;
  /** And for this long after it has begun, there still is something to see in that picture. */
  late?: number;
  picture?(take: Take, t: number): Window & { flat: boolean };
  /**
   * Or a certain scene turns into it, without any window: this many seconds before it begins, it already is all there is to see.
   * It has to look just like that one then, and to change step by step. If one of the two is still on its way, the other one has to
   * do without it: that takes a window after all.
   */
  from?: { scene: Scene; sooner: number };
}

/** Where the camera is at a certain time. */
export interface Key {
  t: number;
  eye: Vec3;
  target: Vec3;
  lens?: number;
  roll?: number;
}

/** Flies past all of these places, in smooth curves. It rests at the first one and at the last one. */
export function fly(camera: Camera, keys: readonly Key[], t: number): Camera {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const [a, b, c, d] = [keys[Math.max(i - 1, 0)], keys[i], keys[i + 1], keys[Math.min(i + 2, keys.length - 1)]], long = c.t - b.t, k = clamp((t - b.t) / long, 0, 1);
  const curve = (p: number, q: number, r: number, s: number) => {
    const from = i > 0 ? ((r - p) / (c.t - a.t)) * long : 0, to = i < keys.length - 2 ? ((s - q) / (d.t - b.t)) * long : 0;
    return (2 * k ** 3 - 3 * k ** 2 + 1) * q + (k ** 3 - 2 * k ** 2 + k) * from + (3 * k ** 2 - 2 * k ** 3) * r + (k ** 3 - k ** 2) * to;
  };
  const place = (which: 'eye' | 'target'): Vec3 => {
    const along = (n: 0 | 1 | 2) => curve(a[which][n], b[which][n], c[which][n], d[which][n]);
    return [along(0), along(1), along(2)];
  };
  camera.eye = place('eye');
  camera.target = place('target');
  camera.lens = curve(a.lens ?? LENS, b.lens ?? LENS, c.lens ?? LENS, d.lens ?? LENS);
  camera.roll = curve(a.roll ?? 0, b.roll ?? 0, c.roll ?? 0, d.roll ?? 0);
  return camera.aim();
}

/** How wide the view is inside. */
export const LENS = 5.6;
/** The scenes were built for a window that is not much wider than this (half of it, in units of the page). */
export const REACH = 4.9;

/** How long the film is exposed on white and on black paper, and haze from here to there, in metres, that takes away so much. */
export function air(take: Take, white: number, black: number, from: number, to: number, thick: number): void {
  Object.assign(take.exposure, { white, black });
  Object.assign(take.air, { from, to, thick });
}

/** How large a ball of size 1 in the middle of the world looks on the page. */
export const ball = ({ eye, lens }: Camera) => lens / Math.sqrt(eye[0] ** 2 + eye[1] ** 2 + eye[2] ** 2 - 1);

/** A round window around something in a scene. */
export function around(take: Take, [x, y, z]: Vec3, r: number): Window {
  const at = take.camera.project(x, y, z);
  return round(at.x, at.y, r * at.zoom);
}
