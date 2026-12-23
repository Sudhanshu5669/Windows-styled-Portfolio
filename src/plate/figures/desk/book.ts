import { clamp, smooth } from '../../maths';
import { seeded, type DotOptions } from '../../stipple';
import { ADVANCE, glyph } from '../monitor/font';
import { LIT, PAGE, PLAIN } from './parts';
import { GAP, numbers, Piece, reserve, type Pen } from './pieces';
import { ARRIVED, type Now, type Thing } from './thing';

// The Shadow Of Elysium, open somewhere in the middle. Scrolling turns its pages, down the page or back up.

/** One page. */
const WIDE = 0.25, HIGH = 0.33;
/** How far the pages bulge, from the middle of the book to their edge. The shader does the same with the one that turns. */
const BULGE = 0.03;
const bulge = (u: number) => BULGE * Math.sin(Math.PI * Math.pow(u, 0.55));

const piece = new Piece(), turning = reserve(1);

/** Puts a dot on a page: how far it is from the middle of the book, and how high. */
type Put = (s: number, y: number, o?: DotOptions, lit?: boolean) => void;

/** Everything on a page: its edge, and what is printed on it. */
function print(pen: Pen, right: boolean, put: Put): void {
  const across = Math.round(WIDE / GAP), up = Math.round(HIGH / GAP), k = pen.s.scale;
  for (let i = 0; i < across * k; i++) for (const y of [HIGH / 2, -HIGH / 2]) put(((i + 0.5) / (across * k)) * WIDE, y);
  for (let i = 0; i < up * k; i++) put(WIDE, ((i + 0.5) / (up * k) - 0.5) * HIGH);

  // From the left margin of the page, so that both sides read the same way.
  const inner = 0.03, wide = WIDE - inner - 0.024, from = (x: number) => (right ? inner + x : WIDE - 0.024 - x);
  const random = seeded(right ? 5 : 11);
  let line = 0;
  if (right) {
    const words = 'Elysium', size = 0.0034, start = (wide - (words.length * ADVANCE - 1) * size) / 2;
    [...words].forEach((character, i) => {
      const middle = start + (i * ADVANCE + 2) * size;
      for (const [dx, dy] of glyph(character)) put(from(middle + dx * size), 0.128 + dy * size, { tone: 0.9 }, true);
    });
    line = 2;
  } else {
    // A sun, and the shadow in front of it.
    const x = wide / 2, y = 0.083, radius = 0.042;
    for (let i = 0; i < 260 * k; i++) {
      const [a, b] = pen.s.even(i), dx = (a * 2 - 1) * radius, dy = (b * 2 - 1) * radius;
      if (Math.hypot(dx, dy) > radius || Math.hypot(dx - 0.018, dy - 0.012) < radius * 0.92) continue;
      put(from(x + dx), y + dy, {}, true);
    }
    const ring = Math.round(((2 * Math.PI * radius * 0.92) / GAP) * k);
    for (let i = 0; i < ring; i++) {
      const angle = (i / ring) * 2 * Math.PI;
      put(from(x + 0.018 + radius * 0.92 * Math.sin(angle)), y + 0.012 + radius * 0.92 * Math.cos(angle));
    }
    line = 5;
  }
  for (; line < 12; line++) {
    const y = 0.138 - line * 0.0248, opens = line === (right ? 7 : 9), ends = line === (right ? 6 : 8) || line === 11;
    const to = ends ? wide * (0.45 + 0.3 * random()) : wide;
    for (let x = opens ? 0.022 : 0; x < to;) {
      const word = Math.min(to - x, 0.012 + 0.03 * random()), dots = Math.max(2, Math.round((word / 0.0058) * k));
      for (let i = 0; i < dots; i++) put(from(x + ((i + 0.5) / dots) * word), y, { tone: 0.62 });
      x += word + 0.0095;
    }
  }
}

function draw(pen: Pen): void {
  const { row } = piece;
  for (const right of [false, true]) {
    const side = right ? 1 : -1;
    // The page that lies there, and the one that turns. While that one lies still, nobody can tell them apart.
    print(pen, right, (s, y, o, lit) => {
      pen.dot(lit ? LIT : PLAIN, [side * s, y, bulge(s / WIDE)], { ...o, order: row, a: (side * s) / WIDE });
    });
    print(pen, right, (s, y, o, lit) => pen.dot(PAGE, [s, y, lit ? 1 : 0], { ...o, order: row, b: side }, [side * s, y, 0]));
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < 12; j++) {
        const s = ((i + 0.5) / 9) * (WIDE - 0.008), y = ((j + 0.5) / 12 - 0.5) * (HIGH - 0.012);
        pen.dot(PLAIN, [side * s, y, bulge(s / WIDE) - 0.011], { order: row, tone: 0.02, hide: 0.042 });
        if (right) pen.dot(PAGE, [s, y, 0], { order: row, b: 0, tone: 0.02, hide: 0.042 });
      }
    }
    // The pages below, and the cover.
    for (let k = 1; k <= 2; k++) {
      const x = WIDE + 0.0035 * k, y = HIGH / 2, z = -0.009 * k;
      pen.path(PLAIN, [[side * 0.01, -y, z + 0.008], [side * x, -y, z], [side * x, y, z]], { order: row, tone: 0.55 }, GAP * 1.6);
    }
    const x = WIDE + 0.026, y = HIGH / 2 + 0.013, z = -0.024;
    // Nobody sees its upper edge, except at the corners.
    pen.path(LIT, [[side * (WIDE + 0.006), y, z], [side * x, y, z], [side * x, -y, z], [0, -y, z]], { order: row });
    pen.path(LIT, [[0, -y, -0.034], [side * x, -y, -0.034], [side * x, y, -0.034]], { order: row }, GAP * 1.8);
  }
  pen.line(PLAIN, t => [0, (t - 0.5) * HIGH, 0.005], { order: row, tone: 0.8 }, GAP * 1.4);
  // A ribbon, so that nobody loses their place.
  pen.line(LIT, t => [0.012 + 0.01 * Math.sin(t * 5), -HIGH / 2 - 0.075 * t, 0.012 - 0.03 * t], { order: row });
  pen.line(LIT, t => [0.0165 + 0.01 * Math.sin(t * 5), -HIGH / 2 - 0.075 * t, 0.012 - 0.03 * t], { order: row });
}

/** How many pages have been turned since the dots came here, and how fast. A whole number means that they all lie flat. */
let pages = 0, speed = 0, start = 0;

function pose({ seat, time, since, dt, tug, scrolled }: Now): void {
  const yaw = 0.16 * Math.sin(time * 0.43) + tug * 0.5, roll = 0.05 + 0.02 * Math.sin(time * 0.35);
  piece.put(0, 0, 0, 1, yaw, -0.72 + 0.05 * Math.sin(time * 0.6), roll).inside(seat).look(1);

  const goal = time * 0.15 + scrolled * 1.1;
  if (since < ARRIVED) {
    start = goal;
    pages = 0;
  }
  const before = pages;
  pages += (goal - start - pages) * (1 - Math.exp(-dt * 5));
  speed += (clamp((pages - before) / (dt || 1), -1, 1) - speed) * (1 - Math.exp(-dt * 6));
  const turned = pages - Math.floor(pages), angle = Math.PI * smooth(0.3, 0.98, turned);
  // Paper lags behind the hand that turns it. And while it lies flat, it's just one of the other pages.
  const flat = Math.min(angle, Math.PI - angle) < 0.01;
  numbers.set([angle, -1.5 * Math.sin(angle) * clamp(speed * 5, -1, 1), flat ? 0 : 1, 0], turning * 4);
}

export const book: Thing = { wide: [0.62, 0.62], draw, pose };
export const BOOK = { row: piece.row, turning, wide: WIDE, bulge: BULGE };
