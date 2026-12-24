import { mix, smooth } from '../../maths';
import type { Vec3 } from '../../stipple';
import { LIT, PLAIN } from '../desk/parts';
import { GAP, numbers, Piece, reserve, type Pen } from '../desk/pieces';
import { ADVANCE } from '../monitor/font';
import { BAR, LAMP, PACKET, WIRE } from './parts';
import { Spring, type Held, type Shape } from './shape';

// Claims Automation: one virtual machine hands out the work, and the others get it done. When there is more of it, there
// are more of them.

const from = reserve(0);

const BOSS = { wide: 0.4, high: 0.116, deep: 0.09, y: 0.165 };
const WORKER = { wide: 0.108, high: 0.152, deep: 0.072, y: -0.15 };
/** How many workers there are at least and at most, and where they stand. When all are there, the first ones have made room. */
export const ALWAYS = 3, MOST = 5;
const APART = 0.131, SPOTS = Array.from({ length: MOST }, (_, i) => (i - (ALWAYS - 1) / 2) * APART), ROOM = ((MOST - ALWAYS) / 2) * APART;
/** The wire comes down from the orchestrator to here, and then runs along above the workers. */
const BUS = 0.018, TOP = WORKER.y + WORKER.high / 2, BOTTOM = BOSS.y - BOSS.high / 2;

const boss = new Piece(), workers = SPOTS.map(() => new Piece()), wires = new Piece();
/** For every worker: where its packet is, whether it's there, and how far the worker itself is. */
const jobs = reserve(SPOTS.length);

function draw(pen: Pen): void {
  // The orchestrator: a light, its name, some lamps and a grille.
  const front = BOSS.deep / 2 + 0.001, top = pen.at(0, BOSS.y);
  top.box(boss.row, BOSS.wide, BOSS.high, BOSS.deep, 0.016, LIT, GAP, 1.35);
  top.cover(boss.row, BOSS.wide, BOSS.high, 0.016, BOSS.deep / 2 - 0.014);
  top.cover(boss.row, BOSS.wide, BOSS.high, 0.016, 0.004 - BOSS.deep / 2, true);
  top.text(PLAIN, 'orchestrator', -0.158, 0.014, front, 0.0037, { order: boss.row, b: 1 });
  for (const radius of [0, 0.0035, 0.007]) {
    for (let i = 0, n = Math.max(1, Math.round(radius * 1600)); i < n; i++) {
      const angle = (i / n) * 2 * Math.PI;
      top.dot(LIT, [-0.175 + radius * Math.sin(angle), 0.014 + radius * Math.cos(angle), front], { order: boss.row, b: 1 });
    }
  }
  for (let i = 0; i < 12; i++) {
    const x = 0.134 + (i % 4) * 0.0145, y = 0.03 - Math.floor(i / 4) * 0.0145;
    for (let k = 0; k < 4; k++) {
      top.dot(LAMP, [x + (k % 2) * 0.0042, y - (k >> 1) * 0.0042, front], { order: boss.row, a: (i * 0.618) % 1, b: 1 });
    }
  }
  for (let i = 0; i < 40; i++) {
    const x = -0.179 + i * 0.00918;
    for (const y of [-0.03, -0.0355]) top.dot(LIT, [x, y, front], { order: boss.row, b: 1, tone: 0.6 });
  }

  workers.forEach(({ row }, i) => {
    const front = WORKER.deep / 2 + 0.001, box = pen.at(SPOTS[i], WORKER.y);
    box.box(row, WORKER.wide, WORKER.high, WORKER.deep, 0.013, LIT, GAP * 1.12, 1.35);
    box.cover(row, WORKER.wide, WORKER.high, 0.013, WORKER.deep / 2 - 0.014);
    const name = `vm ${i + 1}`, size = 0.0037;
    box.text(PLAIN, name, -((name.length * ADVANCE - 1) * size) / 2, 0.012, front, size, { order: row, b: 1 });
    for (const y of [0.055, 0.0435]) box.path(LIT, [[-0.038, y, front], [0.038, y, front]], { order: row, b: 1, tone: 0.6 }, GAP * 1.4);
    // How far it is with its job.
    const [wide, high, y] = [0.076, 0.018, -0.042];
    box.path(LIT, [[-wide / 2, y - high / 2, front], [wide / 2, y - high / 2, front], [wide / 2, y + high / 2, front], [-wide / 2, y + high / 2, front], [-wide / 2, y - high / 2, front]], { order: row, b: 1 }, GAP * 1.1);
    for (let k = 0; k < 39; k++) {
      const along = (Math.floor(k / 3) + 0.5) / 13, x = (along - 0.5) * (wide - 0.007);
      box.dot(BAR, [x, y + ((k % 3) - 1) * 0.0045, front], { order: row, a: along, b: 1 });
    }

    // The wire that leads to it starts at the one of its neighbour.
    const x = SPOTS[i], side = i ? APART : 0, along = side + BUS - TOP;
    const wire = (t: number): Vec3 => {
      const far = t * along;
      return far < side ? [x - side + far, BUS, 0] : [x, BUS - (far - side), 0];
    };
    pen.line(WIRE, wire, t => ({ order: jobs + i, a: Math.max(t, 0.01) }), 0.0078);

    // A claim: a tiny page with two lines on it.
    const [w, h] = [0.0088, 0.0118];
    const page: Vec3[] = [];
    for (let k = 0; k < 5; k++) for (const y of [-h, h]) page.push([(k / 2 - 1) * w, y, 0]);
    for (let k = 1; k < 6; k++) for (const x of [-w, w]) page.push([x, (k / 3 - 1) * h, 0]);
    for (const [x, y] of [[-0.4, 0.3], [0, 0.3], [0.4, 0.3], [-0.4, -0.3], [0, -0.3]]) page.push([x * w, y * h, 0]);
    for (const p of page) pen.dot(PACKET, [p[0], p[1], 0.004], { order: jobs + i }, [x * 0.6, BUS, 0]);
    pen.dot(PACKET, [0, 0, 0.002], { order: jobs + i, tone: 0.02, hide: 0.022 }, [x * 0.6, BUS, 0]);
  });
  pen.path(LIT, [[0, BOTTOM, 0], [0, BUS, 0]], { order: wires.row }, 0.0078);
}

const joining = SPOTS.map((_, i) => new Spring(i < ALWAYS ? 1 : 0)), room = new Spring(0, 90, 15);
/** Goes faster while somebody points at the project. */
let clock = 4;

/** Where a packet is that has done `u` of its way to the worker at `x`. */
function onItsWay(x: number, u: number): [number, number] {
  const down = BOTTOM - BUS, along = Math.abs(x), far = u * (down + along + BUS - TOP);
  if (far < down) return [0, BOTTOM - far];
  return far < down + along ? [Math.sign(x) * (far - down), BUS] : [x, BUS - (far - down - along)];
}

function pose({ seat, time, dt, tug, busy, still, sway }: Held): void {
  clock += dt * mix(0.16, 0.72, busy);
  const yaw = 0.34 * sway * Math.sin(time * 0.42) + tug * 0.9, pitch = (0.2 + 0.06 * Math.sin(time * 0.31)) * mix(0.6, 1, sway);
  const all = busy > 0.5, aside = room.pull(all ? ROOM : 0, dt, still);
  wires.put(0, 0, 0, 1, yaw, pitch, 0.02 * Math.sin(time * 0.5)).inside(seat).look(1, aside);
  boss.put(0, BOSS.y, 0).inside(wires).look(1, clock * 14);

  workers.forEach((worker, i) => {
    const x = SPOTS[i] - aside, here = joining[i].pull(i < ALWAYS || all ? 1 : 0, dt, still), there = here > 0.02 ? 1 : 0;
    // Each of them works on a claim while the next one is already on its way.
    const into = (clock + i * 0.381) % 1, way = (into - 0.42) / 0.58, done = smooth(0.72, 0.78, into) * (1 - smooth(0.84, 0.96, into));
    worker.put(x, WORKER.y + 0.008 * done, 0, Math.max(0.001, here)).inside(wires).look(there, into < 0.72 ? into / 0.72 : done);
    const [px, py] = onItsWay(x, Math.max(0, way));
    numbers.set([px, py, smooth(0.02, 0.1, way) * (1 - smooth(0.93, 1, way)) * there, here], (jobs + i) * 4);
  });
}

const f = (x: number) => x.toFixed(4);

export const cluster: Shape = {
  rows: [from, reserve(0)],
  wide: 0.7,
  close: 1.6,
  draw,
  pose,
  glsl: /* glsl */ `
  if (kind == ${WIRE}) {
    seen = step(a, row(k).w);
    accent = 1.;
    piece = ${wires.row};
    p.x -= row(piece + 3).y;
  } else if (kind == ${PACKET}) {
    p.xy += row(k).xy;
    seen = row(k).z;
    piece = ${wires.row};
  } else if (kind == ${LAMP}) {
    seen = .3 + .7 * step(.5, fract(sin(floor(row(k + 3).y + a * 9.) + a * 91.7) * 43758.5));
    accent = 1.;
  } else if (kind == ${BAR}) {
    seen = step(a, row(k + 3).y);
    accent = 1.;
  }`,
  shadow: /* glsl */ `
  dark = box(${boss.row}, vec3(${f(BOSS.wide / 2)}, ${f(BOSS.high / 2)}, ${f(BOSS.deep / 2)}));
  for (int i = 0; i < ${SPOTS.length}; i++) dark = max(dark, box(${workers[0].row} + 4 * i, vec3(${f(WORKER.wide / 2)}, ${f(WORKER.high / 2)}, ${f(WORKER.deep / 2)})));
  // The wires, as far as there is a worker at the end of them.
  vec2 p = hit(${wires.row});
  float first = ${f(SPOTS[0])}, last = row(${jobs + ALWAYS}).w > .5 ? ${f(SPOTS[MOST - 1])} : ${f(SPOTS[ALWAYS - 1])};
  float far = max(abs(p.x), max(${f(BUS)} - p.y, p.y - ${f(BOTTOM)}));
  p.x += row(${wires.row + 3}).y;
  far = min(far, max(abs(p.y - ${f(BUS)}), max(first - p.x, p.x - last)));
  p.x -= clamp(first + round((p.x - first) / ${f(APART)}) * ${f(APART)}, first, last);
  far = min(far, max(abs(p.x), max(${f(TOP)} - p.y, p.y - ${f(BUS)})));
  dark = max(dark, smoothstep(.01, .006, far));`,
};
