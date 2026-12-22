import { mix } from '../../maths';
import { FULL_SIZE, type DotOptions, type Stipple, type Vec3 } from '../../stipple';
import { ADVANCE, glyph } from './font';
import { CASING } from './parts';

// The monitor around the screen. It's drawn the way a carpenter draws a cupboard: the front is
// exactly as it is, so that the screen can be read, and the rest runs off to the back at a slant.

/** Half the size of the opening in the front, and how far its sides bulge, like those of an old tube. */
export const OPENING = { x: 0.834, y: 0.632, bow: 0.028 };
/** How far a slope runs round the opening. */
const SLOPE = 0.045;
const FRONT = { x: 0.955, top: 0.762, bottom: -0.872, z: 0.07 };
/** The chin below the screen has the knobs on it. */
const CHIN = -0.776;
const DESK = -1.09;

/**
 * The body behind the front: a wide part, and a narrower one for the end of the tube. `from` and
 * `to` are how far back it is in sight. What comes before that is hidden by the part in front of it.
 */
const WIDE = { x: 0.93, top: 0.737, bottom: -0.83, from: 0.09, to: 0.36 };
const REAR = { x: 0.87, top: 0.68, bottom: -0.66, from: 0.58, to: 0.98 };

type Path = (t: number) => Vec3;

/** A place `back` units behind the front. */
const deep = (x: number, y: number, back: number): Vec3 => [x + back * 0.55, y + back * 0.45, FRONT.z - back];

const straight = (a: Vec3, b: Vec3): Path => t => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** The four sides and four round corners of a box, clockwise from the top left. */
function outline(x: number, top: number, bottom: number, r: number, z: number, bow = 0): Path[] {
  const side = (x1: number, y1: number, x2: number, y2: number, nx: number, ny: number): Path => t => {
    const out = bow * 4 * t * (1 - t);
    return [mix(x1, x2, t) + nx * out, mix(y1, y2, t) + ny * out, z];
  };
  const corner = (cx: number, cy: number, from: number): Path => t => {
    const a = ((from + t) * Math.PI) / 2;
    return [cx + r * Math.sin(a), cy + r * Math.cos(a), z];
  };
  return [
    side(-x + r, top, x - r, top, 0, 1), corner(x - r, top - r, 0),
    side(x, top - r, x, bottom + r, 1, 0), corner(x - r, bottom + r, 1),
    side(x - r, bottom, -x + r, bottom, 0, -1), corner(-x + r, bottom + r, 2),
    side(-x, bottom + r, -x, top - r, -1, 0), corner(-x + r, top - r, 3),
  ];
}

export function drawCasing(s: Stipple): void {
  const lines = (paths: Path[], o: DotOptions = {}, gap = 0.0105) => paths.forEach(path => s.line(CASING, gap, path, { tone: 1, ...o }));
  const { bow } = OPENING;

  // The opening, the slope around it, and the front.
  const inner = (r: number) => outline(OPENING.x - bow, OPENING.y - bow, -OPENING.y + bow, r, 0, bow);
  const outer = (r: number) => outline(OPENING.x + SLOPE, OPENING.y + SLOPE, -OPENING.y - SLOPE, r, FRONT.z);
  lines(inner(0.06));
  lines(outer(0.075));
  lines(outline(FRONT.x, FRONT.top, FRONT.bottom, 0.055, FRONT.z));
  lines([straight([-FRONT.x, -0.712, FRONT.z], [FRONT.x, -0.712, FRONT.z])], { tone: 0.45 }, 0.018);

  // The slope catches the light on the sides that face it.
  const facing: Vec3[] = [[0, -0.8, 0.6], [-0.8, 0, 0.6], [0, 0.8, 0.6], [0.8, 0, 0.6]];
  facing.forEach((n, side) => {
    const from = inner(0.01)[side * 2], to = outer(0.01)[side * 2];
    const rays = Math.round((side % 2 ? 52 : 70) * Math.sqrt(s.count / FULL_SIZE));
    for (let i = 0; i < rays; i++) {
      const t = (i + 0.5) / rays;
      for (const k of [0.25, 0.5, 0.75]) s.dot(CASING, straight(from(t), to(t))(k), { n });
    }
  });

  // The front.
  const front = s.share(0.052);
  for (let k = 0, i = 0; k < front; i++) {
    const [a, b] = s.even(i), x = mix(-FRONT.x, FRONT.x, a) * 0.985, y = mix(FRONT.bottom + 0.014, FRONT.top - 0.014, b);
    if (Math.abs(x) < OPENING.x + SLOPE + 0.012 && Math.abs(y) < OPENING.y + SLOPE + 0.012) continue;
    s.dot(CASING, [x, y, FRONT.z], { n: [0, 0, 1], hide: 0.03 });
    k++;
  }

  // The body, of which the top and the right side are in sight. Lines that run off to the back
  // are longer than they look, so their dots are further apart.
  for (const { x, top, bottom, from, to } of [WIDE, REAR]) {
    lines([[-x, top], [x, top], [x, bottom]].map(([x, y]) => straight(deep(x, y, from), deep(x, y, to))), {}, 0.018);
    lines([straight(deep(-x, top, to), deep(x, top, to)), straight(deep(x, top, to), deep(x, bottom, to))]);
  }
  // The side is in the shade, so it's hatched.
  const rows = Math.round(50 * Math.sqrt(s.count / FULL_SIZE));
  for (const [part, gap] of [[WIDE, 0.032], [REAR, 0.046]] as const) {
    for (let i = 0; i < rows; i++) {
      const y = mix(part.bottom, part.top, (i + 1) / (rows + 1));
      lines([straight(deep(part.x, y, part.from), deep(part.x, y, part.to))], { tone: 0.2, n: [1, 0, 0] }, gap);
    }
  }
  const above = s.share(0.018);
  for (let k = 0; k < above; k++) {
    const [a, b] = s.even(k);
    s.dot(CASING, deep(mix(-WIDE.x, WIDE.x, a), WIDE.top, mix(WIDE.from, WIDE.to, b)), { n: [0, 1, 0] });
  }
  // Ribs that let the heat out.
  for (let i = 1; i < 28; i++) {
    const x = mix(-REAR.x, REAR.x, i / 28);
    lines([straight(deep(x, REAR.top, REAR.from), deep(x, REAR.top, REAR.to - 0.08))], { tone: 0.6 }, 0.02);
  }

  // Knobs, a light, and the name of the make.
  const z = FRONT.z + 0.01;
  for (const x of [0.33, 0.42, 0.51, 0.6]) {
    lines(outline(0.024, 0.012, -0.012, 0.012, z).map((path): Path => t => {
      const [a, b] = path(t);
      return [x + a, CHIN + b, z];
    }));
  }
  const circle = (x: number, r: number): Path => t => [x + r * Math.sin(t * 2 * Math.PI), CHIN + r * Math.cos(t * 2 * Math.PI), z];
  lines([circle(0.83, 0.034), circle(0.83, 0.02)]);
  lines([circle(0.725, 0.004), circle(0.725, 0.012)], { a: 1 }, 0.008);
  [...'SYNTHXX'].forEach((character, i) => {
    for (const [x, y] of glyph(character)) s.dot(CASING, [-0.85 + (i * ADVANCE + x) * 0.0082, CHIN + y * 0.0082, z], { tone: 0.9 });
  });

  // The foot it stands on. The neck starts a little lower than the front ends, because it's further away.
  const middle = 0.03, back = -0.12, top = FRONT.bottom - 0.04;
  const oval = (rx: number, ry: number, y: number, from = 0, to = 1): Path => t => {
    const a = mix(from, to, t) * 2 * Math.PI;
    return [middle + rx * Math.cos(a), y + ry * Math.sin(a), back - ry * Math.sin(a)];
  };
  const waist = DESK + 0.1;
  lines([
    ...[-1, 1].map((side): Path => t => [middle + side * mix(0.31, 0.22, t ** 0.6), mix(top, waist, t), back]),
    oval(0.22, 0.026, waist, 0.5, 1),
    oval(0.5, 0.058, DESK + 0.075),
    oval(0.5, 0.058, DESK + 0.045, 0.5, 1),
  ]);
  const neck = s.share(0.011);
  for (let k = 0; k < neck; k++) {
    const [a, b] = s.even(k), across = a * 1.94 - 0.97;
    s.dot(CASING, [middle + across * mix(0.31, 0.22, b ** 0.6), mix(top, waist, b), back + 0.02], { n: [across, -0.5, 0.6], hide: 0.045 });
  }

  // Its shadow on the desk.
  const shadow = s.share(0.015);
  for (let k = 0; k < shadow; k++) {
    const [a, b] = s.even(k), r = Math.sqrt(a), angle = b * 2 * Math.PI;
    s.dot(CASING, [0.13 + 0.72 * r * Math.cos(angle), DESK + 0.028 * r * Math.sin(angle), -0.2], { tone: 0.55 * (1 - r) + 0.08 });
  }
}
