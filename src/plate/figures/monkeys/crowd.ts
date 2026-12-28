import { FULL_SIZE, Stipple, type Vec3 } from '../../stipple';
import { drawMonkey, HEAD_AT } from './monkey';
import { BODY, EYE as EYES, HEAD, KEY, LETTER, OUTLINE, STILL, TEXT, WORDS } from './parts';
import { Sketch, type Dot } from './sketch';
import { ASIDE, EYE, HORIZON, ROWS, sizeOf, SPACING, YAW } from './space';
import { MOST } from './texts';
import { drawTypewriter } from './typewriter';

// Puts the monkeys down, row by row.

/** Half of the widest window, in the units of the drawing. Its box is at least 17vw high (site.css), and 2.3 of them are as high as that. */
export const WIDEST = 1.15 / 0.17;
/** The rows that are drawn as monkeys. Behind them, a monkey is only a dot. */
export const DRAWN = 16;
/** Rows close enough for you to read what is on a page, and those where you can see letters jump out of a typewriter. */
const READABLE = 2, JUMPING = 4;

/** Dots for the word and the sentence in the air, and at least this many for the far end of the hall. */
const AIR = 400, FAR = 600;

/** The lowest places in a row that you ever see. The rest is behind the monkeys in front of it. */
const lowest = (row: number) => (row < 2 ? 0 : row === 2 ? 0.2 : row === 3 ? 0.34 : 0.42);

/** Everything in one row that looks the same for each of its monkeys. */
export function sketchOf(row: number, scale: number): Dot[] {
  const s = new Sketch(sizeOf(row), scale), low = lowest(row);
  drawMonkey(s);
  drawTypewriter(s);
  // Three letters are on their way at any time, and none of them has more than 18 dots.
  if (row < JUMPING) for (let i = 0; i < 3; i++) for (let k = 0; k < 18; k++) s.dot(LETTER, [0, 0.8, 0.2], { store: [i / 20, k / 10, 0] });
  if (row < READABLE) MOST.forEach((dots, i) => { for (let k = 0; k < dots; k++) s.dot(TEXT, [0, 0.9, 0], { store: [i / 20, k / 10, 0] }); });
  return s.dots.filter(({ part, p }) => (part !== STILL && part !== BODY && part !== KEY) || p[1] >= low);
}

/** Someone's place: the row, and how many places from the middle. */
export interface Seat {
  row: number;
  slot: number;
}

/** How far to the side a monkey is, in the first row's distances. Every other row is moved by half a place. */
const placeOf = ({ row, slot }: Seat) => (slot + (row % 2) / 2) * SPACING + ASIDE;

/** How close to the middle of the picture a monkey gets while its row goes by, up to where the next one takes its place. */
export function reach({ row, slot }: Seat): number {
  return Math.max(0, Math.min(Math.abs(placeOf({ row, slot })), Math.abs(placeOf({ row, slot: slot - 1 }))) - 0.6) * sizeOf(row);
}

/** All of them that you can see in a window of any size, from the middle outwards. */
export const SEATS: readonly Seat[] = Array.from({ length: DRAWN }, (_, row) => {
  const far = Math.ceil(WIDEST / sizeOf(row) / SPACING) + 2;
  return Array.from({ length: 2 * far + 1 }, (_, i) => ({ row, slot: i - far })).filter(seat => reach(seat) < WIDEST);
}).flat().sort((a, b) => reach(a) - reach(b));

/** Every drawing has this many dots at hand, which can also be fewer (see stipple.ts). They draw as many monkeys as they can, from the middle outwards. */
function share(sketches: readonly Dot[][], scale: number): Set<Seat> {
  const shared = new Set<Seat>(), aside = (seat: Seat) => Math.abs(placeOf(seat)) * sizeOf(seat.row);
  let left = Math.round(FULL_SIZE * scale) - AIR - FAR;
  for (const seat of [...SEATS].sort((a, b) => aside(a) - aside(b) || a.row - b.row)) {
    left -= sketches[seat.row].length;
    if (left < 0) break;
    shared.add(seat);
  }
  return shared;
}

/** Everything there is to know before the first dot. Both halves of the crowd need it, one right after the other. */
let planned: { scale: number; sketches: Dot[][]; shared: Set<Seat> } | null = null;
function plan(scale: number) {
  if (planned?.scale !== scale) {
    const sketches = Array.from({ length: DRAWN }, (_, row) => sketchOf(row, scale));
    planned = { scale, sketches, shared: share(sketches, scale) };
  }
  return planned;
}

/** Monkeys at the far end of the hall are a few dots each, or a single one. The rows are as dense as they are close together. */
function* farAway(s: Stipple, dots: number, wide: number) {
  const near = sizeOf(DRAWN), end = sizeOf(ROWS);
  for (let row = DRAWN, i = 0; row < ROWS; row++) {
    const upTo = Math.round((dots * (near - sizeOf(row + 1))) / (near - end)), places = wide / sizeOf(row) / SPACING;
    for (; i < upTo; i++) {
      const [u, v] = s.even(i), seat = { row, slot: Math.round((u * 2 - 1) * places) }, angle = v * 2 * Math.PI;
      yield { seat, x: placeOf(seat) * sizeOf(row), store: [Math.sin(angle), Math.cos(angle), 0] as Vec3 };
    }
  }
}

const farDot = (s: Stipple, { row, slot }: Seat, at: Vec3, store: Vec3) => s.dot(OUTLINE, at, { store, order: row, a: slot / 1000, b: 0, tone: 0.9, hide: 0.1 });

/** For the dots that all drawings share. */
export function layMiddle(s: Stipple): void {
  const { sketches, shared } = plan(s.scale);
  for (let i = 0; i < AIR; i++) s.dot(WORDS, [0, 0, 0], { store: [i / 200, 0, 0], order: 0, a: 0, tone: 1, hide: 0.08 });
  for (const seat of shared) {
    const size = sizeOf(seat.row), middle = placeOf(seat);
    for (const { part, p, store = p, ...rest } of sketches[seat.row]) {
      // Where it turns up in the picture. Roughly, but that's enough to sort by.
      const [x, y, z] = part === HEAD || part === EYES || part === OUTLINE ? HEAD_AT : p;
      s.dot(part, [(middle + x * Math.cos(YAW) + z * Math.sin(YAW)) * size, HORIZON - (EYE - y) * size, 0], { ...rest, store, order: seat.row, a: seat.slot / 1000 });
    }
  }
  for (const { seat, x, store } of farAway(s, s.left, 1.6)) farDot(s, seat, [x, HORIZON - (EYE - HEAD_AT[1]) * sizeOf(seat.row), 0], store);
}

/** For everybody else. They come in order, from the middle outwards, because only those that fit into the window get drawn. */
export function laySides(s: Stipple): void {
  const { sketches, shared } = plan(s.scale), seats = SEATS.filter(seat => !shared.has(seat));
  const rows = sketches.map((dots, row) => {
    const one = new Stipple(dots.length, 7, s.scale);
    for (const { part, p, ...rest } of dots) one.dot(part, p, { ...rest, order: row });
    return one;
  });
  const need = seats.reduce((sum, { row }) => sum + sketches[row].length, 0);
  const far = [...farAway(s, Math.max(0, s.count - need), WIDEST)].map(dot => ({ ...dot, x: Math.max(0, Math.abs(dot.x) - 0.1) })).sort((a, b) => a.x - b.x);
  let next = 0;
  const farUpTo = (x: number) => { for (; next < far.length && far[next].x <= x; next++) farDot(s, far[next].seat, [far[next].x, 0, 0], far[next].store); };
  for (const seat of seats) {
    farUpTo(reach(seat));
    s.repeat(rows[seat.row], seat.row, seat.slot / 1000, reach(seat));
  }
  farUpTo(Infinity);
  planned = null;
}

/** How many dots everybody else needs in a full-size drawing, without the far end. */
export function need(scale: number): number {
  const { sketches, shared } = plan(scale);
  return SEATS.filter(seat => !shared.has(seat)).reduce((sum, { row }) => sum + sketches[row].length, 0);
}
