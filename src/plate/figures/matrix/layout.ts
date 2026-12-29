import { mix } from '../../maths';
import { FULL_SIZE, Stipple, type Vec3 } from '../../stipple';
import { WIDEST } from '../closing';
import { DEEP, HIGH, LANE, WIDE } from './city';
import { dress } from './outfit';
import { CELL, DOTS, DROP, FAR, FOUR, HANGING, HIDING, LINE, LONGEST, NAME, NOTHING, ROWS, SIDE, SIDE_ROWS, STREET, STREETS } from './parts';
import { MOST_DOTS } from '../monitor/font';

// Puts all the dots down. They only know which symbol of which column they are on, or where on a house. Which column and which house that
// is depends on where the camera is, so there are never more of them than fit into the picture.

/** They get this many of the dots that all drawings share. The rest of those are symbols in the middle of the picture. */
export const RUNNER = 5400;
/** Numbers are stored divided by this, because there is no room for more than 3 (see RANGE in stipple.ts). */
export const PER = 20;

/** Dots that nobody ever sees, up to where there have to be this many left. */
const rest = (s: Stipple, left = 0) => { while (s.left > left) s.dot(NOTHING, [99, 0, 0], { store: [0, 0, 0] }); };

/** From the middle outwards: 0, 1, -1, 2, -2 and so on. */
const outwards = (i: number) => (i % 2 ? (i + 1) / 2 : -i / 2);

/** One column of symbols: a dot for each of theirs, and two that hide what is behind a wall. */
const EACH = ROWS * (DOTS + HIDING);
function drawColumn(s: Stipple, column: number, x: (row: number) => Vec3): void {
  for (let row = 0; row < ROWS; row++) {
    for (let k = 0; k < DOTS + HIDING; k++) s.dot(CELL, x(row), { store: [k / PER, row / PER, 0], a: column / 1000, hide: k < DOTS ? 0 : 0.1 });
  }
}
/** How many columns are made of the dots that all drawings share. */
const inMiddle = (count: number, scale: number) => Math.floor((count - Math.round(RUNNER * scale)) / EACH);

/** For the dots that all drawings share. */
export function layMiddle(s: Stipple): void {
  const columns = inMiddle(s.count, s.scale);
  dress(s);
  rest(s, s.count - Math.round(RUNNER * s.scale));
  for (let i = 0; i < columns; i++) drawColumn(s, outwards(i), row => [(outwards(i) + 0.5) * WIDE, 1.1 - row * HIGH, 0]);
  rest(s);
}

// --- Everything else ---

/** The side of a house that we see. */
function drawSide(s: Stipple): void {
  for (let row = 0; row < SIDE_ROWS; row++) {
    for (let deep = 0; deep < DEEP; deep++) {
      for (let k = 0; k < DOTS + HIDING; k++) s.dot(SIDE, [0, 0, 0], { store: [k / PER, row / PER, deep / PER], hide: k < DOTS ? 0 : 0.1 });
    }
  }
}

/** Dots of a letter on a sign, and after those the ones of what it stands on: a rail, and a post under every third of them. Nothing shines through it. */
export const RAIL = 6, POST = 6;
function drawSign(s: Stipple): void {
  for (let letter = 0; letter < LONGEST; letter++) {
    for (let k = 0; k < MOST_DOTS; k++) for (let four = 0; four < FOUR; four++) s.dot(NAME, [0, 0, 0], { store: [k / PER, four / PER, letter / PER] });
    for (let k = 0; k < RAIL + POST; k++) s.dot(NAME, [0, 0, 0], { store: [(MOST_DOTS + k) / PER, 0, letter / PER] });
    for (let k = 0; k < HIDING; k++) s.dot(NAME, [0, 0, 0], { store: [k / PER, 0, letter / PER], hide: 0.13 });
  }
}

/** A roof, and what stands on it. How far along a dot is, is a share of how wide the house is. */
function drawRoof(s: Stipple): void {
  const BACK = -DEEP * WIDE, LONG = 2.3;
  const along = (z: number, y: number, tone: number, gap: number) => s.line(LINE, gap, t => [t * LONG, y, z], t => ({ a: t, store: [0, y, z], tone }));
  along(0, 0, 1, 0.0085);
  along(0, -0.022, 0.55, 0.013);
  along(BACK, 0, 0.5, 0.014);
  for (const a of [0, 1]) s.line(LINE, 0.011, t => [0, 0, BACK * t], t => ({ a, store: [0, 0, BACK * t], tone: 0.7 }));
  // Gravel.
  for (let i = 0; i < 110; i++) {
    const [a, b] = s.even(i);
    s.dot(LINE, [0, 0, 0], { a, store: [0, 0.002, BACK * (0.06 + 0.9 * b)], tone: 0.5 });
  }
  // What you would see through the roof if it weren't there.
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i <= 30; i++) s.dot(LINE, [0, 0, 0], { a: i / 30, store: [0, -0.06 - row * 0.08, BACK], hide: 0.12 });
    for (let i = 0; i < DEEP; i++) for (const a of [0, 1]) s.dot(LINE, [0, 0, 0], { a, store: [0, -0.06 - row * 0.08, -(i + 0.5) * WIDE], hide: 0.11 });
  }
  drawTank(s);
  drawHut(s);
  drawMast(s);
}

/** What stands at the back of a roof. A house only has one kind of these. */
const TANK = 1, HUT = 2, MAST = 3;
/** Draws one, at a share of the way along the roof. */
const prop = (s: Stipple, kind: number, a: number, x: number, z: number) => {
  const b = kind / PER, at = (p: Vec3): Vec3 => [p[0] + x, p[1], p[2] + z];
  return {
    line: (from: Vec3, to: Vec3, tone = 0.7, gap = 0.012) => s.line(LINE, gap, t => [mix(from[0], to[0], t), mix(from[1], to[1], t), mix(from[2], to[2], t)], t => ({ a, b, tone, store: at([mix(from[0], to[0], t), mix(from[1], to[1], t), mix(from[2], to[2], t)]) })),
    ring: (y: number, r: number, tone = 0.7) => s.line(LINE, 0.012, t => [Math.cos(t * 2 * Math.PI) * r, y, Math.sin(t * 2 * Math.PI) * r], t => ({ a, b, tone, store: at([Math.cos(t * 2 * Math.PI) * r, y, Math.sin(t * 2 * Math.PI) * r]) })),
    hide: (p: Vec3, much: number) => s.dot(LINE, [0, 0, 0], { a, b, hide: much, store: at(p) }),
  };
};

/** A water tank on legs. */
function drawTank(s: Stipple): void {
  const { line, ring, hide } = prop(s, TANK, 0.84, 0, -0.98), R = 0.125, LOW = 0.21, TOP = 0.47;
  for (const x of [-1, 1]) for (const z of [-1, 1]) line([x * R * 0.9, 0, z * R * 0.7], [x * R * 0.72, LOW, z * R * 0.6]);
  line([-R * 0.9, 0, R * 0.7], [R * 0.72, LOW, R * 0.6], 0.5);
  line([R * 0.9, 0, R * 0.7], [-R * 0.72, LOW, R * 0.6], 0.5);
  for (const [y, r] of [[LOW, R], [mix(LOW, TOP, 0.33), R], [mix(LOW, TOP, 0.66), R], [TOP, R * 1.06]]) ring(y, r);
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * 2 * Math.PI, x = Math.cos(angle) * R, z = Math.sin(angle) * R;
    line([x, LOW, z], [x, TOP, z], 0.5, 0.016);
    if (i % 2) line([x * 1.06, TOP, z * 1.06], [0, TOP + 0.1, 0], 0.6);
  }
  for (let i = 0; i < 7; i++) for (let row = 0; row < 5; row++) hide([(i / 3 - 1) * R * 0.72, mix(LOW + 0.045, TOP - 0.03, row / 4), 0], 0.09);
  for (let i = 0; i < 3; i++) hide([(i - 1) * 0.045, TOP + 0.02, 0], 0.07);
}

/** Where the stairs come up, with a door. */
function drawHut(s: Stipple): void {
  const { line, hide } = prop(s, HUT, 0.14, 0, -0.98), W = 0.17, H = 0.33, D = 0.13;
  for (const z of [-D, D]) {
    line([-W, H, z], [W, H, z]);
    for (const x of [-W, W]) line([x, 0, z], [x, H, z]);
  }
  for (const x of [-W, W]) line([x, H, -D], [x, H, D]);
  line([-0.05, 0, D], [-0.05, 0.22, D]);
  line([-0.05, 0.22, D], [0.07, 0.22, D]);
  line([0.07, 0.22, D], [0.07, 0, D]);
  for (let row = 0; row < 4; row++) for (let i = 0; i < 5; i++) for (const z of [-D, D]) hide([mix(-W + 0.045, W - 0.045, i / 4), mix(0.045, H - 0.045, row / 3), z], 0.1);
}

/** An aerial. */
function drawMast(s: Stipple): void {
  const { line } = prop(s, MAST, 0.12, 0, -0.95), H = 0.62;
  line([0, 0, 0], [0, H, 0], 0.8);
  for (const [y, w] of [[0.6, 0.05], [0.55, 0.075], [0.5, 0.1], [0.45, 0.125]]) line([-w, y, 0], [w, y, 0], 0.8);
  line([0, 0.36, 0], [-0.13, 0, 0.05], 0.4, 0.016);
  line([0, 0.36, 0], [0.13, 0, 0.05], 0.4, 0.016);
}

/** One column of a street further back: windows, what is behind them, and the outline of its house. */
export const FAR_ROWS = 14, FAR_TOP = 4, FAR_EDGE = 20;
function drawFar(s: Stipple): void {
  for (let k = 0; k < FAR_ROWS * 2 + FAR_TOP + FAR_EDGE; k++) s.dot(FAR, [0, 0, 0], { store: [k / PER, 0, 0], hide: k >= FAR_ROWS && k < FAR_ROWS * 2 ? 0.16 : 0 });
}

/** A few symbols on top of each other. */
const TOGETHER = 3;
function drawDrop(s: Stipple): void {
  for (let i = 0; i < TOGETHER; i++) for (let k = 0; k < DOTS; k++) s.dot(DROP, [0, 0, 0], { store: [k / PER, i / PER, 0] });
}

/** Something that is put down many times: how many dots that is each time, and how far from the middle of the picture it can turn up. */
interface Piece {
  dots: number;
  x: number;
  put(s: Stipple): void;
}

/** How many columns there are on each side of the middle, in a window that is this wide on either side. From straight ahead that's more than you see, but from the side you see more. */
export const columnsFor = (half: number) => Math.floor(half * 10 + 26);
/** The other way round: how wide a window has to be before it needs this column. Everything that is less than SPARE outside of it gets drawn (see engine.ts). */
const SPARE = 0.3, neededAt = (column: number) => Math.max(0, (Math.abs(column) - 26.5) / 10 + SPARE);

/** How wide a window has to be before it shows this many houses of the street, counted from the first one. From the side you see more of them. */
export const SHOWS = [0, 0, 0, 0, 2, 3.4, 5];

/** All of it, from the middle outwards, except for the first few columns. */
function pieces(scale: number, columns: number): Piece[] {
  const all: Piece[] = [];
  const many = (draw: (s: Stipple) => void, times: number, x: (i: number) => number, order: (i: number) => number, a?: (i: number) => number) => {
    const one = new Stipple(6000, 7, scale);
    draw(one);
    for (let i = 0; i < times; i++) all.push({ dots: one.count - one.left, x: x(i), put: s => s.repeat(one, x(i), order(i), a?.(i)) });
  };
  for (const draw of [drawSide, drawSign, drawRoof]) many(draw, STREET, i => SHOWS[i] && SHOWS[i] + SPARE, i => i);
  many(drawDrop, HANGING, () => 0, () => 0, i => i / 1000);
  STREETS.forEach(({ z, wide, most }, street) => many(drawFar, 2 * most + 1, i => Math.abs(outwards(i)) * wide * (8 / (8 + LANE - z)), () => street, i => outwards(i) / 1000));
  many(s => drawColumn(s, 0, () => [0, 0, 0]), 2 * columnsFor(WIDEST) + 1 - columns, i => neededAt(outwards(columns + i)), () => 0, i => outwards(columns + i) / 1000);
  return all.sort((a, b) => a.x - b.x);
}

/** How many dots all of that is, next to the ones that all drawings share. */
export const need = (count: number, scale: number) => pieces(scale, inMiddle(count, scale)).reduce((sum, { dots }) => sum + dots, 0);

/** For everything else. It comes in order, because only what fits into the window gets drawn. A phone doesn't have room for all of it. */
export function laySides(s: Stipple): void {
  for (const piece of pieces(s.scale, inMiddle(Math.round(FULL_SIZE * s.scale), s.scale))) {
    if (piece.dots > s.left) break;
    piece.put(s);
  }
  rest(s);
}

