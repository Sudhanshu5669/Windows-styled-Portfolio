// The skeleton of the tree, and how it grows: where every branch, root and bunch of leaves is at any age.
//
// The age goes from 0, when all there is is a seed, to 1, which is the tree of today. Everything follows from
// that one number, so the tree can also grow backwards.

import { shape, type Shape } from '../../limb';
import { mix, smooth } from '../../maths';
import { Rig, type Curve } from '../../rig';
import type { Vec3 } from '../../stipple';

/** Anything that gets longer: the first trunk, a branch, or a root on its way down. */
export interface Wood {
  readonly curve: Curve;
  readonly shape: Shape;
  /** How it's drawn. Some branches only show while the leaves in front of them are still small. */
  readonly look: 'trunk' | 'branch' | 'hidden' | 'cord' | 'open';
  /** Its joints once it's grown. */
  path: Vec3[];
  /** What it grows from, how many joints along that is, and where that is once it's grown. */
  readonly on?: Wood;
  at: number;
  foot: Vec3;
  /** The ages at which it starts to grow, and at which it's as long as it gets. */
  from: number;
  to: number;
  /** The ages between which it gets thick, and how thin it is before that. */
  thickens: readonly [number, number];
  readonly thin: number;
  /** How much of it there is now. */
  long: number;
}

/** What grows on a branch without getting any longer: a bunch of leaves, or of thin roots. */
export interface Bunch {
  readonly on: Wood;
  /** How many joints along the branch it is, and where that is once it's grown. */
  readonly at: number;
  readonly foot: Vec3;
  readonly middle: Vec3;
  readonly size: number;
  /** The ages at which it appears, and at which it's as large as it gets. */
  readonly from: number;
  readonly to: number;
}

/** A trunk to point at. */
export interface Trunk {
  readonly wood: Wood;
  /** Where it stands, and half its width. */
  readonly x: number;
  readonly thick: number;
}

/** Wood is never shorter than this part of itself, or it wouldn't point anywhere. */
const LEAST = 0.004;

/** How far out the last trunks stand, and the root that is still in the air. The leaves end a little further. */
const EDGE = 0.93;
const OPEN = 1.02;
/** The least room there is between two trunks, unless there are too many of them. */
const GAP = 0.03;

/** Roots that run along the ground from the first trunk. */
const ROOTS = 12;

/** The branches on one side: where they go, how thick they are at both ends, how far up the trunk they start, and when they grow. */
const BRANCHES: { path: Vec3[]; thick: readonly [number, number]; at: number; grows: readonly [number, number] }[] = [
  // Two go up, and three reach out to where the roots come down.
  { path: [[0.02, 0.46, 0], [0.09, 0.68, -0.02], [0.17, 0.87, -0.02], [0.23, 1.02, -0.02]], thick: [0.055, 0.012], at: 3.6, grows: [0.1, 0.4] },
  { path: [[0.04, 0.42, -0.02], [0.2, 0.62, -0.07], [0.41, 0.77, -0.1], [0.62, 0.88, -0.12]], thick: [0.06, 0.012], at: 3.3, grows: [0.14, 0.55] },
  { path: [[0.05, 0.4, 0.03], [0.25, 0.53, 0.13], [0.51, 0.585, 0.21], [0.77, 0.575, 0.26], [0.98, 0.6, 0.28]], thick: [0.06, 0.014], at: 3, grows: [0.18, 0.86] },
  { path: [[0.06, 0.42, 0], [0.29, 0.57, 0], [0.56, 0.62, 0], [0.83, 0.61, 0], [1.05, 0.63, 0]], thick: [0.07, 0.016], at: 3.1, grows: [0.16, 0.9] },
  { path: [[0.05, 0.42, -0.03], [0.26, 0.56, -0.13], [0.5, 0.6, -0.22], [0.76, 0.6, -0.28], [0.95, 0.62, -0.3]], thick: [0.055, 0.014], at: 3, grows: [0.2, 0.86] },
];
/** Which of them the roots come down from, one after another. */
const HANGS = [3, 2, 4, 2, 3, 4];

/** Bunches of leaves on one side: where they are, and how large. */
const LEAVES: readonly (readonly [x: number, y: number, z: number, size: number])[] = [
  [0.24, 1.0, 0.04, 0.215], [0.23, 0.95, -0.24, 0.21], [0.46, 0.95, -0.03, 0.215], [0.24, 0.8, 0.24, 0.18],
  [0.45, 0.84, 0.21, 0.195], [0.66, 0.86, 0.03, 0.205], [0.64, 0.84, -0.25, 0.2], [0.65, 0.755, 0.27, 0.17],
  [0.83, 0.76, 0.12, 0.185], [0.83, 0.77, -0.2, 0.18], [0.96, 0.69, -0.02, 0.165], [0.87, 0.675, 0.29, 0.145], [1.0, 0.615, 0.14, 0.125],
];
const MIDDLE: typeof LEAVES = [[0, 1.02, -0.06, 0.235], [0.01, 0.89, 0.2, 0.2], [-0.02, 0.73, 0.16, 0.165]];
/** Tufts of thin roots, on both sides together. */
const TUFTS = 16;

/** Half the width of a trunk after so many months. Like any tree, it gets there quickly at first and then takes its time. */
export const thickness = (months: number) => Math.min(0.17, 0.0165 + 0.0205 * Math.sqrt(months));

export class Tree {
  readonly rig = new Rig();
  readonly wood: Wood[] = [];
  readonly leaves: Bunch[] = [];
  readonly tufts: Bunch[] = [];
  /** In the order they were asked for, and then the root that is still in the air. */
  readonly trunks: Trunk[] = [];
  /** Not limbs: a joint for every bunch of leaves and every tuft, and one for every piece of wood that says how thick it is, whether
   *  you can see it and how long it is, next to what it will be. */
  readonly crown: Curve;
  readonly fringe: Curve;
  readonly girth: Curve;

  /** `months` says how old every trunk is. The first one stands in the middle. */
  constructor(months: readonly number[]) {
    const { rig, wood } = this;
    const grow = (look: Wood['look'], joints: number, shape: Shape, from: number, to: number, more: Partial<Wood> = {}): Wood => {
      const piece: Wood = {
        look, curve: rig.curve(joints), shape, path: [], at: 0, foot: [0, 0, 0], from, to, thickens: [from, to + 0.1], thin: 0.12, long: 1, ...more,
      };
      wood.push(piece);
      return piece;
    };

    // All of the limbs first. The rig has to have them before any of them moves.
    const thick = thickness(months[0]);
    const first = grow('trunk', 5, shape([[0, 2.3], [0.22, 1.62], [0.6, 1.2], [1.3, 0.97], [2.2, 0.93], [3, 1.12], [3.6, 1.6], [4, 2.1]], thick), 0, 0.3, { thickens: [0.06, 0.66] });
    first.path = [[0, -0.012, 0], [-0.006, 0.13, 0], [0.006, 0.26, 0], [-0.004, 0.39, 0], [0, 0.53, 0]];
    const roots = Array.from({ length: ROOTS }, (_, i) => {
      const a = mix(-0.3, Math.PI + 0.3, (i + 0.5) / ROOTS) + 0.1 * Math.sin(i * 5), reach = thick * (2.9 + 0.8 * Math.sin(i * 2.3));
      const root = grow('cord', 4, shape([[0, 0.006], [3, 0.004]]), 0.06, 0.34, { on: first, at: 0.1 });
      root.path = [0.08, 0.4, 0.74, 1].map((t, k): Vec3 => [
        -Math.cos(a) * reach * t, 0.05 * (1 - t) - 0.004, Math.sin(a) * reach * 0.8 * t + 0.014 * Math.sin(k * 3 + i),
      ]);
      return root;
    });
    const branches = [-1, 1].map(side => BRANCHES.map(({ path, thick: [a, b], at, grows: [from, to] }, i) => {
      const last = path.length - 1;
      const branch = grow(i < 2 ? 'hidden' : 'branch', path.length, shape([[0, a], [last / 2, mix(a, b, 0.45)], [last, b]]), from, to, { on: first, at });
      // Nothing that grows is quite the same on both sides.
      branch.path = path.map(([x, y, z], k): Vec3 => [
        side * (x + 0.012 * Math.sin(k * 2.1 + i + side)), y + 0.014 * Math.sin(k * 1.7 + i * 2 + side * 2), z + 0.02 * Math.sin(k * 2.9 + i + side * 3),
      ]);
      return branch;
    }));
    const all = branches.flat();

    // The other trunks, on either side in turn, so the thickest are the closest to the first one. If there isn't enough room
    // for them and a gap between each two, all of them get thinner.
    const inner = thick + 0.13;
    const others = months.slice(1).map((age, i) => ({ side: i % 2 ? 1 : -1, slot: i >> 1, thick: thickness(age) }));
    const needed = [-1, 1].map(side => others.reduce((sum, other) => sum + (other.side === side ? 2 * other.thick + GAP : 0), 0));
    const squeeze = Math.min(1, (EDGE - inner) / Math.max(...needed, GAP));
    const down = others.map(({ side, slot, thick: full }) => {
      const thick = full * squeeze, on = branches[(side + 1) / 2][HANGS[slot % HANGS.length]];
      return { side, thick, root: grow('trunk', 5, shape([[0, 1.7], [0.5, 1.08], [2, 0.95], [3.4, 1.05], [4, 1.75]], thick), 0, 0, { on, thin: Math.min(1, 0.008 / thick) }) };
    });
    const open = grow('open', 6, shape([[0, 0.013], [2, 0.0085], [4, 0.0065], [5, 0.001]]), 0, 0, { on: branches[1][3], thin: 1 });
    this.crown = rig.curve(2 * LEAVES.length + MIDDLE.length);
    this.fringe = rig.curve(TUFTS);
    this.girth = rig.curve(wood.length);

    // From here on they can move. What hangs from a branch needs to know where that is.
    for (const piece of [first, ...roots, ...all]) {
      piece.path.forEach(([x, y, z], i) => rig.put(piece.curve.first + i, x, y, z));
      if (piece.on) piece.foot = rig.find(piece.on.curve, 0, piece.at, 0);
    }
    this.trunks.push({ wood: first, x: 0, thick });
    const places = [-1, 1].map(side => {
      const mine = down.filter(other => other.side === side), room = EDGE - inner - mine.reduce((sum, { thick }) => sum + 2 * thick, 0);
      let x = inner;
      return mine.map(({ thick }) => {
        const at = x + thick;
        x += 2 * thick + room / Math.max(1, mine.length - 1);
        return side * at;
      });
    });
    down.forEach(({ side, thick, root }, i) => {
      const x = places[(side + 1) / 2][i >> 1];
      this.hang(root, x, -0.01, i * 1.9);
      root.to = root.from + 0.12;
      root.thickens = [root.to, root.to + 0.13];
      this.trunks.push({ wood: root, x, thick });
    });
    this.hang(open, OPEN, 0.2, 5);
    open.to = 1;
    this.trunks.push({ wood: open, x: OPEN, thick: 0.013 });

    // The ones in the middle are there from the start, at the top of the trunk. The others wait for a branch.
    const top = rig.find(first.curve, 0, 4, 0);
    MIDDLE.forEach(([x, y, z, size], i) => {
      this.leaves.push({ on: first, at: 4, foot: top, middle: [x, y, z], size, from: 0.03 + 0.05 * i, to: 0.5 });
    });
    LEAVES.forEach(([x, y, z, size], i) => {
      const pair = branches.map((mine, k) => {
        const side = k ? 1 : -1, off = (n: number) => 0.016 * Math.sin(i * 7.3 + n * 2.1 + side * 4);
        const middle: Vec3 = [side * x + off(1), y + off(2), z + off(3)];
        return { middle, size: size * (1 + 2 * off(4)), ways: mine.map(branch => this.nearest(branch, middle)) };
      });
      // They grow on the closest branch, which has to be the same one on both sides, or one side would be ahead of the other.
      const far = BRANCHES.map((_, b) => pair[0].ways[b].far + pair[1].ways[b].far), best = far.indexOf(Math.min(...far));
      pair.forEach(({ middle, size, ways }, k) => {
        const on = branches[k][best], { at, foot } = ways[best], there = this.reaches(on, at);
        // They start before the branch has got that far, so its end never looks bare.
        this.leaves.push({ on, at, foot, middle, size, from: Math.max(on.from + 0.02, there - 0.2), to: Math.min(1, there + 0.12) });
      });
    });
    for (let i = 0; i < TUFTS; i++) {
      const side = i % 2 ? 1 : -1, on = branches[(side + 1) / 2][2 + ((i >> 1) % 3)];
      const at = this.above(on, 0.27 + 0.1 * (i >> 1) + 0.03 * Math.sin(i * 3.7)), foot = rig.find(on.curve, 0, at, 0);
      this.tufts.push({ on, at, foot, middle: foot, size: 0.125 + 0.035 * Math.sin(i * 2.9), from: this.reaches(on, at) + 0.04, to: this.reaches(on, at) + 0.18 });
    }
    this.pose(1);
  }

  /** Lets a root hang from its branch at `x`, down to `end`. */
  private hang(root: Wood, x: number, end: number, seed: number): void {
    const { curve } = root.on!, joints = root.curve.last - root.curve.first;
    root.at = this.above(root.on!, Math.abs(x));
    root.foot = this.rig.find(curve, 0, root.at, 0);
    const [top, high, z] = root.foot;
    root.path = Array.from({ length: joints + 1 }, (_, i): Vec3 => {
      const t = i / joints, free = 0.012 * Math.sin(t * Math.PI);
      return [mix(top, x, t) + free * Math.sin(seed * 2.3 + t * 5), mix(high, end, t), z + free * Math.sin(seed + t * 4)];
    });
    root.from = this.reaches(root.on!, root.at) + 0.01;
  }

  /** How many joints along a branch it is to a place that far from the middle. */
  private above({ curve }: Wood, x: number): number {
    return search(0, curve.last - curve.first, u => Math.abs(this.rig.find(curve, 0, u, 0)[0]) < x);
  }

  /** The age at which wood has grown as far as this. */
  private reaches({ curve, from, to }: Wood, at: number): number {
    return search(from, to, age => smooth(from, to, age) < at / (curve.last - curve.first));
  }

  /** The place on a branch that is the closest to another one, and how far away it is. */
  private nearest({ curve }: Wood, [x, y, z]: Vec3): { far: number; at: number; foot: Vec3 } {
    let best = { far: Infinity, at: 0, foot: [0, 0, 0] as Vec3 };
    for (let at = 0.5; at <= curve.last - curve.first; at += 0.1) {
      const foot = this.rig.find(curve, 0, at, 0), far = Math.hypot(foot[0] - x, foot[1] - y, foot[2] - z);
      if (far < best.far) best = { far, at, foot };
    }
    return best;
  }

  /** Where a place on some wood is now. If that hasn't grown so far yet, it's the end of it. */
  private find({ curve, long }: Wood, at: number): Vec3 {
    return this.rig.find(curve, 0, Math.min(curve.last - curve.first, at / long), 0);
  }

  /** Puts everything where it is at this age. */
  pose(age: number): void {
    const { rig, girth } = this;
    this.wood.forEach((piece, i) => {
      const { curve: { first, last }, path, on, at, foot, from, to, thickens: [slim, full], thin } = piece, bones = last - first;
      piece.long = Math.max(LEAST, smooth(from, to, age));
      const [x, y, z] = on ? this.find(on, at) : foot;
      for (let k = 0; k <= bones; k++) {
        const u = piece.long * k, j = Math.min(bones - 1, Math.floor(u)), a = path[j], b = path[j + 1];
        rig.put(first + k, x - foot[0] + mix(a[0], b[0], u - j), y - foot[1] + mix(a[1], b[1], u - j), z - foot[2] + mix(a[2], b[2], u - j));
      }
      // Before it grows there is nothing to see of it. It's still not without any thickness: its outline couldn't be worked out then.
      const shown = smooth(from, from + 0.04, age);
      rig.put(girth.first + i, mix(0.03, 1, shown) * mix(thin, 1, smooth(slim, full, age)), shown, piece.long);
    });
    const place = ({ on, at, foot, middle, size, from, to }: Bunch, joint: number) => {
      const [x, y, z] = this.find(on, at), grown = smooth(from, to, age);
      // It's nearly as large as it gets long before it is where it belongs.
      rig.put(joint, x + (middle[0] - foot[0]) * grown, y + (middle[1] - foot[1]) * grown, z + (middle[2] - foot[2]) * grown, Math.sqrt(grown) * size);
    };
    this.leaves.forEach((bunch, i) => place(bunch, this.crown.first + i));
    this.tufts.forEach((tuft, i) => place(tuft, this.fringe.first + i));
  }
}

/** Where between `a` and `b` something stops being true. */
function search(a: number, b: number, still: (x: number) => boolean): number {
  for (let i = 0; i < 20; i++) {
    const x = (a + b) / 2;
    if (still(x)) a = x;
    else b = x;
  }
  return a;
}
