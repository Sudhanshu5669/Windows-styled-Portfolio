import { mix } from '../../../maths';
import { seeded } from '../../../stipple';
import type { Act, Add } from '../screen';
import { bump, glide, part, pop } from './motion';

// The shortest way through a network. It spreads out from the start at the same speed in every
// direction, so the first way it finds to a place is also the shortest one.

interface Node { x: number; y: number }

/** A map of places with roads between neighbours, none of which cross. */
function map(): { nodes: Node[]; roads: [number, number][] } {
  const random = seeded(41), nodes: Node[] = [];
  for (let row = 0; row < 5; row++) {
    for (let column = 0; column < 7; column++) {
      const end = (row === 0 && column === 0) || (row === 4 && column === 6);
      if (!end && random() < 0.12) continue;
      nodes.push({ x: (column - 3) * 25 + (random() - 0.5) * 13, y: -9 + (row - 2) * 21 + (random() - 0.5) * 11 });
    }
  }
  const apart = (a: Node, b: Node) => Math.hypot(a.x - b.x, a.y - b.y);
  const side = (a: Node, b: Node, c: Node) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  const pairs: [number, number][] = [];
  nodes.forEach((a, i) => nodes.forEach((b, j) => { if (i < j && apart(a, b) < 40) pairs.push([i, j]); }));
  pairs.sort(([a, b], [c, d]) => apart(nodes[a], nodes[b]) - apart(nodes[c], nodes[d]));
  const roads: [number, number][] = [];
  for (const [i, j] of pairs) {
    const a = nodes[i], b = nodes[j];
    const crosses = roads.some(([k, l]) => {
      if (k === i || k === j || l === i || l === j) return false;
      const c = nodes[k], d = nodes[l];
      return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
    });
    if (!crosses && (roads.length < 30 || random() < 0.5)) roads.push([i, j]);
  }
  return { nodes, roads };
}

/** How far every place is from the first one, and where you come from on the shortest way there (Dijkstra). */
export function shortest(nodes: readonly Node[], roads: readonly (readonly [number, number])[], from: number) {
  const far = nodes.map(() => Infinity), before = nodes.map(() => -1), open = new Set(nodes.map((_, i) => i));
  far[from] = 0;
  while (open.size) {
    const next = [...open].reduce((a, b) => (far[b] < far[a] ? b : a));
    open.delete(next);
    for (const [a, b] of roads) {
      if (a !== next && b !== next) continue;
      const other = a === next ? b : a, way = far[next] + Math.hypot(nodes[a].x - nodes[b].x, nodes[a].y - nodes[b].y);
      if (way < far[other]) {
        far[other] = way;
        before[other] = next;
      }
    }
  }
  return { far, before };
}

const START = 0.4, SEARCH = 2.7, TRACE = 0.7;

export function path(add: Add): Act {
  const { nodes, roads } = map(), goal = nodes.length - 1, ends = [0, goal];
  const { far, before } = shortest(nodes, roads, 0);
  const speed = far[goal] / SEARCH;
  const way = [goal];
  while (way[0] > 0) way.unshift(before[way[0]]);
  const found = START + SEARCH;

  const all = add(pen => roads.forEach(([a, b]) => pen.line([[nodes[a].x, nodes[a].y], [nodes[b].x, nodes[b].y]], { gap: 2.2, tone: 0.34 })));
  const spread = roads.map(() => add(pen => pen.link({ grows: true, gap: 1.2 })));
  const best = way.slice(1).map(() => add(pen => pen.link({ grows: true }, 3)));
  const places = nodes.map((_, i) => add(pen => {
    pen.cover(ends.includes(i) ? 7 : 3);
    pen.ring(ends.includes(i) ? 6.5 : 2.8);
  }, 1));
  const reached = nodes.map((_, i) => add(pen => { if (!ends.includes(i)) pen.disc(2.6); }, 1));
  const names = ends.map((_, i) => add(pen => pen.label('ab'[i], 0, 0), 1));
  const cars = [0, 1, 2].map(() => add(pen => { pen.cover(4); pen.disc(3.4); }, 2));
  const long = far[goal];

  return {
    name: 'shortest path',
    note: 'Every packet needs the shortest way through, and that’s a search too.',
    long: 6.6,
    best: found + TRACE + 0.6,
    pose(t) {
      const calm = 1 - 0.72 * glide(t, found + 0.1, 0.5);
      all.put(0, 0, mix(1, 0.7, glide(t, found, 0.5)));
      roads.forEach(([a, b], i) => {
        const [from, to] = far[a] <= far[b] ? [a, b] : [b, a], n = nodes[from], m = nodes[to];
        // It spreads until it gets to the goal. `show` is how far it is, so it can't fade: it goes all at once.
        const run = part(Math.min(t, found), START + far[from] / speed, Math.hypot(n.x - m.x, n.y - m.y) / speed);
        spread[i].join(n.x, n.y, m.x, m.y, t < found + 0.35 ? run : 0, 0, 3.4);
      });
      nodes.forEach(({ x, y }, i) => {
        const at = START + far[i] / speed, on = at <= found + 0.01 ? pop(t, at) : 0, main = way.includes(i);
        const mine = main ? glide(t, found + TRACE * (1 - far[i] / long), 0.1) : 0;
        places[i].put(x, y, 1, mine);
        reached[i].put(x, y, on > 0 ? (main ? 1 : calm) : 0, Math.max(mine, bump(t, at, 0.35)), Math.max(0.01, on));
      });
      way.slice(1).forEach((to, i) => {
        // Back from the goal to the start.
        const a = nodes[to], b = nodes[way[i]], from = found + TRACE * (1 - far[to] / long);
        best[i].join(a.x, a.y, b.x, b.y, part(t, from, (TRACE * (far[to] - far[way[i]])) / long), 1, 3.4);
      });
      names.forEach((name, i) => name.put(nodes[ends[i]].x + 0.5, nodes[ends[i]].y, 1, i ? glide(t, found, 0.1) : 1));
      cars.forEach((car, i) => {
        const gone = part(t, found + TRACE + 0.1 + i * 0.55, 1.5) * long;
        let k = 1;
        while (k < way.length - 1 && far[way[k]] < gone) k++;
        const a = nodes[way[k - 1]], b = nodes[way[k]], f = (gone - far[way[k - 1]]) / (far[way[k]] - far[way[k - 1]]);
        car.put(mix(a.x, b.x, f), mix(a.y, b.y, f), gone > 0 && gone < long ? 1 : 0, 1);
      });
    },
  };
}
