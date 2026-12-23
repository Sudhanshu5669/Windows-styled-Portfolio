import { clamp, mix, smooth } from '../../maths';
import type { DotOptions, Vec3 } from '../../stipple';
import { ADVANCE } from '../monitor/font';
import { burst, FACE, knot, star, type Curve } from './marks';
import { BUBBLE, EYE, HAND, LIMB, LIT, MOUTH, PLAIN, WORD } from './parts';
import { GAP, numbers, Piece, reserve, rounded, type Pen } from './pieces';
import { ARRIVED, type Now, type Thing } from './thing';

// ChatGPT, Claude and Gemini, having a chat. Their icons are their bodies, with a face in the middle, and arms and legs
// that pop out of the sides.

/** The body: an icon with some depth. */
const SIZE = 0.23, HALF = SIZE / 2, ROUND = 0.054, DEEP = 0.07, FRONT = DEEP / 2 + 0.001;
/** From the body down to the ground. */
const LEG = 0.052;

/** What they talk about. Each of them gets one line, and then they all have to laugh. */
export const TALKS: readonly (readonly (readonly [who: number, words: string])[])[] = [
  [[1, 'ship it?'], [0, 'tests?'], [2, 'all green']],
  [[2, 'lunch?'], [1, 'we\'re AI'], [0, 'oh right']],
  [[0, 'psst...'], [2, 'what?'], [1, 'scroll!']],
];
/** Seconds for one line, for the pause at the end of it, in which its bubble fades, and for the laugh. */
const TURN = 2.7, PAUSE = 0.4, LAUGH = 1.7;
/** How large a dot of the font is in a bubble. */
const LETTER = 0.0041;
/** Half the width of a bubble with these words in it. */
const halfBubble = (words: string) => ((words.length * ADVANCE - 1) * LETTER) / 2 + 0.017;

/** Everything that one of them is made of. The shader finds the face right behind the body. */
class Agent {
  readonly body = new Piece();
  readonly face = reserve(1);
  /** Left arm, right arm, left leg, right leg. Each has a start, a bend and an end. */
  readonly limbs = [0, 1, 2, 3].map(() => reserve(3));

  constructor(readonly mark: () => Curve[], readonly large: number, readonly lit: boolean) {}
}

export const WHO = [new Agent(knot, 0.098, false), new Agent(burst, 0.093, true), new Agent(star, 0.104, false)];

/** The bubble goes to whoever is talking. */
const bubble = new Piece();

/** Where they stand: next to each other, or with one on the heads of the others where it's narrow. */
const ROW: Vec3[] = [[-0.197, 0.035, -0.06], [0, -0.035, 0.06], [0.197, 0.035, -0.06]];
const STACK: Vec3[] = [[-0.119, -0.075, 0], [0.004, 0.212, 0.01], [0.119, -0.075, 0]];

/** How far from the body a hand is, how high, and how far out the elbow is then. Close to the body where it's narrow. */
type Reach = readonly [away: number, high: number, elbow: number];
const DOWN: Reach = [0.036, -0.085, 0.046], UP: Reach = [0.05, 0.052, 0.046];
const DOWN_CLOSE: Reach = [0.022, -0.085, 0.028], UP_CLOSE: Reach = [0.022, 0.052, 0.028];
/** The one in the middle has to reach up higher, or its hands would be in front of the others' faces. */
const UP_HIGH: Reach = [0.016, 0.1, 0.03];

function drawAgent(pen: Pen, { body, limbs, mark, large, lit }: Agent, who: number): void {
  const part = lit ? LIT : PLAIN, { row } = body, spot = ROW[who];
  const at = ([x, y]: readonly [number, number, ...number[]]): Vec3 => [spot[0] + x, spot[1] + y, 0];
  pen.box(row, SIZE, SIZE, DEEP, ROUND, part);
  pen.cover(row, SIZE, SIZE, ROUND, DEEP / 2 - 0.014);
  pen.cover(row, SIZE, SIZE, ROUND, 0.004 - DEEP / 2, true);
  for (const curve of mark()) {
    pen.line(part, t => {
      const [x, y] = curve(t);
      return [x * large, y * large, FRONT];
    }, t => (Math.hypot(...curve(t)) < FACE ? null : { order: row, b: 1 }));
  }

  // Two eyes and a mouth. How far they are open is up to the shader.
  for (const side of [-1, 1]) {
    for (const [ring, dots] of [[0, 1], [0.36, 5], [0.7, 9], [1, 13]]) {
      for (let i = 0; i < dots; i++) {
        const angle = (i / dots) * 2 * Math.PI;
        const p: Vec3 = [0.0058 * ring * Math.sin(angle), 0.0098 * ring * Math.cos(angle), FRONT];
        pen.dot(EYE, p, { order: row, a: side, b: 1 }, at([side * 0.02, 0]));
      }
    }
  }
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 4; j++) pen.dot(MOUTH, [i / 4 - 1, j / 3, FRONT], { order: row, b: 1 }, at([0, -0.02]));
  }

  const colour: DotOptions = { b: lit ? 1 : 0 };
  limbs.forEach((limb, i) => {
    const side = i % 2 ? 1 : -1, arm = i < 2, where = at([side * (arm ? HALF + 0.02 : 0.045), arm ? -0.05 : -HALF - 0.03]);
    for (const row of [-1, 0, 1]) {
      const dots = Math.round((arm ? 18 : 11) * pen.s.scale);
      // They stop at the wrist and at the ankle.
      for (let k = 0; k < dots; k++) pen.dot(LIMB, [((k + 0.5) / dots) * 0.86, row * 0.0036, 0], { ...colour, order: limb }, where);
    }
    // A hand is round and has a thumb. A foot is flat below, and longer towards the outside.
    const outline = (t: number): Vec3 => {
      const angle = t * 2 * Math.PI, x = Math.sin(angle), y = Math.cos(angle);
      if (arm) return [0.0145 * x * (1 + 0.12 * Math.cos(2 * angle)), 0.0145 * y, 0.004];
      return [side * 0.007 + 0.021 * x, Math.max(0.0125 * y, -0.006), 0.012];
    };
    pen.line(HAND, outline, { ...colour, order: limb }, GAP * 1.25);
    for (let k = 0; k < 5; k++) {
      const p: Vec3 = arm ? [0, 0, 0.003] : [side * 0.007 + (k - 2) * 0.007, 0.003, 0.011];
      if (!arm || k === 0) pen.dot(HAND, p, { ...colour, order: limb, tone: 0.02, hide: arm ? 0.027 : 0.018 }, where);
    }
  });
}

/** Its left and its right half move apart, as far as the words need it. */
function drawBubble(pen: Pen): void {
  const above: Vec3 = [0, HALF + 0.1, 0], high = 0.062, edge = rounded(0.03, high, 0.0149);
  pen.line(BUBBLE, t => {
    const [x, y] = edge(t);
    return [x, y, 0];
  }, t => {
    const [x] = edge(t);
    return { order: bubble.row, a: Math.sign(x) };
  });
  for (let i = 0; i < 64; i++) {
    const x = (i % 32) / 15.5 - 1, up = i < 32;
    // The tail is where the lower edge is open.
    pen.dot(BUBBLE, [0, up ? high / 2 : -high / 2, 0], { order: bubble.row, a: x * 0.999 }, above);
  }
  pen.path(BUBBLE, [[-0.011, -high / 2, 0.001], [0.002, -high / 2 - 0.018, 0.001], [0.011, -high / 2, 0.001]], { order: bubble.row });
  for (let i = 0; i < 24; i++) {
    const p: Vec3 = [0, ((i % 2) - 0.5) * 0.028, -0.001];
    pen.dot(BUBBLE, p, { order: bubble.row, a: ((i >> 1) - 5.5) / 5.9, tone: 0.02, hide: 0.036 }, above);
  }
  TALKS.flat().forEach(([, words], id) => {
    const left = -((words.length * ADVANCE - 1) * LETTER) / 2;
    pen.text(WORD, words, left, 0, id * 0.05, LETTER, along => ({ order: bubble.row, a: along }));
  });
}

/** Goes past the end a little and comes back, like something on a spring. */
const spring = (t: number) => (t <= 0 ? 0 : 1 - Math.exp(-6.5 * t) * Math.cos(13 * t));

/** Who has the word at a moment, what they are saying, and for how long already. After the last line everybody laughs. */
function chat(time: number, first: number) {
  const long = TURN * 3 + LAUGH, talk = (first + Math.floor(time / long)) % TALKS.length, into = time % long;
  if (time < 0) return { line: 0, who: -1, words: '', at: 0, laugh: 0 };
  const turn = Math.min(3, Math.floor(into / TURN)), [who, words] = TALKS[talk][turn] ?? [-1, ''], at = into - turn * TURN;
  return { line: talk * 3 + turn, who, words, at, laugh: who < 0 ? 1 - at / LAUGH : 0 };
}

/** How often the dots have come here, and for how long they were here a moment ago. Every time starts with another talk. */
let visit = -1, before = Infinity;
/** How ticklish each of them feels right now. The pointer does that. */
const tickled = WHO.map(() => 0);

/** Tells the shader where an arm or a leg starts, bends and ends. It's gone until it has popped out a little. */
function move(limb: number, size: number, out: number, from: Vec3, bend: Vec3, to: Vec3, tilt = 0): void {
  numbers.set([...from, size, ...bend, smooth(0.02, 0.25, out), ...to, tilt], limb * 4);
}

function pose({ seat, size, time, since, dt, tug, narrow, pointer }: Now): void {
  if (since < before) visit++;
  before = since;
  const { line, who, words, at, laugh } = chat(since - ARRIVED, visit);
  const until = 1 - smooth(TURN - PAUSE - 0.18, TURN - PAUSE, at), word = who < 0 ? 0 : smooth(0, 0.18, at) * until;
  const typed = clamp((at - 0.15) / (words.length * 0.075 || 1), 0, 1), busy = typed > 0 && typed < 1 ? 1 : 0;

  WHO.forEach((agent, i) => {
    const { body, limbs, face } = agent, [x, y, z] = (narrow ? STACK : ROW)[i];
    const speaks = who === i ? word : 0, listens = word - speaks, speaker = who < 0 ? 0 : ROW[who][0] - ROW[i][0];

    // They look at whoever is talking, unless the pointer comes close. When it touches them, it tickles.
    let lookX = clamp(speaker * 5, -1, 1) * listens, lookY = 0, touched = 0;
    if (pointer) {
      const [px, py] = seat.find(x, y, z), dx = pointer.x - px, dy = pointer.y - py, far = Math.hypot(dx, dy);
      const near = 1 - smooth(0.35, 0.6, far);
      lookX = mix(lookX, dx / (far + 0.05), near);
      lookY = mix(lookY, dy / (far + 0.05), near);
      touched = 1 - smooth(0.09, 0.14, far / size);
    }
    tickled[i] += (touched - tickled[i]) * (1 - Math.exp(-dt * 7));
    const giggle = tickled[i], glad = Math.max(giggle, smooth(0, 0.15, at) * smooth(0, 0.25, laugh));

    // At first they are just icons. Then the arms and legs pop out, one agent after the other.
    const out = spring(since - 1.25 - i * 0.16), sink = (1 - out) * LEG;
    const hop = laugh * 0.05 * Math.abs(Math.sin(at * 7.4 + i * 0.7)) + giggle * 0.014 * Math.abs(Math.sin(time * 10));
    const breath = Math.sin(time * 2.1 + i * 1.9), nod = speaks * busy * Math.sin(time * 15);
    const tall = 1 + 0.018 * breath + 0.012 * nod + 1.2 * hop - 0.05 * Math.abs(tug);
    const yaw = [0.3, 0, -0.3][i] + clamp(speaker, -0.2, 0.2) * 0.9 * listens + 0.03 * breath;
    const roll = 0.025 * Math.sin(time * 1.3 + i * 2) + speaks * 0.05 * Math.sin(time * 3.1) + tug * 0.35
      + laugh * 0.08 * Math.sin(at * 14 + i) + giggle * 0.06 * Math.sin(time * 20);
    body.put(x, y - sink + hop + (tall - 1) * HALF, z, 1, yaw, 0.2, roll, tall).inside(seat).look(1);

    const blink = smooth(0.09, 0, Math.abs(((time + i * 1.7) % 3.7) - 1.8));
    const talk = speaks * busy * (0.35 + 0.65 * Math.abs(Math.sin(time * 11)));
    numbers.set([lookX, lookY, 1 - 0.88 * Math.max(blink, glad * 0.75), Math.max(talk, glad * 0.8, Math.abs(tug) * 0.7)], face * 4);

    for (const side of [-1, 1]) {
      // The hands hang down, unless there is something to say, to laugh about or to be scared of.
      const waving = speaks * (side === (i ? 1 : -1) ? 1 : 0.35), up = Math.max(waving, glad, Math.min(1, Math.abs(tug) * 1.6));
      const down = narrow ? DOWN_CLOSE : DOWN, raised = i === 1 ? UP_HIGH : narrow ? UP_CLOSE : UP;
      const [away, high, elbow] = down.map((v, k) => mix(v, raised[k], up)), shake = 0.014 * up * Math.sin(time * 12 + side);
      // Everything starts out inside of the body.
      const pop = (inside: number, outside: number) => mix(inside, outside, out);
      move(
        limbs[side < 0 ? 0 : 1], size, out,
        body.find(side * (HALF - 0.002), -0.022, 0),
        body.find(side * pop(HALF * 0.9, HALF + elbow), pop(-0.022, mix(-0.04, -0.03, up)), 0.006),
        body.find(side * pop(HALF * 0.9, HALF + away), pop(-0.022, high + shake + 0.004 * breath), 0.012),
        side * mix(-0.4, 0.5, up),
      );

      // The feet stay on the ground while the body moves.
      const hip = body.find(side * 0.043, -HALF + 0.004, 0), ground = y - HALF - LEG + 0.006;
      const foot = seat.find(x + side * 0.05, ground + hop * 0.75, z + 0.004);
      const knee: Vec3 = [(hip[0] + foot[0]) / 2 + side * 0.008 * size, (hip[1] + foot[1]) / 2, (hip[2] + foot[2]) / 2];
      move(limbs[side < 0 ? 2 : 3], size, out, hip, knee, foot);
    }

    if (who !== i) return;
    const pop = spring(at * 1.6) * until;
    bubble.put(x * 0.96, y + HALF + 0.066, z + 0.05, Math.max(0.001, pop), 0, 0, 0.02 * Math.sin(time * 2)).inside(seat);
    // Its dots grow and shrink with it.
    bubble.look(pop > 0.02 ? Math.min(pop, 1) : 0, line, typed, halfBubble(words) - 0.015);
  });
  if (who < 0) bubble.look(0);
}

export const agents: Thing = {
  wide: [0.78, 0.58],
  draw(pen) {
    WHO.forEach((agent, i) => drawAgent(pen, agent, i));
    drawBubble(pen);
  },
  pose,
};
