import type { Vec3 } from '../../stipple';
import { ARM, BODY, EYE, HEAD, MOUTH, OUTLINE, STILL, TAIL } from './parts';
import { LINE, type Sketch } from './sketch';
import { YAW } from './space';

// One monkey, sitting on a stool. All places are its own (see space.ts), except for those on its head.

/** What something is made of: how light it is, from 0 to 1. */
export const FUR = 0, IRON = 0.12, WOOD = 0.7, SKIN = 1;

/** How large its head is. Places on it are counted in this, from its middle. */
export const HEAD_SIZE = 0.15;
/** Where its head, its hips and its shoulders are while it types. */
export const HEAD_AT: Vec3 = [0, 0.772, -0.175], HIPS: Vec3 = [0, 0.33, -0.29], SHOULDER: Vec3 = [0.108, 0.6, -0.235];
/** One bone of an arm. */
export const BONE = 0.23;

/** Round things that need an outline, and where their middle is. */
export const SKULL = 0, SNOUT = 1, BELLY = 2, CHEST = 3;
export const SNOUT_AT: Vec3 = [0, -0.37, 0.62];
const SNOUT_SIZE: Vec3 = [0.55, 0.41, 0.52];
export const BELLY_AT: Vec3 = [0, 0.455, -0.265], CHEST_AT: Vec3 = [0, 0.588, -0.24];
const BELLY_SIZE: Vec3 = [0.135, 0.15, 0.125], CHEST_SIZE: Vec3 = [0.118, 0.1, 0.1];
/** How an outline says which of them it belongs to. */
const outlineOf = (thing: number) => thing / 10;

/** The light part of its face, seen from the front: a patch around each eye, and one around its mouth. Middle and radius. */
const PATCHES = [[0.33, 0.2, 0.42, 0.42], [-0.33, 0.2, 0.42, 0.42], [0, -0.44, 0.63, 0.46]] as const;
const inFace = (x: number, y: number) => PATCHES.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1);

/** Where that ends, in this direction from the middle of the face. */
function edgeOfFace(angle: number): readonly [number, number] {
  const dx = Math.sin(angle), dy = Math.cos(angle), middle = -0.1;
  let far = 0;
  for (const [cx, cy, rx, ry] of PATCHES) {
    // A ray from the middle leaves this patch at the larger root of at² + 2bt + c.
    const a = (dx / rx) ** 2 + (dy / ry) ** 2, b = (-cx * dx) / rx ** 2 + ((middle - cy) * dy) / ry ** 2;
    const c = (cx / rx) ** 2 + ((middle - cy) / ry) ** 2 - 1, root = b * b - a * c;
    if (root > 0) far = Math.max(far, (Math.sqrt(root) - b) / a);
  }
  return [dx * far, middle + dy * far];
}

/** On the front of its skull, or of its snout, a little above it so that lines lie on top. */
const onSkull = (x: number, y: number): Vec3 => [x, y, Math.sqrt(Math.max(0.02, 1 - x * x - y * y)) + 0.03];
const onSnout = (x: number, y: number): Vec3 => {
  const [rx, ry, rz] = SNOUT_SIZE, [, cy, cz] = SNOUT_AT;
  return [x, y, cz + rz * Math.sqrt(Math.max(0.02, 1 - (x / rx) ** 2 - ((y - cy) / ry) ** 2)) + 0.03];
};

/** Half of the width and of the height of an eye. */
const EYE_SIZE = [0.18, 0.225] as const;

/** Whether a place is inside of something round. */
const within = (p: Vec3, middle: Vec3, radius: Vec3) => ((p[0] - middle[0]) / radius[0]) ** 2 + ((p[1] - middle[1]) / radius[1]) ** 2 + ((p[2] - middle[2]) / radius[2]) ** 2 < 0.97;

const circle = (t: number) => [Math.sin(t * 2 * Math.PI), Math.cos(t * 2 * Math.PI)] as const;

function drawHead(s: Sketch): void {
  const { size } = s, space = s.space / HEAD_SIZE;
  // It never turns its back on us. Where the skull and the snout are inside of each other, there is nothing to see.
  s.ball(HEAD, [0, 0, 0], [1, 1, 1], u => (u[2] < -0.5 || within(u, SNOUT_AT, SNOUT_SIZE) ? null : { b: u[2] > 0 && inFace(u[0], u[1]) ? SKIN : FUR }), HEAD_SIZE);
  s.ball(HEAD, SNOUT_AT, SNOUT_SIZE, (u, at) => (u[2] < -0.1 || within(at, [0, 0, 0], [1, 1, 1]) ? null : { b: SKIN }), HEAD_SIZE);
  s.oval(OUTLINE, 0.97, 0.97, 0.16, size > 0.3 ? 6 : 4, { b: outlineOf(SKULL) }, HEAD_SIZE);
  if (size > 0.45) s.oval(OUTLINE, ...([SNOUT_SIZE[0], SNOUT_SIZE[1]] as const), 0.1, 4, { b: outlineOf(SNOUT) }, HEAD_SIZE);
  s.draw(OUTLINE, t => {
    const [x, y] = circle(t);
    return [x, y, 0.2];
  }, { b: outlineOf(SKULL) }, HEAD_SIZE * (size > 0.45 ? 0.9 : 0.6));

  for (const side of [-1, 1]) {
    // An ear is a dish that faces forward, and a little outwards.
    const out: Vec3 = [side * 0.42, 0, 0.907], round: Vec3 = [0.907, 0, side * -0.42];
    const ear = (x: number, y: number, z: number): Vec3 => [side * 1.08 + round[0] * x + out[0] * z, 0.1 + y, -0.08 + round[2] * x + out[2] * z];
    s.draw(HEAD, t => {
      const [x, y] = circle(t);
      return ear(0.43 * x, 0.46 * y, 0.05);
    }, {}, HEAD_SIZE);
    if (size > 0.4) {
      s.draw(HEAD, t => {
        const [x, y] = circle(t);
        return ear(0.27 * x + side * 0.03, 0.3 * y - 0.02, 0.02);
      }, { tone: 0.6 }, HEAD_SIZE * 0.8);
    }
    const dots = Math.max(1, Math.round((Math.PI * 0.43 * 0.46) / (space * space)));
    for (let i = 0; i < dots; i++) {
      const far = Math.sqrt((i + 0.5) / dots), a = i * 2.399963;
      s.dot(HEAD, ear(0.41 * far * Math.cos(a), 0.44 * far * Math.sin(a), 0), { n: out, b: far > 0.72 ? FUR : 0.75 });
    }
    if (size > 0.3) s.dot(HEAD, ear(0, 0, -0.05), { hide: 0.125 });

    // An eye: its edge, and dots all over it. Whether one of those is part of the pupil depends on where it looks.
    if (size > 0.45) {
      s.draw(EYE, t => {
        const [x, y] = circle(t);
        return [EYE_SIZE[0] * x, EYE_SIZE[1] * y, 0];
      }, { b: side }, HEAD_SIZE);
      const dots = Math.round(26 * Math.min(1, size * 1.2));
      for (let i = 0; i < dots; i++) {
        const far = Math.sqrt((i + 0.5) / dots) * 0.86, a = i * 2.399963;
        s.dot(EYE, [EYE_SIZE[0] * far * Math.cos(a), EYE_SIZE[1] * far * Math.sin(a), 1], { b: side });
      }
    } else if (size > 0.13) {
      s.dot(EYE, [0, 0, 2], { b: side, tone: 1 });
    }
  }
  if (size > 0.3) s.draw(HEAD, t => onSkull(...edgeOfFace(t * 2 * Math.PI)), { tone: 0.75 }, HEAD_SIZE * 0.9);
  if (size > 0.45) {
    s.draw(OUTLINE, t => {
      const [x, y] = circle(t);
      return [SNOUT_SIZE[0] * x, SNOUT_SIZE[1] * y, 0.12];
    }, { b: outlineOf(SNOUT), tone: 0.8 }, HEAD_SIZE);
    s.draw(MOUTH, t => [t * 2 - 1, 0, 0], { tone: 0.95 }, HEAD_SIZE * 0.4);
    s.draw(MOUTH, t => [t * 2 - 1, 1, 0], { tone: 0.95 }, HEAD_SIZE * 0.4);
    for (const side of [-1, 1]) s.dot(HEAD, onSnout(side * 0.1, -0.24), { tone: 1 });
    // A tuft of hair.
    for (const x of [-0.16, -0.05, 0.06, 0.17]) s.draw(HEAD, t => [x + (x * 1.1 + 0.05) * t, 0.96 + 0.24 * t * (1 - 0.35 * t), 0.02 - 0.1 * t], { tone: 0.9 }, HEAD_SIZE);
  }
}

function drawBody(s: Sketch): void {
  // Its belly is lighter than its back.
  const look = ([x, y, z]: Vec3) => (z < -0.55 ? null : { b: z > 0.62 && Math.abs(x) < 0.62 && y > -0.85 ? 0.8 : FUR });
  s.ball(BODY, BELLY_AT, BELLY_SIZE, (u, at) => (within(at, CHEST_AT, CHEST_SIZE) ? null : look(u)));
  s.ball(BODY, CHEST_AT, CHEST_SIZE, (u, at) => (within(at, BELLY_AT, BELLY_SIZE) ? null : look(u)));
  s.oval(OUTLINE, BELLY_SIZE[0], BELLY_SIZE[1], 0.15, s.size > 0.3 ? 6 : 3, { b: outlineOf(BELLY) });
  s.oval(OUTLINE, CHEST_SIZE[0], CHEST_SIZE[1], 0.13, s.size > 0.3 ? 4 : 2, { b: outlineOf(CHEST) });
  for (const [thing, at, size, other, otherSize] of [[BELLY, BELLY_AT, BELLY_SIZE, CHEST_AT, CHEST_SIZE], [CHEST, CHEST_AT, CHEST_SIZE, BELLY_AT, BELLY_SIZE]] as const) {
    s.line(OUTLINE, LINE, t => {
      const [x, y] = circle(t);
      return [size[0] * x, size[1] * y, 0.03];
    }, t => {
      const [x, y] = circle(t);
      // Where one of the two is in front of the other, there is no outline.
      return within([size[0] * x, at[1] + size[1] * y, other[2]], other, otherSize) ? null : { b: outlineOf(thing) };
    });
  }
}

/** What the third number of a place on an arm or a tail says: that it's on its edge, or anywhere on it, or else on a hand. */
export const ON_EDGE = 0, ON_LIMB = 1, EDGE = -1, PALM = -2;

/** Both edges of a limb, and dots all over it. `long` is how long it is and `wide` half as wide. */
function drawLimb(s: Sketch, part: number, long: number, wide: number, b: number): void {
  for (const edge of [-1, 1]) s.line(part, LINE / long, t => [edge, t, ON_EDGE], { b }, t => [0, t, 0]);
  const dots = s.size > 0.45 ? Math.round((Math.PI * wide * long) / (s.space * s.space)) : 0;
  for (let i = 0; i < dots; i++) {
    const [u, v] = s.even(i);
    s.dot(part, [Math.cos(Math.PI * v), u, ON_LIMB], { b });
  }
  // A tail is so thin that its discs may be a little wider than that, and then there can be fewer.
  const hide = Math.max(2.1 * wide, 0.042), discs = Math.ceil(long / (0.62 * hide));
  for (let i = 0; i < discs; i++) s.dot(part, [0, (i + 0.5) / discs, ON_EDGE], { b, hide });
}

function drawArms(s: Sketch): void {
  for (const side of [-1, 1]) {
    drawLimb(s, ARM, 2 * BONE, 0.026, side);
    if (s.size < 0.45) continue;
    // Its hand: an edge, what is inside of that, and fingers. All of it lies flat, at the end of the arm.
    s.draw(ARM, t => {
      const [x, y] = circle(t);
      return [0.027 * x, 0.024 * y, EDGE];
    }, { b: side });
    const dots = Math.max(1, Math.round((Math.PI * 0.026 ** 2) / (s.space * s.space)));
    for (let i = 0; i < dots; i++) {
      const far = Math.sqrt((i + 0.5) / dots) * 0.02, a = i * 2.399963;
      s.dot(ARM, [far * Math.cos(a), far * Math.sin(a), PALM], { b: side });
    }
    s.dot(ARM, [0, 0, PALM], { b: side, hide: 0.05 });
    if (s.size > 0.6) for (const finger of [-1, 0, 1]) s.draw(ARM, t => [finger * 0.012 + 0.004 * finger * t, -0.012 - 0.02 * t, EDGE], { b: side });
  }
}

/** The stump of a tree that it sits on, and its legs. */
function drawSeat(s: Sketch): void {
  const [, , z] = HIPS, high = 0.29, wide = 0.115, around = 2 * Math.PI * wide;
  const at = (a: number, y: number): Vec3 => {
    // It gets wider at the bottom, where the roots were.
    const far = wide * (1 + 0.25 * (1 - y / high) ** 3);
    return [far * Math.sin(a), y, z + far * Math.cos(a)];
  };
  for (const y of [high, 0]) s.draw(STILL, t => at(t * 2 * Math.PI, y), { hide: 0.02 });
  // Its left and its right edge, as we see it.
  for (const a of [Math.PI / 2, -Math.PI / 2]) s.draw(STILL, t => at(a - YAW, t * high), { hide: 0.02 });
  const dots = Math.round((around * high) / (s.space * s.space));
  for (let i = 0; i < dots; i++) {
    const [u, v] = s.even(i), a = u * 2 * Math.PI;
    s.dot(STILL, at(a, v * high), { n: [Math.sin(a), 0, Math.cos(a)], b: WOOD / 2 });
  }
  for (const side of [-1, 1]) s.rod(STILL, [side * 0.05 * Math.cos(YAW), 0.07, z + side * 0.05 * Math.sin(YAW)], [side * 0.045 * Math.cos(YAW), high - 0.07, z + side * 0.045 * Math.sin(YAW)], 0.14);
  for (const side of [-1, 1]) {
    const hip: Vec3 = [side * 0.085, 0.365, z + 0.03], knee: Vec3 = [side * 0.145, 0.395, z + 0.165], ankle: Vec3 = [side * 0.135, 0.235, z + 0.1];
    const heel: Vec3 = [side * 0.135, 0.205, z + 0.08], toe: Vec3 = [side * 0.155, 0.195, z + 0.19];
    drawBone(s, hip, 0.062, knee, 0.046);
    drawBone(s, knee, 0.044, ankle, 0.027);
    drawBone(s, heel, 0.026, toe, 0.031, SKIN);
    if (s.size > 0.7) for (const y of [-0.012, 0.01]) s.path(STILL, [[toe[0] - 0.02, toe[1] + y, toe[2] + 0.004], [toe[0] - 0.02, toe[1] + y, toe[2] + 0.032]]);
  }
}

/** A straight piece of a leg: from one end to the other, and how thick it is there. */
function drawBone(s: Sketch, a: Vec3, wideA: number, b: Vec3, wideB: number, look = FUR): void {
  const way: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], long = Math.hypot(...way);
  const at = (u: number, n: Vec3, more = 0): Vec3 => {
    const wide = wideA + (wideB - wideA) * u + more;
    return [a[0] + way[0] * u + n[0] * wide, a[1] + way[1] * u + n[1] * wide, a[2] + way[2] * u + n[2] * wide];
  };
  // Its outline goes along both sides and around both ends, as we see it.
  const tilt = Math.atan2(way[1], way[0] * Math.cos(YAW) + way[2] * Math.sin(YAW));
  s.draw(STILL, t => {
    const half = Math.floor(t * 2), turned = (t * 2 - half) * 2, along = Math.max(turned - 1, 0);
    // Half a circle around one end, and then straight on to the other.
    const angle = tilt + Math.PI * (0.5 + half + Math.min(turned, 1)), x = Math.cos(angle);
    return at(half ? 1 - along : along, [x * Math.cos(YAW), Math.sin(angle), x * Math.sin(YAW)]);
  }, { hide: 0.01 });
  const dots = Math.max(2, Math.round((Math.PI * (wideA + wideB) * long) / 2 / (s.space * s.space)));
  for (let i = 0; i < dots; i++) {
    const [u, v] = s.even(i), n = around(way, Math.PI * 2 * v);
    s.dot(STILL, at(u, n, -0.004), { n, b: look });
  }
  s.rod(STILL, a, b, 1.9 * wideB);
}

/** A direction at right angles to `way`. It goes once round it while `angle` goes from 0 to 2π. */
function around(way: Vec3, angle: number): Vec3 {
  const long = Math.hypot(...way), [x, y, z] = way.map(v => v / long);
  // Any direction will do to begin with, as long as it isn't the same one.
  const flat = Math.hypot(y, z), one = [0, z / flat, -y / flat], other = [y * one[2] - z * one[1], z * one[0] - x * one[2], x * one[1] - y * one[0]];
  const c = Math.cos(angle), k = Math.sin(angle);
  return [one[0] * c + other[0] * k, one[1] * c + other[1] * k, one[2] * c + other[2] * k];
}

export function drawMonkey(s: Sketch): void {
  drawHead(s);
  if (s.size > 0.2) drawBody(s);
  if (s.size > 0.35) drawArms(s);
  if (s.size > 0.5) {
    drawSeat(s);
    drawLimb(s, TAIL, 0.75, 0.013, 0);
  }
}
