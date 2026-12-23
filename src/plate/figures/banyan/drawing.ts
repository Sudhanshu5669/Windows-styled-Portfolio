// Lays out the dots of the tree: its wood, its leaves, and what is around it.

import { limbsOf } from '../../limb';
import { clamp, cross, mix, smooth, unit } from '../../maths';
import type { Stipple, Vec3 } from '../../stipple';
import { FALLING, FIG, GROUND, LEAF, SEED, TUFT, WOOD } from './parts';
import type { Bunch, Tree, Wood } from './tree';

/** Dots in even spirals, like the seeds of a sunflower. */
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** How far a leaf goes to the side on its way down. */
export const DRIFT = 0.3;

export function drawTree(s: Stipple, tree: Tree): void {
  drawWood(s, tree);
  drawTufts(s, tree);
  drawCrown(s, tree, s.share(0.43));
}

/** How long a root looks from where we are, next to how long it is. The ones that come towards us look short. */
function foreshortened({ path }: Wood): number {
  const [a] = path, b = path[path.length - 1], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
  return Math.hypot(x, y - 0.13 * z) / Math.hypot(x, y, z);
}

function drawWood(s: Stipple, { rig, wood }: Tree): void {
  const limb = limbsOf(s, rig);
  for (const piece of wood) {
    const { curve, shape, look } = piece, on = limb(curve, shape, WOOD), end = curve.last - curve.first, [half] = shape(end / 2);
    if (look === 'cord') {
      on.mark(t => [0, end * t, 0], { tone: 0.95, gap: 0.0098 / Math.max(0.2, foreshortened(piece)) });
      continue;
    }
    if (look === 'hidden') {
      on.edge(0, end, { gap: 0.021 });
      continue;
    }
    if (look === 'open') {
      on.edge(0, end, { gap: 0.0095 });
      on.mark(t => [0, end * t, half], { tone: 0.9, gap: 0.0105 });
      continue;
    }

    const first = piece === wood[0], branch = look === 'branch', thick = half > 0.03;
    on.edge(0, end, { gap: first ? 0.0092 : thick ? 0.0105 : 0.0125 });
    on.fill(0, end, first ? 2900 : branch ? 900 : thick ? 2400 : 2200, { tone: 0.06, hide: 0.05 });
    // Bark: long folds that wander, as if many roots had grown together. They have.
    const folds = first ? 11 : branch ? 1 : thick ? Math.round(half / 0.017) : 0;
    for (let i = 0; i < folds; i++) {
      const across = folds > 1 ? mix(-0.84, 0.84, i / (folds - 1)) : 0.5, from = first ? 0 : 0.4 * s.rand(), to = end * (first ? 1 : mix(0.75, 1, s.rand()));
      const phase = s.between(0, 6), bend = s.between(0.03, 0.09);
      on.trace(t => [mix(from, to, t), clamp(across + bend * Math.sin(t * 7 + phase) + 0.03 * Math.sin(t * 19 + phase * 2), -0.95, 0.95)], { tone: 0.8, gap: 0.0118 });
    }
    if (!first && !branch) {
      // A strand that came down next to it, and has grown into it.
      const side = s.rand() < 0.5 ? -1 : 1, start = s.between(0.03, 0.06), turns = s.between(5, 8);
      on.mark(t => {
        const [w] = shape(end * t), apart = start * (1 - smooth(0, 0.42, t));
        return [side * (apart + w * 1.05 * Math.cos(t * turns)), end * t, (w + 0.004) * Math.max(0.2, Math.sin(t * turns))];
      }, { tone: 0.85, gap: 0.0145 });
    }
  }
}

/** Thin roots that haven't got far yet. */
function drawTufts(s: Stipple, { tufts }: Tree): void {
  tufts.forEach(({ middle: [x, y, z], size }, order) => {
    for (let i = 0; i < 4; i++) {
      const dx = s.between(-0.035, 0.035), dz = s.between(-0.02, 0.02), long = s.between(0.4, 1.15), curl = s.between(-0.02, 0.02);
      s.line(TUFT, 0.0125, t => [x + dx + curl * t * t, y - size * long * t, z + dz], t => ({
        tone: mix(0.85, 0.45, t), order, a: t, store: [(dx + curl * t * t) / size, -long * t, dz / size],
      }));
    }
  });
}

/** Bunches of leaves are wider than they are high. */
const HIGH = 0.74, DEEP = 0.88;

/** How far out the leaves of a bunch are in this direction. It's lumpy, because it's made of smaller bunches. */
const lump = (x: number, y: number, z: number, seed: number) =>
  1 + 0.085 * Math.sin(5.2 * x + seed) * Math.sin(5.8 * y + seed * 1.7) + 0.075 * Math.sin(6.4 * z + 4.1 * x + seed * 2.3)
    + 0.05 * Math.sin(11 * x - 7 * y + seed * 3.1) * Math.sin(10 * z + 6 * y + seed);

/** Where something is on a bunch of leaves, in the bunch's own units: 1 from the middle is about where its leaves are. */
const within = ({ middle, size }: Bunch, [x, y, z]: Vec3): Vec3 => [(x - middle[0]) / size, (y - middle[1]) / (size * HIGH), (z - middle[2]) / (size * DEEP)];

/** Leaves, but only where you could see them. */
function drawCrown(s: Stipple, { leaves }: Tree, dots: number): void {
  // We look at the tree from a little above.
  const ey = 0.13 / HIGH, ez = 1 / DEEP, ee = ey * ey + ez * ez;
  /** Whether another bunch is in front of a place, or around it. */
  const hidden = (p: Vec3, but: Bunch) => leaves.some(bunch => {
    if (bunch === but) return false;
    const [x, y, z] = within(bunch, p), far = x * x + y * y + z * z, towards = y * ey + z * ez;
    return far < 0.92 || (towards < 0 && towards * towards > ee * (far - 0.68));
  });
  const place = ({ middle: [mx, my, mz], size }: Bunch, x: number, y: number, z: number, seed: number): Vec3 => {
    const r = size * lump(x, y, z, seed);
    return [mx + x * r, my + y * r * HIGH, mz + z * r * DEEP];
  };
  /** Dot number k of n on a bunch, or null if it's out of sight. */
  const leaf = (index: number, k: number, n: number) => {
    const bunch = leaves[index], seed = index * 1.9;
    const y = 1 - (2 * (k + 0.5)) / n, round = Math.sqrt(1 - y * y), a = k * GOLDEN + seed, x = Math.cos(a) * round, z = Math.sin(a) * round;
    if (z < -0.35) return null;
    const p = place(bunch, x, y, z, seed);
    if (hidden(p, bunch)) return null;
    // Two small steps along the surface tell which way it faces.
    const e = 0.03, l = Math.hypot(x, z) || 1, ax = -z / l, az = x / l;
    const q = place(bunch, x + e * ax, y, z + e * az, seed), r = place(bunch, x - e * y * az, y + e * (x * az - z * ax), z + e * y * ax, seed);
    const n0 = unit(cross([r[0] - p[0], r[1] - p[1], r[2] - p[2]], [q[0] - p[0], q[1] - p[1], q[2] - p[2]]));
    const out = Math.sign(n0[0] * x + n0[1] * y + n0[2] * z), normal: Vec3 = [n0[0] * out, n0[1] * out, n0[2] * out];
    return normal[2] < -0.25 ? null : { p, normal, y };
  };

  // First a rough look at how much of each bunch can be seen, to know how many dots it takes.
  const ROUGH = 150, seen = leaves.map(({ size }, i) => {
    let count = 0;
    for (let k = 0; k < ROUGH; k++) if (leaf(i, k, ROUGH)) count++;
    return (count / ROUGH) * size ** 2;
  });
  const figs = Math.round(dots * 0.024), each = (dots - figs) / seen.reduce((sum, x) => sum + x);
  let left = dots - figs;
  const spots: { p: Vec3; order: number }[] = [];
  const store = ({ middle, size }: Bunch, [x, y, z]: Vec3): Vec3 => [(x - middle[0]) / size, (y - middle[1]) / size, (z - middle[2]) / size];
  leaves.forEach((bunch, order) => {
    const n = Math.round(each * bunch.size ** 2);
    for (let k = 0; k < n && left > 0; k++) {
      const found = leaf(order, k, n);
      if (!found) continue;
      const { p, normal, y } = found;
      // Leaves deep between two bunches are in the shade, and so are the ones underneath.
      let light = mix(0.45, 1, smooth(-0.9, 0.5, y)) * mix(0.6, 1, smooth(0.5, 0.95, p[1])) * mix(0.7, 1, smooth(-0.3, 0.1, p[2]));
      for (const other of leaves) if (other !== bunch) light *= mix(0.3, 1, smooth(0.98, 1.24, Math.hypot(...within(other, p))));
      // Where a bunch turns away from us it gets a line around it, or it would fade into the page.
      s.dot(LEAF, p, { n: normal, tone: mix(0.42, 0.16, smooth(0.05, 0.4, normal[2])), hide: 0.044, order, a: light, b: s.between(-1, 1), store: store(bunch, p) });
      left--;
      if (light > 0.5 && normal[2] > 0.3) spots.push({ p, order });
    }
  });
  // Ripe figs, in pairs, as they grow on a banyan.
  for (let i = 0; i + 7 < figs && spots.length; i += 8) {
    const { p, order } = spots[Math.floor(s.rand() * spots.length)];
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 2, q: Vec3 = [p[0] + (k < 4 ? -0.0065 : 0.0065) + 0.0022 * Math.cos(a), p[1] + 0.0022 * Math.sin(a), p[2] + 0.02];
      s.dot(FIG, q, { tone: 1, order, store: store(leaves[order], q) });
    }
  }
}

/** `lee` is the side the wind blows to. */
export function drawAround(s: Stipple, lee: number): void {
  for (let i = 0; i < 26; i++) {
    const r = Math.sqrt((i + 0.5) / 26) * 0.013, a = i * GOLDEN;
    s.dot(SEED, [Math.cos(a) * r, 0.012 + Math.sin(a) * r, 0.02], { tone: 1 });
  }
  // Leaves that have let go. Each is a few dots in the shape of one.
  for (let i = 0; i < 8; i++) {
    const x = s.between(-0.9, 0.9) - (lee * DRIFT) / 2, y = s.between(0.55, 0.95), z = s.between(0.1, 0.4);
    for (let k = 0; k < 9; k++) {
      const u = (k / 8) * 2 - 1;
      s.dot(FALLING, [x, y, z], { tone: 1, order: i, a: u, b: 0.45 * (1 - u * u) * (k % 2 ? 1 : -1) });
    }
  }
  // The ground gets the rest, in an oval as wide as the tree.
  for (let i = 0; s.left; i++) {
    const [u, v] = s.even(i), r = Math.sqrt(u), a = v * 2 * Math.PI;
    s.dot(GROUND, [Math.cos(a) * r * 1.16, 0, Math.sin(a) * r * 0.56 - 0.05], { a: r });
  }
}
