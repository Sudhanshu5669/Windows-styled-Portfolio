import { clamp, mix, smooth } from '../../maths';
import type { Vec3 } from '../../stipple';
import { ADVANCE } from '../monitor/font';
import { Agent, HALF, LEG, makeClaude } from './agent';
import { knot, star } from './marks';
import { BUBBLE, WORD } from './parts';
import { Piece, rounded, type Pen } from './pieces';
import { ARRIVED, type Now, type Thing } from './thing';

// ChatGPT, Claude and Gemini, having a chat.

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

export const WHO = [new Agent(knot, 0.098, false), makeClaude(), new Agent(star, 0.104, false)];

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

function pose({ seat, size, time, since, dt, tug, narrow, pointer }: Now): void {
  if (since < before) visit++;
  before = since;
  const { line, who, words, at, laugh } = chat(since - ARRIVED, visit);
  const until = 1 - smooth(TURN - PAUSE - 0.18, TURN - PAUSE, at), word = who < 0 ? 0 : smooth(0, 0.18, at) * until;
  const typed = clamp((at - 0.15) / (words.length * 0.075 || 1), 0, 1), busy = typed > 0 && typed < 1 ? 1 : 0;

  WHO.forEach((agent, i) => {
    const { body } = agent, [x, y, z] = (narrow ? STACK : ROW)[i];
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
    agent.look(lookX, lookY, 1 - 0.88 * Math.max(blink, glad * 0.75), Math.max(talk, glad * 0.8, Math.abs(tug) * 0.7));

    for (const side of [-1, 1]) {
      // The hands hang down, unless there is something to say, to laugh about or to be scared of.
      const waving = speaks * (side === (i ? 1 : -1) ? 1 : 0.35), up = Math.max(waving, glad, Math.min(1, Math.abs(tug) * 1.6));
      const down = narrow ? DOWN_CLOSE : DOWN, raised = i === 1 ? UP_HIGH : narrow ? UP_CLOSE : UP;
      const [away, high, elbow] = down.map((v, k) => mix(v, raised[k], up)), shake = 0.014 * up * Math.sin(time * 12 + side);
      agent.arm(side, size, out, up, away, high + shake + 0.004 * breath, elbow);

      // The feet stay on the ground while the body moves.
      agent.leg(side, size, out, seat.find(x + side * 0.05, y - HALF - LEG + 0.006 + hop * 0.75, z + 0.004));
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
    WHO.forEach((agent, i) => agent.draw(pen, ROW[i]));
    drawBubble(pen);
  },
  pose,
};
