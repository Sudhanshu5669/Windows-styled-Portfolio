import { mix, unit } from '../../maths';
import { LIT, RIM, SHADED } from '../desk/parts';
import { GAP, Piece, reserve, type Pen } from '../desk/pieces';
import { GLOW, HALO } from './parts';
import type { Held, Shape } from './shape';

// Auto-Slop: the icon of YouTube, which is where its videos go. Point at the project and it glows.

const from = reserve(0);

type Flat = readonly [x: number, y: number];

/** How large the icon is. Its outline is given in the units of the original, which is this wide and high. */
const WIDE = 0.35, UNIT = WIDE / 28.57, HIGH = 20 * UNIT, DEEP = 0.045;
/** A quarter of the outline, from the middle of the top to the middle of the right side: three curves, one after the other. */
const BOWS: readonly (readonly Flat[])[] = [
  [[14.285, 0], [14.285, 0], [23.2197, 0], [25.4468, 0.5974]],
  [[25.4468, 0.5974], [26.6768, 0.9266], [27.6435, 1.8932], [27.9727, 3.1232]],
  [[27.9727, 3.1232], [28.5677, 5.3504], [28.5701, 10], [28.5701, 10]],
];
const QUARTER: Flat[] = BOWS.flatMap(([a, b, c, d]) => Array.from({ length: 16 }, (_, i): Flat => {
  const t = i / 16, u = 1 - t, at = (k: 0 | 1) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k];
  return [(at(0) - 14.285) * UNIT, (10 - at(1)) * UNIT];
}));
/** All of it, going round to the right. */
const OUTLINE: Flat[] = [
  ...QUARTER, [WIDE / 2, 0], ...QUARTER.slice(1).toReversed().map(([x, y]): Flat => [x, -y]),
  ...QUARTER.map(([x, y]): Flat => [-x, -y]), [-WIDE / 2, 0], ...QUARTER.toReversed().map(([x, y]): Flat => [-x, y]),
];
/** The triangle in the middle, which stays empty. */
export const PLAY: readonly Flat[] = [[11.4253, 14.2854], [18.8477, 10.0004], [11.4253, 5.7153]].map(([x, y]): Flat => [(x - 14.285) * UNIT, (10 - y) * UNIT]);

/** From one of the dots that fill it to the next. */
const TIGHT = 0.0079;
/** The largest circle inside of the triangle: how large it is, and where. */
const [LONG, HALF] = [PLAY[1][0] - PLAY[0][0], PLAY[2][1]], INNER = (LONG * HALF) / (HALF + Math.hypot(LONG, HALF)), PLAY_X = PLAY[0][0] + INNER;

/** The way along some corners, at the same pace everywhere, and which way is out. */
function along(places: readonly Flat[]): (t: number) => readonly [x: number, y: number, nx: number, ny: number] {
  const walked = [0];
  for (let i = 1; i < places.length; i++) walked.push(walked[i - 1] + Math.hypot(places[i][0] - places[i - 1][0], places[i][1] - places[i - 1][1]));
  return t => {
    const goal = Math.min(Math.max(t, 0), 1) * walked[walked.length - 1];
    let i = 1;
    while (i < places.length - 1 && walked[i] < goal) i++;
    const [a, b] = [places[i - 1], places[i]], long = walked[i] - walked[i - 1] || 1, u = (goal - walked[i - 1]) / long;
    return [mix(a[0], b[0], u), mix(a[1], b[1], u), (a[1] - b[1]) / long, (b[0] - a[0]) / long];
  };
}
const edge = along(OUTLINE);

/** The triangle, moved out by the same distance on every side. */
const wider = (by: number): Flat[] => PLAY.map(([x, y]): Flat => [PLAY_X + (x - PLAY_X) * (1 + by / INNER), y * (1 + by / INNER)]);
/** How far a place is outside of a triangle, or 0 inside of it. */
function beside(corners: readonly Flat[], x: number, y: number): number {
  let near = Infinity, out = false;
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % 3], [ex, ey] = [b[0] - a[0], b[1] - a[1]], [dx, dy] = [x - a[0], y - a[1]];
    const t = Math.min(Math.max((dx * ex + dy * ey) / (ex * ex + ey * ey), 0), 1);
    near = Math.min(near, Math.hypot(dx - t * ex, dy - t * ey));
    out ||= dx * ey - dy * ex > 0;
  });
  return out ? near : 0;
}

const icon = new Piece();

function draw(pen: Pen): void {
  const { row } = icon, front = DEEP / 2;
  for (const end of [1, -1]) {
    pen.line(LIT, t => {
      const [x, y] = edge(t);
      return [x, y, end * front];
    }, t => {
      const [, , nx, ny] = edge(t);
      return { order: row, n: [nx, ny, 0], b: end };
    }, end > 0 ? GAP * 0.9 : GAP * 1.8);
  }
  // Around its corners the outline is a piece of a circle with this radius, and this is the middle of it.
  const round = 3.572 * UNIT, x = 10.235 * UNIT, y = 5.952 * UNIT;
  for (const side of [1, -1]) {
    for (let i = 0, n = Math.round(15 * pen.s.scale); i < n; i++) {
      pen.dot(RIM, [x, y, ((i + 0.5) / n - 0.5) * DEEP], { order: row, a: side * round, b: 1 }, [side * x, y, 0]);
    }
  }
  for (const z of [-0.011, 0.011]) {
    pen.line(SHADED, t => {
      const [x, y] = edge(t);
      return [x, y, z];
    }, t => {
      const [, , nx, ny] = edge(t);
      return { order: row, n: [nx, ny, 0], a: 1, tone: 0.5 };
    }, 0.0165);
  }
  pen.cover(row, WIDE, HIGH, round, front - 0.014);
  pen.cover(row, WIDE, HIGH, round, 0.004 - front, true);

  // The triangle, and rows of dots all around. When it glows they swell until there is nothing between them.
  const tight = TIGHT / Math.sqrt(pen.s.scale), z = front + 0.001, frame = wider(0.0056);
  for (const [corners, gap, a] of [[wider(0.0012), GAP, 0], [frame, tight * pen.s.scale * 0.86, tight]] as const) {
    const side = along([...corners, corners[0]]);
    pen.line(GLOW, t => {
      const [x, y] = side(t);
      return [x, y, z];
    }, { order: row, b: 1, a }, gap);
  }
  // From the outline to half a step before the middle, so that the last row is as far from itself as from the others.
  const first = 0.0052, last = (HIGH - tight) / 2, rows = Math.round((last - first) / tight);
  for (let i = 0; i <= rows; i++) {
    const inset = mix(first, last, i / rows), sx = 1 - (2 * inset) / WIDE, sy = 1 - (2 * inset) / HIGH;
    pen.line(GLOW, t => {
      const [x, y] = edge(t);
      return [x * sx, y * sy, z];
    }, t => {
      const [x, y] = edge(t);
      // Close enough to the triangle's own row to leave no gap, whichever way the two cross.
      return beside(frame, x * sx, y * sy) > tight * 0.3 ? { order: row, b: 1, a: tight } : null;
    }, tight * pen.s.scale);
  }

  // The light around it, which gets thinner further out.
  const reach = 0.1, many = pen.fine ? 720 : 300;
  for (let i = 0; i < many; i++) {
    const [u, v] = pen.s.even(i), [x, y, nx, ny] = edge(u), far = 0.006 + reach * v ** 1.25;
    pen.dot(HALO, [x + nx * far, y + ny * far, -0.005], { order: row, a: far / (reach + 0.01) });
  }
}

/** For its shadow: how round its corners are, and which way the slanted sides of the triangle face. */
const ROUND = 0.044, SLOPE = unit([HALF, LONG, 0]);
const f = (x: number) => x.toFixed(4);

let clock = 0;

function pose({ seat, time, dt, tug, lit, busy, sway }: Held): void {
  clock += dt * mix(0.5, 1, busy);
  const beat = Math.sin(clock * 3.4);
  icon.put(0, 0, 0, 1 + 0.02 * lit * beat, 0.36 * sway * Math.sin(time * 0.52 + 0.6) + tug * 0.8, (0.1 + 0.09 * Math.sin(time * 0.37)) * sway, 0.02 * Math.sin(time * 0.7)).inside(seat);
  icon.look(1, clock);
}

export const video: Shape = {
  rows: [from, reserve(0)],
  wide: 0.54,
  close: 1.9,
  draw,
  pose,
  glsl: /* glsl */ `
  if (kind == ${GLOW}) {
    // Without the light there is only the triangle, and a hint of the rest. With it, the dots are so large that they touch.
    if (a > 0.) weight = mix(.32, .64 * a * length(row(k).xyz) / GRAIN, lit);
    accent = 1.;
  } else if (kind == ${HALO}) {
    float beat = row(k + 3).y * 3.4, wave = .5 + .5 * sin(beat - a * 7.);
    weight = lit * pow(1. - a, 1.4) * (.55 + 1.15 * wave);
    accent = 1.;
  }`,
  shadow: /* glsl */ `
  // The light shines through the triangle.
  vec2 p = hit(${icon.row}), corner = abs(p) - vec2(${f(WIDE / 2 - ROUND)}, ${f(HIGH / 2 - ROUND)});
  float far = length(max(corner, 0.)) + min(max(corner.x, corner.y), 0.) - ${f(ROUND)};
  float play = max(${f(PLAY[0][0])} - p.x, dot(vec2(p.x - ${f(PLAY[1][0])}, abs(p.y)), vec2(${f(SLOPE[0])}, ${f(SLOPE[1])})));
  dark = smoothstep(.004, -.004, max(far, -play));`,
};
