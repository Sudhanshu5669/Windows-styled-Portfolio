import { mix } from '../../../maths';
import { seeded, type Vec3 } from '../../../stipple';
import type { Act, Add, Pen } from '../screen';
import { QUESTION as WORDS } from './code';
import { glide, part, pop } from './motion';

// Retrieval-augmented generation: a program that looks things up before it answers. Pages are cut
// into pieces, and every piece gets a place in a space where things that mean the same are close
// together. The question gets a place too, and the pieces nearest to it go into the answer.

const Y = -5;
const PAGE = { x: -62, wide: 34, high: 54 };
const PANEL = { x: 63, wide: 36, high: 54 };
const SPACE = { x: 1, half: 23 };

/** Where the question ends up, and the pieces of the page, in a space from -1 to 1. */
const QUESTION: Vec3 = [0.3, 0.05, 0.35];
const PIECES: Vec3[] = [
  [-0.65, 0.5, -0.4], [0.5, 0.3, 0.3], [-0.6, -0.55, 0.3], [0.02, 0.1, 0.5], [0.45, -0.22, 0.42], [0.35, 0.75, -0.6], [-0.2, -0.75, -0.5],
];
const NEAREST = [1, 3, 4];

const START = 0.35, LEAVES = 0.2, FLIES = 0.75;
const ASKS = START + PIECES.length * LEAVES + 0.85, LOOKS = ASKS + 0.75, FETCHES = LOOKS + 1.15, WRITES = FETCHES + 1.05;

/** Turned round, and seen from slightly above. x and y are on the screen, z is towards us. */
function look([x, y, z]: Vec3, t: number): Vec3 {
  const a = 0.5 + 0.32 * t, c = Math.cos(a), s = Math.sin(a), u = x * c + z * s, v = z * c - x * s;
  const up = y * 0.94 + v * -0.34, near = v * 0.94 + y * 0.34, zoom = 1 / (1 - near * 0.16);
  return [SPACE.x + u * zoom * SPACE.half, Y + up * zoom * SPACE.half, near];
}

/** A line of text too small to read. */
function scribble(pen: Pen, x: number, y: number, wide: number, random: () => number, tone = 1, grows = false): void {
  const words: [number, number][] = [];
  for (let from = 0; from < wide - 2;) {
    const to = Math.min(wide, from + 3 + Math.floor(random() * 6));
    words.push([from, to]);
    from = to + 2.5;
  }
  pen.paths(words.map(([from, to]) => t => [x + mix(from, to, t), y]), { tone, grows });
}

export function rag(add: Add): Act {
  const random = seeded(3);
  // Other pages have been here before.
  const others: Vec3[] = [];
  while (others.length < 40) {
    const p: Vec3 = [random() * 1.9 - 0.95, random() * 1.9 - 0.95, random() * 1.9 - 0.95];
    if (Math.hypot(p[0] - QUESTION[0], p[1] - QUESTION[1], p[2] - QUESTION[2]) > 0.75) others.push(p);
  }
  const corners = Array.from({ length: 8 }, (_, i): Vec3 => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
  const edges = corners.flatMap((_, i) => [1, 2, 4].filter(bit => !(i & bit)).map(bit => [i, i | bit]));
  const line = (i: number) => Y + 21 - i * 7;

  const paper = add(pen => {
    const { x, wide, high } = PAGE, w = wide / 2, h = high / 2;
    for (const back of [6, 3]) {
      pen.line([[x - w + back, Y + h + back - 2.5], [x - w + back, Y + h + back], [x + w + back, Y + h + back], [x + w + back, Y - h + back], [x + w + back - 2.5, Y - h + back]], { tone: 0.55 });
    }
    pen.line([[x - w, Y - h], [x - w, Y + h], [x + w, Y + h], [x + w, Y - h], [x - w, Y - h]]);
    pen.box(PANEL.wide, PANEL.high, {}, 4, PANEL.x, Y);
    pen.label('pages', x + 1, -53, { tone: 0.6 });
    pen.label('nearest', SPACE.x, -53, { tone: 0.6 });
    pen.label('answer', PANEL.x, -53, { tone: 0.6 });
  });
  const cube = edges.map(() => add(pen => pen.link({ gap: 1.8, tone: 0.55 }, 1, 44)));
  const dust = others.map(() => add(pen => pen.block(-0.5, -0.5, 0.5, 0.5)));
  const seeds = PIECES.map((_, i) => seeded(20 + i));
  const pieces = PIECES.map((_, i) => add(pen => {
    scribble(pen, -13, 1.4, 26, seeds[i]);
    scribble(pen, -13, -1.4, 15 + (i % 3) * 4, seeds[i]);
  }, 1));
  const marks = add(pen => PIECES.forEach((_, i) => {
    const again = seeded(20 + i);
    scribble(pen, PAGE.x - 13, line(i) + 1.4, 26, again, 0.4);
    scribble(pen, PAGE.x - 13, line(i) - 1.4, 15 + (i % 3) * 4, again, 0.4);
  }));
  const points = PIECES.map(() => add(pen => pen.disc(1.7), 1));
  const ask = add(pen => pen.label(WORDS, 0, 0, { grows: true }), 2);
  const spot = add(pen => { pen.cover(3); pen.disc(2.8); }, 2);
  const reach = add(pen => pen.ring(15, { gap: 1.4 }), 1);
  const links = NEAREST.map(() => add(pen => pen.link({ grows: true }, 1, 12), 1));
  const writing = seeded(8);
  const reply = add(pen => {
    const words: { x: number; y: number; long: number }[] = [];
    [0, 1, 2, 3].forEach(row => {
      for (let from = 0; from < (row === 3 ? 14 : 24);) {
        const long = Math.min(26 - from, 3 + Math.floor(writing() * 6));
        words.push({ x: PANEL.x - 13 + from, y: Y - 3 - row * 5.4, long });
        from += long + 2.5;
      }
    });
    pen.paths(words.flatMap(({ x, y, long }) => [0, 1].map(k => (t: number) => [x + long * t, y - k] as const)), { grows: true });
  });

  return {
    name: 'rag',
    note: 'First it finds the pages that matter, and then it writes. That’s RAG.',
    long: WRITES + 2.6,
    best: LOOKS + 1,
    pose(t) {
      paper.put(0, 0);
      marks.put(0, 0);
      edges.forEach(([a, b], i) => {
        const p = look(corners[a], t), q = look(corners[b], t);
        cube[i].join(p[0], p[1], q[0], q[1], mix(0.45, 1, (p[2] + q[2]) / 3.2 + 0.5));
      });
      others.forEach((other, i) => {
        const [x, y, z] = look(other, t);
        dust[i].put(x, y, mix(0.3, 0.9, z / 2.4 + 0.5));
      });

      const q = look(QUESTION, t), drop = glide(t, ASKS, 0.55);
      PIECES.forEach((piece, i) => {
        const [x, y] = look(piece, t), leaves = START + i * LEAVES, there = glide(t, leaves, FLIES);
        const rank = NEAREST.indexOf(i), out = rank < 0 ? 0 : glide(t, FETCHES + rank * 0.12, 0.7);
        const arc = 9 * Math.sin(there * Math.PI);
        const px = mix(PAGE.x, x, there), py = mix(line(i), y, there) + arc;
        // It shrinks on its way in and grows again on its way out.
        const size = mix(mix(1, 0.1, there), 1, out), lit = rank < 0 ? 0 : glide(t, LOOKS + 0.45 + rank * 0.1, 0.12);
        const moves = (there > 0 && there < 1) || out > 0 ? 1 - glide(t, WRITES - 0.3, 0.3) : 0;
        pieces[i].put(mix(px, PANEL.x, out), mix(py, Y + 20 - rank * 7, out) + 7 * Math.sin(out * Math.PI), there < 1 || out > 0 ? 1 : 0, moves, size);
        points[i].put(x, y, there > 0.97 ? 1 : 0, lit, pop(t, leaves + FLIES * 0.9) * (1 + 0.35 * lit));
        if (rank >= 0) links[rank].join(q[0], q[1], x, y, part(t, LOOKS + 0.35 + rank * 0.1, 0.18) * (1 - glide(t, FETCHES + 0.4, 0.2)), 1, 3.5, 3);
      });

      ask.put(mix(SPACE.x, q[0], drop), mix(36, q[1], drop), drop < 0.96 ? part(t, ASKS - 0.75, 0.5) : 0, 1, mix(1, 0.05, glide(t, ASKS, 0.5)));
      spot.put(q[0], q[1], drop >= 0.96 ? 1 : 0, 1, Math.max(0.01, pop(t, ASKS + 0.42)));
      const grow = glide(t, LOOKS, 0.55);
      reach.put(q[0], q[1], grow > 0 ? 1 - glide(t, FETCHES + 0.3, 0.3) : 0, 1, Math.max(0.01, grow));
      reply.put(0, 0, part(t, WRITES, 1.5), 1);
    },
  };
}
