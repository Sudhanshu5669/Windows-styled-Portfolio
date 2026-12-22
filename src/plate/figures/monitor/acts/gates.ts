import type { Act, Add, Pen } from '../screen';
import { bump, glide, part, pop } from './motion';

// Two gates that add two bits. One lights up if exactly one of its inputs is on, the other if
// both are.

type Place = readonly [number, number];
const curve = (a: Place, b: Place, c: Place) => (t: number): Place => [
  (1 - t) ** 2 * a[0] + 2 * t * (1 - t) * b[0] + t * t * c[0],
  (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * b[1] + t * t * c[1],
];

function xor(pen: Pen): void {
  pen.paths([curve([-13, 12], [4, 12], [14, 0]), curve([14, 0], [4, -12], [-13, -12])]);
  pen.paths([curve([-13, 12], [-5, 0], [-13, -12]), curve([-17, 12], [-9, 0], [-17, -12])]);
}

function and(pen: Pen): void {
  pen.line([[2, -12], [-13, -12], [-13, 12], [2, 12]]);
  pen.paths([t => [2 + 12 * Math.sin(t * Math.PI), 12 * Math.cos(t * Math.PI)]]);
}

/** What the two gates make of two bits: the last digit of the sum, and the one that is carried. */
export const adds = (a: number, b: number) => [a ^ b, a & b] as const;

const GATE = 18, XOR = 21, AND = -19;
const ONE = XOR + 6, TWO = AND - 6;
/** The wires of the two inputs, from the switch to both gates. */
const WIRES: Place[][][] = [
  [[[-52, ONE], [4, ONE]], [[-32, ONE], [-32, AND + 6], [5, AND + 6]]],
  [[[-52, TWO], [5, TWO]], [[-18, TWO], [-18, XOR - 6], [4, XOR - 6]]],
];
const SUMS = [[0, 1], [1, 0], [1, 1]];
/** Seconds for a sum, and how far a signal gets in one of them. */
const SUM = 1.75, START = 0.4, SPEED = 240;

const long = (wire: Place[]) => wire.slice(1).reduce((sum, [x, y], i) => sum + Math.abs(x - wire[i][0]) + Math.abs(y - wire[i][1]), 0);

export function gates(add: Add): Act {
  const wires = WIRES.map(pair => pair.map(wire => add(pen => pen.line(wire, { runs: true }))));
  const outs = [XOR, AND].map(y => add(pen => pen.line([[GATE + 15, y], [51, y]], { runs: true })));
  const joints = add(pen => {
    pen.disc(1.8, {}, -32, ONE);
    pen.disc(1.8, {}, -18, TWO);
    pen.label('xor', GATE, XOR - 18, { tone: 0.6 });
    pen.label('and', GATE, AND - 18, { tone: 0.6 });
    pen.label('sum', 62, XOR - 18, { tone: 0.6 });
    pen.label('carry', 62, AND - 18, { tone: 0.6 });
  });
  const shapes = [add(xor), add(and)];
  const frames = [ONE, TWO].map(() => add(pen => pen.box(13, 29, {}, 6.5)));
  const knobs = frames.map(() => add(pen => pen.disc(4.4), 1));
  const bits = frames.map(() => [0, 1].map(n => add(pen => pen.label(String(n), 0, 0))));
  const lamps = outs.map(() => add(pen => pen.ring(9)));
  const halos = outs.map(() => add(pen => pen.ring(11)));
  const results = outs.map(() => [0, 1].map(n => add(pen => pen.label(String(n), 0, 0))));
  const words = SUMS.map(([a, b]) => add(pen => pen.label(`${a} + ${b} = ${(a + b).toString(2)}`, 0, -53)));

  return {
    name: 'logic gates',
    note: 'All of it is done by gates. Two of them are enough to add.',
    long: START + SUMS.length * SUM + 0.3,
    best: START + 2 * SUM + 1.3,
    pose(t) {
      const n = Math.min(SUMS.length - 1, Math.max(0, Math.floor((t - START) / SUM))), u = t - START - n * SUM;
      const sum = SUMS[n], last = n === SUMS.length - 1;
      const off = last ? 1 : 1 - glide(u, SUM - 0.16, 0.14);
      const out = adds(sum[0], sum[1]);

      sum.forEach((on, i) => {
        const y = i ? TWO : ONE, before = n ? SUMS[n - 1][i] : 0, flip = pop(u, 0.04 * i);
        const at = u < 0 ? 0 : before + (on - before) * flip;
        frames[i].put(-73, y - (i ? 0 : 1));
        knobs[i].put(-73, y - (i ? 0 : 1) + (at * 2 - 1) * 7.6, 1, u > 0 && on ? 1 : 0);
        bits[i].forEach((bit, d) => bit.put(-59, y, (u > 0 ? on : 0) === d ? 1 : 0, d));
        const [main, branch] = WIRES[i], [forks] = branch;
        const starts = 0.16, later = starts + (forks[0] - main[0][0]) / SPEED;
        wires[i][0].put(0, 0, 0.9, on ? part(u, starts, long(main) / SPEED) * off : 0);
        wires[i][1].put(0, 0, 0.9, on ? part(u, later, long(branch) / SPEED) * off : 0);
      });

      out.forEach((on, i) => {
        const y = i ? AND : XOR, decide = 0.66;
        const lit = on ? glide(u, decide, 0.08) * off : 0, shine = on ? pop(u, decide + 0.2) : 0;
        shapes[i].put(GATE, y, 1, lit, 1 + 0.08 * on * bump(u, decide, 0.35));
        outs[i].put(0, 0, 0.9, on ? part(u, decide + 0.06, 0.12) * off : 0);
        lamps[i].put(62, y, 1, u > decide + 0.2 ? on * off : 0);
        halos[i].put(62, y, on && u > decide + 0.2 ? off : 0, 1, Math.max(0.01, shine));
        results[i].forEach((digit, d) => digit.put(62, y, (u > decide + 0.2 ? on : 0) === d ? 1 : 0, d * off));
      });
      joints.put(0, 0);
      words.forEach((word, i) => word.put(0, 0, i === n && u > 0.95 ? off : 0));
    },
  };
}
