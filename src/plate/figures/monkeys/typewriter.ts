import type { Vec3 } from '../../stipple';
import { IRON, WOOD } from './monkey';
import { CARRIAGE, KEY, PAGE, STILL } from './parts';
import { LINE, type Sketch } from './sketch';

// A typewriter on a crate, with a sheet of paper in it. We see it from behind, so what tells you what it is are the keys that stick
// out in front of it, the roller with its two knobs, and the paper.

/** How high the crate is, and half the width of the typewriter. */
const TOP = 0.34, HALF = 0.14;
/** Its body seen from the side: how far back, and how high. In front of that is a low part with the keys. */
const BODY = [[0.155, 0.02], [0.35, 0.02], [0.36, 0.07], [0.345, 0.15], [0.315, 0.185], [0.215, 0.185], [0.185, 0.16], [0.165, 0.08]] as const;
const DECK = [[-0.005, 0.014], [0.18, 0.014], [0.18, 0.085], [0.01, 0.034]] as const;
/** The roller that the paper goes around: how far back, how high, half its length and its radius. */
const ROLLER = { z: 0.262, y: TOP + 0.222, half: 0.165, radius: 0.03 };
const KNOB = 0.042;
/** Where the paper comes out. */
export const SLOT: Vec3 = [0, ROLLER.y + ROLLER.radius * 0.6, ROLLER.z + 0.02];
/** The keys: how many in a row, how far apart, and where the first row is. Every row is further back and higher up than the last. */
export const KEYS = { columns: 9, rows: 4, wide: 0.029, back: 0.037, up: 0.017, first: [0.022, TOP + 0.078] as const };

/** A sheet of paper: half its width and its height once it's up in the air, and the same when it's in the typewriter and full. */
export const SHEET = { wide: 0.31, high: 0.78 }, TYPED = { wide: 0.125, high: 0.253 };
/**
 * Discs hide what is behind it: large ones for up in the air, and small ones for in the typewriter. How high the first and the last
 * line of them is, and in every other line, how many there are and how far they go to the sides. There are no gaps between them,
 * and no pattern with fewer discs can do that.
 */
export const COVERS = [
  { hide: 0.16, b: 1, lines: 7, from: 0.05 / SHEET.high, across: [[5, 1 - 0.06 / SHEET.wide], [6, 1 - 0.05 / SHEET.wide]] },
  { hide: 0.11, b: 0.5, lines: 3, from: 0.04 / TYPED.high, across: [[4, 1 - 0.03 / TYPED.wide], [3, 1 - 0.05 / TYPED.wide]] },
] as const;

type Profile = readonly (readonly [number, number])[];

const inside = (profile: Profile, z: number, y: number) => {
  let odd = false;
  profile.forEach(([z1, y1], i) => {
    const [z2, y2] = profile[(i + 1) % profile.length];
    if (y1 > y !== y2 > y && z < ((z2 - z1) * (y - y1)) / (y2 - y1) + z1) odd = !odd;
  });
  return odd;
};

/** Something that looks the same from its left to its right end. */
function drawBlock(s: Sketch, profile: Profile, half: number, dense: number): void {
  const zs = profile.map(([z]) => z), ys = profile.map(([, y]) => y), z0 = Math.min(...zs), z1 = Math.max(...zs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  for (const x of [-half, half]) {
    s.path(STILL, [...profile, profile[0]].map(([z, y]): Vec3 => [x, TOP + y, z]), { hide: 0.02 });
    s.face(STILL, [x, TOP + y0, z0], [0, 0, z1 - z0], [0, y1 - y0, 0], { n: [Math.sign(x), 0, 0], b: IRON }, dense, (u, v) => inside(profile, z0 + (z1 - z0) * u, y0 + (y1 - y0) * v));
  }
  profile.forEach(([z, y], i) => {
    const [z2, y2] = profile[(i + 1) % profile.length], long = Math.hypot(z2 - z, y2 - y);
    s.face(STILL, [-half, TOP + y, z], [2 * half, 0, 0], [0, y2 - y, z2 - z], { n: [0, (z - z2) / long, (y2 - y) / long], b: IRON }, dense);
  });
}

function drawMachine(s: Sketch): void {
  const near = s.size > 0.55;
  drawBlock(s, BODY, HALF, near ? 1.5 : 1);
  if (near) drawBlock(s, DECK, HALF, 0.8);
  // The edges on its back, and a panel in the middle of it.
  for (const [z, y] of [BODY[1], BODY[4], BODY[5]]) s.path(STILL, [[-HALF, TOP + y, z], [HALF, TOP + y, z]], { hide: 0.02 });
  if (s.size > 0.7) {
    const at = (x: number, k: number): Vec3 => [x, TOP + 0.052 + 0.075 * k, 0.3625 - 0.012 * k];
    s.path(STILL, [at(-0.1, 0), at(0.1, 0), at(0.1, 1), at(-0.1, 1), at(-0.1, 0)], { tone: 0.9 });
  }

  const { z, y, half, radius } = ROLLER;
  if (near) for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 2 * Math.PI, n: Vec3 = [0, Math.cos(a), Math.sin(a)];
    s.path(CARRIAGE, [[-half, y + radius * n[1], z + radius * n[2]], [half, y + radius * n[1], z + radius * n[2]]], { n, b: 0.2, tone: 0 });
  }
  s.rod(CARRIAGE, [-half, y, z], [half, y, z], 2.1 * radius);
  // Its outline, and a knob at each end.
  for (const [dy, dz] of [[radius, 0], [-radius * 0.9, radius * 0.4]]) s.path(CARRIAGE, [[-half, y + dy, z + dz], [half, y + dy, z + dz]], { hide: 0.01 });
  for (const x of [-half - 0.03, half + 0.03]) {
    s.draw(CARRIAGE, t => [x, y + KNOB * Math.cos(t * 2 * Math.PI), z + KNOB * Math.sin(t * 2 * Math.PI)], { hide: 0.012 });
    if (near) s.draw(CARRIAGE, t => [x - Math.sign(x) * 0.026, y + KNOB * Math.cos(t * 2 * Math.PI), z + KNOB * Math.sin(t * 2 * Math.PI)], { hide: 0.012 });
    if (near) for (let i = 0; i < 8; i++) s.dot(CARRIAGE, [x, y + KNOB * 0.75 * Math.sqrt(i / 8) * Math.cos(i * 2.4), z + KNOB * 0.75 * Math.sqrt(i / 8) * Math.sin(i * 2.4)], { n: [Math.sign(x), 0, 0], b: 0.4 });
    s.dot(CARRIAGE, [x, y, z], { hide: 1.9 * KNOB });
  }
  // The lever that pushes it back.
  s.path(CARRIAGE, [[half + 0.01, y - 0.01, z - 0.04], [half + 0.03, y + 0.05, z - 0.085], [half + 0.03, y + 0.075, z - 0.1]]);

  if (near) drawKeys(s);
}

/** Round keys on stalks. The ones closest to us stand out in front of whoever types. */
function drawKeys(s: Sketch): void {
  const { columns, rows, wide, back, up, first } = KEYS;
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < columns; i++) {
      const x = (i - (columns - 1) / 2) * wide, y = first[1] + row * up, z = first[0] + row * back, near = i < 2;
      if (!near && s.size < 0.7) continue;
      // The keys on the far side only show their tops.
      for (const [dx, dz] of near ? [[-0.009, 0], [0, 0.011], [0.009, 0], [0, -0.011], [0, 0]] : [[0, 0.008], [0, -0.008]]) s.dot(KEY, [x + dx, y, z + dz], { tone: 1, hide: near ? 0.016 : 0 });
      if (near && s.size > 0.7) for (const k of [0.25, 0.5, 0.75]) s.dot(KEY, [x, y - 0.034 * k, z + 0.004 * k], { tone: 0.8 });
    }
  }
}

/** It has planks on the sides that we can see. */
function drawCrate(s: Sketch): void {
  const x = 0.19, near = -0.045, far = 0.4;
  const sides = (y: number, z = near): Vec3[] => [[-x, y, z], [-x, y, far], [x, y, far]];
  s.path(STILL, [[-x, TOP, near], [-x, TOP, far], [x, TOP, far], [x, TOP, near], [-x, TOP, near]], { hide: 0.02 });
  for (const y of s.size > 0.6 ? [0.005, 0.105, 0.125, 0.225, 0.245] : [0.12, 0.235]) s.path(STILL, sides(y), { tone: 0.75, hide: 0.02 });
  for (const [cx, cz] of [[-x, near], [-x, far], [x, far]]) s.path(STILL, [[cx, 0, cz], [cx, TOP, cz]], { hide: 0.02 });
  s.face(STILL, [-x, 0, near], [0, 0, far - near], [0, TOP, 0], { n: [-1, 0, 0], b: WOOD }, 0.3);
  s.face(STILL, [-x, 0, far], [2 * x, 0, 0], [0, TOP, 0], { n: [0, 0, 1], b: WOOD }, 0.8);
  s.face(STILL, [-x, TOP, near], [2 * x, 0, 0], [0, 0, far - near], { n: [0, 1, 0], b: 1 }, 0);
}

/** The sheet of paper: across from -1 to 1, and up from 0 to 1. Where that is, how large it is and which way it faces is up to the shader. */
function drawPage(s: Sketch): void {
  const corners = [[-1, 0], [1, 0], [1, 1], [-1, 1], [-1, 0]];
  for (let i = 1; i < corners.length; i++) {
    const [[a, b], [c, d]] = [corners[i - 1], corners[i]];
    s.line(PAGE, (s.size > 0.55 ? LINE : 1.5 * LINE) / 0.62, t => [a + (c - a) * t, b + (d - b) * t, 0], {}, t => [(a + (c - a) * t) / 2, (b + (d - b) * t) * 1.25, 0]);
  }
  for (const { hide, b, lines, from, across } of COVERS) {
    if (b < 1 && s.size < 0.28) continue; // back there you don't see the typewriters
    for (let k = 0; k < lines; k++) {
      const [discs, far] = across[k % 2];
      for (let i = 0; i < discs; i++) s.dot(PAGE, [((2 * i) / (discs - 1) - 1) * far, from + ((1 - 2 * from) * k) / (lines - 1), 0], { b, hide });
    }
  }
  // Further back you can't read what is on it, and lines of dots will do.
  if (s.size < 0.7 && s.size > 0.25) {
    const words = Math.round(4 + 10 * s.size), lines = s.size > 0.55 ? 6 : 3;
    for (let line = 0; line < lines; line++) {
      for (let i = 0; i < words; i++) if ((i * 5 + line * 3) % 7 && (line !== 1 || i < words / 2)) s.dot(PAGE, [-0.8 + (i / (words - 1)) * 1.6, 0.9 - line * 0.145, 0], { b: -1 });
    }
  }
}

export function drawTypewriter(s: Sketch): void {
  if (s.size > 0.35) drawMachine(s);
  if (s.size > 0.5) drawCrate(s);
  s.prune([STILL, CARRIAGE]);
  if (s.size > 0.2) drawPage(s);
}
