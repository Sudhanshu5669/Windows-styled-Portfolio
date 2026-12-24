import { clamp, mix, smooth } from '../../maths';
import { seeded, type Vec3 } from '../../stipple';
import { LIT, PLAIN, SHADED } from '../desk/parts';
import { Frame, GAP, Piece, reserve, rounded, type Pen } from '../desk/pieces';
import { INK } from './parts';
import type { Held, Shape } from './shape';

// Applier-2: a pen that fills in one form after the other. The longer you point at it, the faster it gets.

const from = reserve(0);

const SHEET = { wide: 0.29, high: 0.39, x: -0.075, y: -0.015 };
/** The form that is being filled in, and the empty one below it. */
const form = new Piece(), next = new Piece(), pen = new Piece();

type Flat = readonly [x: number, y: number];
/** One movement of the pen, without lifting it. `from` and `to` say when that is, out of all the time for one form. */
interface Stroke { from: number; to: number; at(t: number): Flat }

/** Everything the pen writes, in that order. */
const STROKES: Stroke[] = [];
let spent = 0;
function stroke(long: number, at: Stroke['at']): void {
  const last = STROKES.at(-1)?.at(1), next = at(0);
  // On its way to the next word it's in the air, which goes a little faster.
  if (last) spent += 0.02 + 0.45 * Math.hypot(next[0] - last[0], next[1] - last[1]);
  STROKES.push({ from: spent, to: spent += long, at });
}

/** A word nobody can read. Every letter is a loop, and some of them reach up or down. */
function word(x: number, y: number, letters: number, seed: number, large = 1): void {
  const rand = seeded(seed), wide = 0.0118 * large, high = 0.0108 * large;
  const up = Array.from({ length: letters }, (_, i) => high * (rand() < (i ? 0.25 : 0.7) ? 2 : 0.95 + 0.2 * rand()));
  const down = Array.from({ length: letters + 1 }, (_, i) => (i > 0 && i < letters && rand() < 0.14 ? -0.75 * high : 0));
  stroke(letters * (wide + high * 1.7), t => {
    const u = t * letters, i = Math.min(Math.floor(u), letters - 1), angle = u * 2 * Math.PI, foot = down[Math.round(u)];
    const rise = foot + (up[i] - foot) * (0.5 - 0.5 * Math.cos(angle));
    return [x + wide * u + 0.4 * wide * Math.sin(angle) + 0.28 * rise, y + rise];
  });
}
function words(x: number, y: number, long: readonly number[], seed: number): void {
  for (const [i, letters] of long.entries()) {
    word(x, y, letters, seed + i);
    x += (letters + 0.95) * 0.0118;
  }
}
/** Straight from corner to corner. */
const corners = (...places: Flat[]): Stroke['at'] => t => {
  const u = t * (places.length - 1), i = Math.min(Math.floor(u), places.length - 2), [a, b] = [places[i], places[i + 1]];
  return [mix(a[0], b[0], u - i), mix(a[1], b[1], u - i)];
};

/** Where the lines are that somebody has to write on, and what the form asks. */
const LEFT = -0.125, RIGHT = 0.125, NAME = 0.085, ROLE = 0.046, WHY = [-0.041, -0.073, -0.105], TICKS = -0.146, SIGN = -0.16;
words(-0.037, NAME + 0.004, [6, 5], 5);
words(-0.037, ROLE + 0.004, [7, 5], 21);
words(LEFT + 0.004, WHY[0] + 0.004, [3, 6, 2, 6], 31);
words(LEFT + 0.004, WHY[1] + 0.004, [5, 2, 5, 5], 47);
words(LEFT + 0.004, WHY[2] + 0.004, [4, 6], 53);
for (const x of [LEFT + 0.009, LEFT + 0.05]) stroke(0.03, corners([x - 0.006, TICKS + 0.002], [x - 0.001, TICKS - 0.005], [x + 0.011, TICKS + 0.013]));
// The signature gets smaller towards its end, and has a line below.
stroke(0.26, t => {
  const u = t * 6.5, angle = u * 2 * Math.PI, rise = 0.032 * (1 - 0.86 * t ** 0.6) * (0.5 - 0.5 * Math.cos(angle));
  return [0.012 + 0.094 * t + 0.0075 * (1 - 0.5 * t) * Math.sin(angle) + 0.4 * rise, SIGN + 0.006 + rise];
});
stroke(0.1, corners([0.118, SIGN + 0.003], [0.062, SIGN - 0.004], [0.022, SIGN - 0.002]));
const TOTAL = spent;

/** Where the tip of the pen is on the form, and how high above it, once so much of it is filled in. */
export function tip(done: number): Vec3 {
  const at = clamp(done, 0, 1) * TOTAL, i = STROKES.findLastIndex(stroke => stroke.from <= at), { from, to, at: place } = STROKES[Math.max(i, 0)];
  if (at <= to || i === STROKES.length - 1) return [...place(clamp((at - from) / (to - from), 0, 1)), 0];
  const after = STROKES[i + 1], u = (at - to) / (after.from - to), [ax, ay] = place(1), [bx, by] = after.at(0);
  return [mix(ax, bx, u), mix(ay, by, u), 0.05 * Math.min(after.from - to, 0.15) * 4 * u * (1 - u) + 0.004];
}

/** What is printed on every form. The one below gets fewer dots, and only what there is enough of them for. */
function print(pen: Pen, { row }: Piece, below: boolean): void {
  const { wide, high } = SHEET, edge = rounded(wide, high, 0.006), z = 0.001, o = { order: row, b: 1 };
  pen.line(LIT, t => {
    const [x, y] = edge(t);
    return [x, y, 0];
  }, { order: row }, below ? GAP * 1.3 : GAP);
  pen.text(LIT, 'application', LEFT, 0.157, z, 0.0033, o);
  pen.path(LIT, [[LEFT, 0.135, z], [RIGHT, 0.135, z]], o, below ? GAP * 1.3 : GAP);
  if (below && !pen.fine) return;
  pen.text(LIT, 'name', LEFT, NAME + 0.011, z, 0.0029, o);
  pen.text(LIT, 'role', LEFT, ROLE + 0.011, z, 0.0029, o);
  pen.text(LIT, 'why me?', LEFT, 0.006, z, 0.0029, o);
  for (const [x, y] of [[-0.042, NAME], [-0.042, ROLE], ...WHY.map(y => [LEFT, y]), [0.005, SIGN]]) {
    pen.path(LIT, [[x, y, z], [RIGHT, y, z]], { ...o, tone: 0.6 }, GAP * 1.7);
  }
  for (const x of [LEFT + 0.009, LEFT + 0.05]) {
    pen.path(LIT, [[x - 0.009, TICKS - 0.009, z], [x - 0.009, TICKS + 0.009, z], [x + 0.009, TICKS + 0.009, z], [x + 0.009, TICKS - 0.009, z], [x - 0.009, TICKS - 0.009, z]], o);
    pen.path(LIT, [[x + 0.014, TICKS, z], [x + 0.026, TICKS, z]], { ...o, tone: 0.6 });
  }
}

/** How long the pen is, and how thick from its tip to its end. */
const LONG = 0.33;
const PROFILE: Flat[] = [
  [0, 0.0008], [0.008, 0.0036], [0.022, 0.0072], [0.036, 0.0086], [0.042, 0.0074], [0.046, 0.0092], [0.082, 0.0114], [0.086, 0.0136], [0.09, 0.0142],
  [0.17, 0.0154], [0.178, 0.0154], [0.18, 0.0178], [0.29, 0.0168], [0.315, 0.0142], [0.326, 0.009], [LONG, 0.0006],
];
function thick(y: number): number {
  const i = clamp(PROFILE.findIndex(([at]) => at >= y), 1, PROFILE.length - 1), [a, b] = [PROFILE[i - 1], PROFILE[i]];
  return mix(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0]), 0, 1));
}

function drawPen(at: Pen): void {
  const { row } = pen;
  for (const side of [-1, 1]) at.line(LIT, t => [side * thick(t * LONG), t * LONG, 0], { order: row });
  // The rings around it bend towards you.
  for (const [y, tone] of [[0.046, 1], [0.086, 1], [0.0905, 1], [0.18, 1], [0.1845, 1], [0.205, 0.8], [0.312, 0.8]]) {
    at.line(LIT, t => {
      const angle = (t - 0.5) * Math.PI, r = thick(y);
      return [r * Math.sin(angle), y - 0.35 * r * Math.cos(angle), r * Math.cos(angle)];
    }, { order: row, tone }, GAP * 0.85);
  }
  // The slit in the nib, and the hole it ends in. Then the clip.
  at.path(LIT, [[0, 0.004, 0.004], [0, 0.024, 0.008]], { order: row, tone: 0.8 }, GAP * 0.8);
  for (let i = 0; i < 6; i++) at.dot(LIT, [0.0022 * Math.sin((i / 6) * 2 * Math.PI), 0.0275 + 0.0022 * Math.cos((i / 6) * 2 * Math.PI), 0.009], { order: row });
  at.path(LIT, [[0.005, 0.304, 0.018], [0.0062, 0.214, 0.021]], { order: row }, GAP * 0.8);
  for (let i = 0; i < 5; i++) at.dot(LIT, [0.0064 + 0.0018 * Math.sin(i * 1.257), 0.211 + 0.0018 * Math.cos(i * 1.257), 0.021], { order: row });

  const dots = Math.round(210 * at.s.scale);
  for (let i = 0; i < dots; i++) {
    const [u, v] = at.s.even(i), y = 0.046 + v * (LONG - 0.055), r = thick(y), angle = (u - 0.5) * 2.7;
    at.dot(SHADED, [r * Math.sin(angle), y, r * Math.cos(angle)], { order: row, n: [Math.sin(angle), 0, Math.cos(angle)], a: 1, tone: 0.55 });
  }
  for (let i = 0; i < 26; i++) {
    const y = 0.02 + (i / 25) * (LONG - 0.03);
    at.dot(PLAIN, [0, y, 0], { order: row, tone: 0.02, hide: 1.75 * thick(y) });
  }
}

function draw(at: Pen): void {
  const sheet = at.at(SHEET.x, SHEET.y), { wide, high } = SHEET;
  print(sheet, form, false);
  sheet.cover(form.row, wide, high, 0.006, -0.002);
  print(sheet, next, true);
  sheet.cover(next.row, wide, high, 0.006, -0.002);
  for (const { from, to, at: place } of STROKES) {
    sheet.line(INK, t => [...place(t), 0.002], t => ({ order: form.row, a: mix(from, to, t) / TOTAL }), GAP * 1.18);
  }
  // Its dots line up about where it is most of the time.
  drawPen(at.at(0.03, -0.03));
}

/** How many forms are done. The rest of it says how far the pen is with this one. */
let clock = 0.52;
/** For how long somebody has been pointing at it, which is what makes it hurry. */
let rush = 0;
/** This much of the time goes into writing, and the rest into the next form. */
const WRITES = 0.8;
const desk = new Frame();
let top: Vec3 | null = null;

function pose({ seat, time, dt, tug, busy, sway }: Held): void {
  rush = clamp(rush + dt * (busy > 0.5 ? 1 : -4), 0, 5);
  clock += dt * mix(0.1, 0.3 + 0.24 * rush, busy);
  const into = clock % 1, written = into / WRITES, off = clamp((into - WRITES) / (1 - WRITES), 0, 1), away = off * off * (3 - 2 * off);

  desk.put(SHEET.x, SHEET.y, 0, 1, (0.12 + 0.05 * Math.sin(time * 0.43)) * sway + tug * 0.5, -0.36, 0.09 + 0.02 * Math.sin(time * 0.61)).inside(seat);
  // A finished form is off to the right, and what was below it is on top now.
  form.put(0.44 * off ** 1.6, 0.11 * away, 0.09 * Math.sin(off * Math.PI), 1, -0.5 * away, 0, -0.55 * away).inside(desk);
  form.look(1 - smooth(0.4, 0.95, off), written);
  next.put(0.007 * (1 - away), -0.009 * (1 - away), -0.03 * (1 - away)).inside(desk).look(1);

  // The hand that holds the pen doesn't follow its tip all the way. In between two forms the pen goes back to the start.
  const [x, y, up] = tip(written), [sx, sy] = tip(0), back = smooth(0.1, 0.95, off);
  const [px, py, pz] = desk.find(mix(x, sx, back), mix(y, sy, back), 0.003 + up + 0.09 * Math.sin(Math.min(off * 1.05, 1) * Math.PI));
  const size = Math.hypot(seat.m[0], seat.m[4], seat.m[8]);
  const hold: Vec3 = [px + 0.17 * size, py + 0.25 * size, pz + 0.13 * size];
  const follow = top && dt ? 1 - Math.exp(-dt * 9) : 1;
  top = top ? [mix(top[0], hold[0], follow), mix(top[1], hold[1], follow), mix(top[2], hold[2], follow)] : hold;
  const dx = top[0] - px, dy = top[1] - py, dz = top[2] - pz, far = Math.hypot(dx, dy, dz) || 1;
  pen.put(px, py, pz, size, 0, Math.atan2(dz, dy), -Math.asin(clamp(dx / far, -1, 1))).look(1);
}

export const applier: Shape = {
  rows: [from, reserve(0)],
  wide: 0.56,
  close: 1.7,
  draw,
  pose,
  glsl: /* glsl */ `
  if (kind == ${INK} && a > row(k + 3).y) {
    // Not written yet. It waits so far behind the form that it's there at once when it comes back, without fading in.
    p.z -= .3;
    seen = 0.;
  }`,
  shadow: /* glsl */ `
  for (int i = 0; i < 2; i++) dark = max(dark, box(${form.row} + 4 * i, vec3(${SHEET.wide / 2}, ${SHEET.high / 2}, .016)));
  dark = max(dark, rod(carry(${pen.row}, vec3(0., .02, 0.)), carry(${pen.row}, vec3(0., ${LONG - 0.01}, 0.)), .026));`,
};
