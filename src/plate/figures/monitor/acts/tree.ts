import { mix } from '../../../maths';
import type { Act, Add } from '../screen';
import { glide, pop } from './motion';

// Looking something up in a search tree. Smaller things are on the left and larger ones on the
// right, so every step throws half of what's left away.

const LEVELS = 5;
const SIZES = [5.6, 4.6, 3.8, 3, 2.4];
/** Which leaves it looks for, one after the other. */
const LEAVES = [10, 3, 13];
/** Seconds for a search, and for one step of it. */
const SEARCH = 1.95, STEP = 0.29, START = 0.35;

interface Node { level: number; i: number; x: number; y: number }

const nodes: Node[] = [];
for (let level = 0; level < LEVELS; level++) {
  for (let i = 0; i < 2 ** level; i++) nodes.push({ level, i, x: ((i + 0.5) / 2 ** level - 0.5) * 164, y: 33 - 21.5 * level });
}
const nodeAt = (level: number, i: number) => nodes[2 ** level - 1 + i];

export function tree(add: Add): Act {
  const links = nodes.slice(1).map(() => add(pen => pen.link({ gap: 1.6, runs: true })));
  const circles = nodes.map(({ level }) => add(pen => {
    pen.ring(SIZES[level]);
    if (level < 3) pen.ring(SIZES[level] - 1.6, { tone: 0.5 });
  }));
  const found = add(pen => pen.ring(6.5));
  const token = add(pen => pen.disc(3.2), 1);
  const left = Array.from({ length: LEVELS }, (_, level) => add(pen => pen.text(String(2 ** (LEVELS - level) - 1).padStart(2), 56, 27, {}, 2)));
  const words = add(pen => pen.text('left', 57, 11, { tone: 0.6 }));

  return {
    name: 'search tree',
    note: 'To find anything, it throws half of what’s left away at every step.',
    long: START + LEAVES.length * SEARCH + 0.1,
    best: START + 1.5,
    pose(t) {
      const round = Math.min(LEAVES.length - 1, Math.max(0, Math.floor((t - START) / SEARCH)));
      const u = t - START - round * SEARCH, leaf = LEAVES[round];
      /** When the token gets to a level. */
      const at = (level: number) => 0.12 + level * STEP;
      const back = 1 - glide(u, SEARCH - 0.28, 0.25);
      const onWay = ({ level, i }: Node) => leaf >> (LEVELS - 1 - level) === i;
      /** How much of a node is left: it goes when the token turns the other way above it. */
      const show = ({ level, i }: Node) => {
        for (let up = 1; up <= level; up++) {
          if (i >> (level - up) !== leaf >> (LEVELS - 1 - up)) return mix(1, 0.13, glide(u, at(up) - STEP * 0.7, 0.2) * back);
        }
        return 1;
      };

      nodes.forEach((node, n) => {
        const { level, i, x, y } = node, visited = onWay(node) && u > at(level) - 0.03 ? back : 0;
        circles[n].put(x, y, show(node), visited);
        if (!n) return;
        const up = nodeAt(level - 1, i >> 1);
        links[n - 1].join(up.x, up.y, x, y, show(node) * 0.7, onWay(node) ? glide(u, at(level - 1), STEP * 0.8) * back : 0, SIZES[level - 1] + 1.2, SIZES[level] + 1.2);
      });

      // The token hops from node to node.
      const step = Math.min(LEVELS - 1.001, Math.max(0, (u - at(0)) / STEP)), level = Math.floor(step);
      const a = nodeAt(level, leaf >> (LEVELS - 1 - level)), b = nodeAt(level + 1, leaf >> (LEVELS - 2 - level)), k = glide(step - level, 0.1, 0.75);
      const there = pop(u, at(LEVELS - 1));
      token.put(mix(a.x, b.x, k), mix(a.y, b.y, k), u > 0 ? back : 0, 1, (u < at(0) ? pop(u, 0) : 1) * mix(1, 0.75, there));
      found.put(b.x, b.y, u > at(LEVELS - 1) ? back : 0, 1, Math.max(0.01, there));
      left.forEach((number, n) => number.put(0, 0, (u < 0 || back < 0.5 ? n === 0 : n === Math.min(LEVELS - 1, Math.max(0, Math.floor((u - at(0)) / STEP + 0.35)))) ? 1 : 0));
      words.put(0, 0);
    },
  };
}
