import { mix, smooth } from '../../maths';
import type { Vec3 } from '../../stipple';
import { glyph } from '../monitor/font';
import { DIGIT, NODE, PLAIN, PULSE } from './parts';
import { GAP, numbers, Piece, reserve, type Pen } from './pieces';
import type { Now, Thing } from './thing';

// A small neural network that really adds. Three numbers go in on the left, each of them 0 or 1, and on the right it says
// how many of them were 1. It learned that once, and these are the weights it ended up with.

/** Every node of a layer has a row: how easily it answers, and then how much it listens to each node of the layer before. */
const LAYERS = [
  [[1.4, 3.2, -3.1, -3], [1.4, -3.1, -3.1, 3.2], [-1.4, 3.1, -3.1, 3.1], [4.4, -3, -3, -3], [-1.9, 1.4, 1.6, 1.4]],
  [
    [-0.3, 0.1, 0.1, -0.3, 3.7, -2.5], [-0.3, 3, 3, -3, -2.1, -0.2],
    [0.2, -3.9, -3.9, 3.9, 3.3, -0.1], [0.3, 0.5, 0.5, -0.3, -4.8, 2.9],
  ],
  [[0.2, -6.1, 0.1, -2.3, 8.2], [-0.3, -0.1, -6.7, 9.4, -2.1]],
];

/** What every node says when these three numbers go in, layer by layer. The last two are the twos and the ones of the sum. */
export function think(input: readonly number[]): number[][] {
  const said = [[...input]];
  for (const layer of LAYERS) {
    const before = said[said.length - 1];
    said.push(layer.map(([ease, ...weights]) => 1 / (1 + Math.exp(-weights.reduce((sum, w, i) => sum + w * before[i], ease)))));
  }
  return said;
}
export const sum = (said: number[][]) => Math.round(said[3][0]) * 2 + Math.round(said[3][1]);

/** The numbers it adds, one after the other. */
export const SUMS = [[1, 0, 1], [0, 1, 0], [1, 1, 1], [0, 0, 1], [1, 1, 0], [0, 0, 0], [0, 1, 1], [1, 0, 0]];
const ANSWERS = SUMS.map(think);

const SIZES = [3, 5, 4, 2];
/** Seconds from one layer to the next, and for a whole sum. */
const STEP = 0.55, LONG = 3.4;
const ACROSS = 0.142, RADIUS = 0.0165;
/** Where the nodes are. The layers bulge towards you a little, so that they shift when the network turns. */
const NODES: Vec3[][] = SIZES.map((n, layer) => Array.from({ length: n }, (_, i) => {
  const gap = [0.115, 0.084, 0.098, 0.135][layer], y = (i - (n - 1) / 2) * -gap;
  return [(layer - 1.5) * ACROSS, y, 0.04 - y * y * 2.2 + (i % 2) * 0.012];
}));

const piece = new Piece(), answers = reserve(4), digits = reserve(1), pulse = reserve(1);

function draw(pen: Pen): void {
  const { row } = piece, most = 9.4;
  let source = 0;
  NODES.forEach((nodes, layer) => {
    nodes.forEach((node, i) => {
      const [x, y, z] = node, ring = (radius: number) => (t: number): Vec3 => [
        x + radius * Math.sin(t * 2 * Math.PI), y + radius * Math.cos(t * 2 * Math.PI), z,
      ];
      pen.line(PLAIN, ring(RADIUS), { order: row });
      pen.dot(PLAIN, node, { order: row, tone: 0.02, hide: 2 * RADIUS });
      for (const radius of [0.0108, 0.0058]) pen.line(NODE, ring(radius), { order: source }, GAP * 1.1);

      NODES[layer + 1]?.forEach((next, j) => {
        const weight = Math.sqrt(Math.abs(LAYERS[layer][j][i + 1]) / most), dy = next[1] - y, dz = next[2] - z;
        const long = Math.hypot(ACROSS, dy, dz), from = RADIUS / long, to = 1 - from;
        pen.line(PLAIN, t => {
          const u = from + (to - from) * t;
          return [x + ACROSS * u, y + dy * u, z + dz * u];
        }, { order: row, tone: 0.28 + 0.4 * weight }, 0.0122 - 0.0042 * weight);
        // Something runs along it when the node has an answer. The next one hears it as well as the weight allows.
        for (let k = 0; k < 4; k++) {
          pen.dot(PULSE, node, { order: source, a: dy, n: [dz * 8, layer / 4, 0], b: k / 4, tone: 0.25 + 0.75 * weight });
        }
      });
      source++;
    });
  });

  // The numbers that go in, and the one that comes out. All of them are there, and the shader shows the right one.
  const write = (slot: number, value: number, x: number, y: number, size: number) => {
    for (const [dx, dy] of glyph(String(value))) {
      pen.dot(DIGIT, [x + dx * size, y + dy * size, 0.03], { order: slot, a: value / 8 });
    }
  };
  NODES[0].forEach(([x, y], slot) => [0, 1].forEach(value => write(slot, value, x - 0.05, y, 0.0042)));
  const right = NODES[3][0][0] + 0.056;
  for (let value = 0; value < 4; value++) write(3, value, right, 0, 0.0066);
}

function pose({ seat, time, tug }: Now): void {
  piece.put(0, 0, 0, 1, 0.42 * Math.sin(time * 0.37) + tug * 1.1, -0.1 + 0.08 * Math.sin(time * 0.29), 0.03 * Math.sin(time * 0.5));
  piece.inside(seat).look(1);

  const n = Math.floor(time / LONG), into = time % LONG, now = n % SUMS.length, last = (n + SUMS.length - 1) % SUMS.length;
  let i = answers * 4;
  SIZES.forEach((size, layer) => {
    const heard = smooth(layer * STEP - 0.06, layer * STEP + 0.14, into);
    for (let k = 0; k < size; k++) numbers[i++] = mix(ANSWERS[last][layer][k], ANSWERS[now][layer][k], heard);
  });
  SUMS[now].forEach((value, slot) => { numbers[digits * 4 + slot] = value; });
  // While it's still thinking, there is no answer.
  numbers[digits * 4 + 3] = into > 3 * STEP + 0.1 ? sum(ANSWERS[now]) : -1;
  numbers[pulse * 4] = into / STEP;
}

export const network: Thing = { wide: [0.61, 0.61], draw, pose };
export const NETWORK = { row: piece.row, answers, digits, pulse, across: ACROSS };
