import { clamp, mix, smooth } from '../../maths';
import type { Vec3 } from '../../stipple';
import { HALF, LEG, makeClaude } from '../desk/agent';
import { LIT, PLAIN } from '../desk/parts';
import { GAP, numbers, Piece, reserve, rounded, type Pen } from '../desk/pieces';
import { ADVANCE } from '../monitor/font';
import { CHALK, STICK } from './parts';
import type { Held, Shape } from './shape';

// devstory: Claude at a blackboard. It's the same Claude that chats in the margins of the other pages.

const from = reserve(0);

/** What is taught: a fact, the reason for it, and an exercise. */
export const LESSONS: readonly (readonly string[])[] = [
  ['0.1 + 0.2', 'is not 0.3'],
  ['why? 0.1 has', 'no end in', 'binary'],
  ['your turn:', '0.5 + 0.25', 'is 0.75. why?'],
];

const BOARD = { wide: 0.45, high: 0.285, x: -0.11, y: 0.06 };
/** How large a dot of the font is on the board, where a line starts, and how far it is to the next one. */
const LETTER = 0.0045, START = -0.196, LINE = 0.071;
/** Where Claude stands, how large, and where the ground is. */
const GROUND = -0.225, SIZE = 0.86, SPOT = { x: 0.2, z: 0.07 };

const board = new Piece(), claude = makeClaude(), stick = reserve(2);

/** Every letter of a lesson: where it is on the board. */
const LETTERS = LESSONS.map(lines => lines.flatMap((words, line) => [...words].flatMap((letter, i) => (
  letter === ' ' ? [] : [{ letter, x: START + (i * ADVANCE + 2) * LETTER, y: ((lines.length - 1) / 2 - line) * LINE }]
))));

function draw(pen: Pen): void {
  const at = pen.at(BOARD.x, BOARD.y), { row } = board, { wide, high } = BOARD, o = { order: row };
  for (const [less, gap] of [[0, GAP], [0.026, GAP * 1.15]]) {
    const edge = rounded(wide - less, high - less, less ? 0.004 : 0.01);
    at.line(LIT, t => {
      const [x, y] = edge(t);
      return [x, y, 0];
    }, o, gap);
  }
  at.cover(row, wide, high, 0.01, -0.003);
  // A shelf with a piece of chalk and a sponge on it.
  const shelf = -high / 2 - 0.004;
  for (const [y, z] of [[shelf, 0.03], [shelf - 0.009, 0.03]]) at.path(LIT, [[-0.15, y, z], [0.13, y, z]], o);
  at.path(PLAIN, [[-0.1, shelf + 0.006, 0.02], [-0.076, shelf + 0.006, 0.02]], o, GAP * 0.6);
  const sponge = rounded(0.042, 0.015, 0.004);
  at.line(LIT, t => {
    const [x, y] = sponge(t);
    return [x - 0.03, shelf + 0.011 + y, 0.02];
  }, o, GAP * 0.9);
  // It stands on three legs, and two of them meet above it.
  const foot = GROUND - BOARD.y;
  for (const side of [-1, 1]) {
    for (const x of [0, 0.0055]) {
      at.path(LIT, [[side * (0.142 + x), shelf - 0.012, -0.004], [side * (0.172 + x), foot, 0.025]], o);
      at.path(LIT, [[side * (0.052 + x), high / 2 + 0.003, -0.01], [side * (0.044 + x), high / 2 + 0.026, -0.012]], o);
    }
  }
  at.path(LIT, [[-0.05, high / 2 + 0.027, -0.012], [0.05, high / 2 + 0.027, -0.012]], o);
  at.path(LIT, [[0, -high / 2 - 0.016, -0.075], [0, foot + 0.03, -0.12]], { ...o, tone: 0.7 });

  LETTERS.forEach((letters, lesson) => {
    letters.forEach(({ letter, x, y }, i) => {
      at.text(CHALK, letter, x - 2 * LETTER, y, 0.002 + lesson * 0.05, LETTER, { order: row, a: (i + 1) / letters.length });
    });
  });

  claude.draw(pen.at(SPOT.x, GROUND + (HALF + LEG) * SIZE), [0, 0, 0], 1.45);
  for (let i = 0, n = 52; i < n; i++) pen.dot(STICK, [0, 0, 0], { order: stick, a: (i + 0.5) / n }, [0.06, 0.02, 0]);
}

/** Seconds for a letter, for explaining what it says, and for wiping the board. */
const WRITES = 0.105, EXPLAINS = 2.6, WIPES = 0.45;
const LONG = LETTERS.map(letters => letters.length * WRITES + EXPLAINS + WIPES);
const ROUND = LONG.reduce((a, b) => a + b, 0);
/** Starts when the first lesson is on the board. */
let clock = LETTERS[0].length * WRITES + 0.6;
let looks = 0, tickled = 0;

function pose({ seat, size, time, dt, tug, busy, pointer }: Held): void {
  clock = (clock + dt * mix(0.6, 1.25, busy)) % ROUND;
  let into = clock, lesson = 0;
  while (into >= LONG[lesson]) into -= LONG[lesson++];
  const letters = LETTERS[lesson], writing = into / (letters.length * WRITES), after = into - letters.length * WRITES;
  const wiped = smooth(0, 1, (after - EXPLAINS) / WIPES), turned = smooth(0, 0.03, writing) * (1 - smooth(0, 0.35, after)) + (wiped > 0 ? 1 - smooth(0.7, 1, wiped) : 0);
  const explains = smooth(0.1, 0.4, after) * (1 - smooth(EXPLAINS - 0.25, EXPLAINS, after));

  board.put(BOARD.x, BOARD.y, 0, 1, 0.07 * Math.sin(time * 0.4) + tug * 0.4, -0.05).inside(seat);
  board.look(1, lesson, Math.min(writing, 1), mix(-0.24, 0.24, wiped));

  // It looks at what it's writing, and then at you. Whoever touches it with the pointer tickles it.
  const { body } = claude, y = GROUND + (HALF + LEG) * SIZE;
  let touched = 0;
  if (pointer) {
    const [px, py] = seat.find(SPOT.x, y, SPOT.z);
    touched = 1 - smooth(0.09, 0.14, Math.hypot(pointer.x - px, pointer.y - py) / (size * SIZE));
  }
  looks += (turned - looks) * (1 - Math.exp(-dt * 9));
  tickled += (touched - tickled) * (1 - Math.exp(-dt * 7));
  const glad = Math.max(tickled, smooth(1.5, 1.8, after) * (1 - smooth(2.3, 2.6, after)));
  const talks = explains * (1 - glad) * smooth(1.6, 1.4, after) * (0.3 + 0.7 * Math.abs(Math.sin(clock * 10.5)));
  const hop = glad * 0.035 * Math.abs(Math.sin(clock * 7.5)), breath = Math.sin(time * 2.1), tall = 1 + 0.018 * breath + 1.2 * hop;
  body.put(
    SPOT.x, y + (hop + (tall - 1) * HALF) * SIZE, SPOT.z, SIZE,
    mix(-0.16, -0.62, looks) + 0.03 * breath, 0.12, 0.025 * Math.sin(time * 1.3) + explains * 0.05 * Math.sin(clock * 3.1) + tug * 0.3, tall,
  ).inside(seat).look(1);
  const blink = smooth(0.09, 0, Math.abs((time % 3.7) - 1.8));
  claude.look(-0.9 * looks, 0.75 * looks, 1 - 0.88 * Math.max(blink, glad * 0.75), Math.max(talks, glad * 0.8));

  // The stick points at the letter that is just being written, and then at the last one.
  const now = clamp(writing, 0, 1) * letters.length, i = Math.min(Math.floor(now), letters.length - 1), last = letters[i], ahead = letters[Math.min(i + 1, letters.length - 1)];
  const u = smooth(0.4, 1, now - i), x = mix(last.x, ahead.x, u) + 0.004, line = mix(last.y, ahead.y, u);
  const rests = Math.max(1 - looks, 0), size_ = size * SIZE;
  const high = mix(0.02 + 0.25 * line, 0.055, rests) + 0.01 * explains * Math.sin(clock * 9);
  claude.arm(-1, size_, 1, 1, mix(0.05, 0.045, rests), high, 0.05);
  const wave = Math.max(explains * 0.8, glad), swing = 0.012 * wave * Math.sin(clock * 9 + 1);
  claude.arm(1, size_, 1, wave, mix(0.036, 0.05, wave), mix(-0.085, 0.05, wave) + swing + 0.004 * breath, 0.046);
  for (const side of [-1, 1]) claude.leg(side, size_, 1, seat.find(SPOT.x + side * 0.05 * SIZE, GROUND + (0.006 + hop * 0.75) * SIZE, SPOT.z + 0.004));

  const hand = (claude.limbs[0] + 2) * 4, wipe = mix(-0.2, 0.2, wiped);
  const goal = wiped > 0 ? board.find(wipe, 0.09 * Math.sin(wiped * 14), 0.006) : board.find(x, line, 0.006);
  // While Claude explains, it holds the stick up.
  const idle: Vec3 = [numbers[hand] + (0.012 + 0.012 * Math.sin(clock * 9)) * size, numbers[hand + 1] + 0.15 * size, numbers[hand + 2] + 0.02 * size];
  numbers.set([numbers[hand], numbers[hand + 1], numbers[hand + 2] + 0.012 * size, 1], stick * 4);
  numbers.set([...goal.map((v, i) => mix(v, idle[i], smooth(0, 1, rests))), 0], (stick + 1) * 4);
}

const f = (x: number) => x.toFixed(4);

export const lesson: Shape = {
  rows: [from, reserve(0)],
  wide: 0.72,
  close: 1.55,
  draw,
  pose,
  glsl: /* glsl */ `
  if (kind == ${CHALK}) {
    vec4 look = row(k + 3);
    seen = step(abs(p.z - .002 - look.y * .05), .01) * step(a, look.z + .001) * step(look.w, p.x);
    p.z = .002;
  } else if (kind == ${STICK}) {
    return Mark(mix(row(k).xyz, row(k + 1).xyz, a), -1., weight * strong, lit);
  }`,
  shadow: /* glsl */ `
  dark = max(box(${board.row}, vec3(${f(BOARD.wide / 2)}, ${f(BOARD.high / 2)}, .02)), box(${claude.body.row}, vec3(${f(HALF)}, ${f(HALF)}, .035)));
  // The legs of the board, then the arms and legs of Claude with a hand or a foot at the end, and the stick.
  for (float side = -1.; side < 2.; side += 2.) {
    dark = max(dark, rod(carry(${board.row}, vec3(side * .145, ${f(-BOARD.high / 2)}, 0.)), carry(${board.row}, vec3(side * .175, ${f(GROUND - BOARD.y)}, .025)), .013));
  }
  for (int i = 0; i < 4; i++) {
    vec3 from = row(${claude.limbs[0]} + 3 * i).xyz, to = row(${claude.limbs[0] + 2} + 3 * i).xyz, bend = mix(mix(from, to, .5), row(${claude.limbs[0] + 1} + 3 * i).xyz, .5);
    dark = max(dark, max(max(rod(from, bend, .016), rod(bend, to, .016)), rod(to, to, .027)));
  }
  dark = max(dark, rod(row(${stick}).xyz, row(${stick + 1}).xyz, .009));`,
};
