// A banyan, for everything on the experience page. Its branches drop roots, and every root that reaches the ground
// becomes a trunk that helps to hold the tree up. So there is a trunk for every entry in profile.ts, and the longer
// something went on, the thicker it is. One root is still in the air.
//
// Pointing at a trunk says what it stands for, and pointing at an entry on the page lights up its trunk. Holding goes
// all the way back to the seed. In the Chandogya Upanishad (6.12) a father has his son split one. "What do you see?"
// "Nothing, sir." And out of that nothing, he says, came the whole tree.

import { profile } from '../../../config/profile';
import type { Camera, Figure, Moment } from '../../figure';
import { clamp } from '../../maths';
import type { Stipple } from '../../stipple';
import { LEE } from '../../wind';
import { drawAround, drawTree, DRIFT } from './drawing';
import { byAge, entries, label } from './entries';
import { FALLING, FIG, GROUND, LEAF, SEED, TUFT } from './parts';
import { Tree } from './tree';

/** Seconds it takes to grow up, and to go back to the seed. */
const GROW = 6.5, SHRINK = 1.5;
/** How long you have to press before it does. A click is not a wish to go back. */
const PATIENCE = 0.35;
/** And how long the son looks at the seed before he answers. */
const PONDER = 2.4;
/** On a touch screen a trunk stays lit for this long after you let go. */
const LINGER = 4;

const now = new Date(), trunks = byAge(entries, now), tree = new Tree(trunks.map(({ months }) => months));
const OPEN = trunks.length;

/** The first time you see it, it still has some growing to do. */
let age = 0.5;
/** Whether somebody is pressing, whether they began to on the tree, and for how long that has been. */
let pressed = false, holding = false;
let held = 0, looked = 0;
/** The trunk that is lit, or -1: the one the page points at, or else the one below the cursor. */
let lit = -1, pointed = -1, touched = -1, linger = 0;

/** Says which entry the page points at, or -1. Returns whether that's another one than before. */
export function pointAt(entry: number): boolean {
  const before = pointed;
  pointed = trunks.findIndex(one => one.entry === entries[entry]);
  return pointed !== before;
}

export function banyanNote(touch: boolean): string {
  if (!age) return looked < PONDER ? 'Split the seed. What do you see?' : '“Nothing, sir.”';
  if (held > PATIENCE) return 'Keep holding.';
  if (looked >= PONDER) return 'And out of that nothing came the whole tree.';
  if (lit === OPEN) return `Still in the air. ${profile.status}.`;
  if (lit >= 0) return label(trunks[lit], now);
  return `${touch ? 'Tap' : 'Point at'} a trunk, or press and hold for the seed.`;
}

/** Which trunk the cursor is on, or -1. */
function under({ pointer, project }: Moment): number {
  if (!pointer) return -1;
  let best = -1, least = 0.035;
  tree.trunks.forEach(({ wood: { path }, thick }, i) => {
    const [a, b] = [path[0], path[path.length - 1]], low = project(...(a[1] < b[1] ? a : b)), { x, y } = low;
    const top = project(...(a[1] < b[1] ? b : a)), t = (pointer.y - y) / (top.y - y);
    const off = Math.abs(pointer.x - (x + (top.x - x) * t)) - thick;
    if (t > -0.08 && t < 1 && off < least) [best, least] = [i, off];
  });
  return best;
}

/** Whether the cursor is on the tree at all. There is a title next to it, and selecting that is not the same as holding the tree. */
function onTree({ pointer, project }: Moment): boolean {
  if (!pointer) return false;
  const low = project(-1.16, -0.05, 0), top = project(1.16, 1.28, 0);
  return pointer.x > low.x && pointer.x < top.x && pointer.y > low.y && pointer.y < top.y;
}

function build(s: Stipple): void {
  tree.pose(1);
  drawTree(s, tree);
  drawAround(s, LEE);
  tree.pose(age);
}

const glsl = /* glsl */ `
${tree.rig.glsl}
const float LEE = ${LEE.toFixed(1)};

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}

// How hard the wind blows here, from 0 to 1. Gusts travel through the tree.
float gust(float x, float t) { return .5 + .5 * sin(t * .8 - LEE * x * 2.1 + 1.4 * sin(t * .37)) * sin(t * .23 + 1.); }

// How far it moves what is at p. That goes for the wood and for the leaves, so nothing comes apart.
vec3 sway(vec3 p, float t) {
  float high = smoothstep(.1, 1.3, p.y);
  return high * vec3(LEE * .03 * gust(p.x, t) + .007 * sin(t * 1.25 + p.x * 3.), .008 * sin(t * .9 + p.x * 4.), .012 * sin(t * .7 + p.x * 2.));
}

const float SIZE[${tree.leaves.length}] = float[](${tree.leaves.map(({ size }) => size.toFixed(4)).join()});

// Whether this dot shows on something that has only this part of its surface yet. On a small one all of them would be a blot.
// What isn't there at all gets a negative weight, so that it doesn't hide anything either.
float fits(float part) { return part < .002 ? -.1 : smoothstep(0., .1, part * 1.1 - a_rand.y); }

// live: x the age, y which piece of wood is lit, z where that stands
Mark place(float t) {
  vec3 p = rest(), n = a_norm.xyz;
  int kind = part(), which = int(order());
  float a = a_rest.w, b = a_norm.w;

  if (kind == ${GROUND}) {
    // The shade is as wide as the tree. Some light falls through the leaves, and they move.
    float spread = .02 + 1.1 * smoothstep(.16, .92, live.x);
    float shade = smoothstep(1., .55, length(vec2(p.x / spread, (p.z + .05) / (.08 + .46 * spread))));
    float spot = smoothstep(.52, .72, noise(p.xz * vec2(8., 15.) + vec2(LEE * .5 * gust(p.x, t), t * .05)));
    float ink = mix(.2, .82 - .62 * spot, shade), chalk = mix(.5, .2 + .5 * spot, shade);
    return Mark(p, -1., smoothstep(1., .7, a) * mix(ink, chalk, u_dark), 0.);
  }
  if (kind == ${SEED}) return Mark(p, -1., smoothstep(.1, .02, live.x), 1.);
  if (kind == ${FALLING}) {
    // Only a grown tree has leaves to lose.
    float l = fract(t * .055 + order() * .618), swing = t * 1.5 + order() * 2.4, down = min(1., 1.15 * l * l * (1.6 - .6 * l));
    p.x += LEE * ${DRIFT.toFixed(2)} * l + .06 * sin(swing) * l;
    p.y = mix(p.y, .006, down);
    p.xy += turn(1.2 * sin(swing) + order()) * vec2(a, b * .8) * .019 * vec2(1., mix(1., .3, step(1., down)));
    return Mark(p, -1., .9 * smoothstep(0., .06, l) * smoothstep(1., .92, l) * smoothstep(.9, 1., live.x), 0.);
  }

  if (kind == ${LEAF} || kind == ${FIG}) {
    vec4 bunch = joint(${tree.crown.first} + which);
    float blow = gust(bunch.x, t), grown = bunch.w / SIZE[which], there = fits(grown * grown);
    loose = .6;
    // Every bunch nods by itself.
    p *= bunch.w;
    p.xy = turn(.035 * sin(t * 1.1 + order() * 1.7) * (.4 + blow)) * p.xy;
    p += bunch.xyz + sway(bunch.xyz, t);
    if (kind == ${FIG}) return Mark(p, -1., grown > .8 ? .95 : -.1, 1.);
    // Every leaf flutters, and the wind turns some of them over. Their backs are lighter.
    p += n * .0035 * sin(t * (3.1 + 1.7 * b) + b * 40.) * (.3 + blow);
    float wave = smoothstep(.55, 1., sin(t * 1.9 - dot(p, vec3(LEE * 5., 2.2, 1.)) + noise(p.xy * 6.) * 2.5)) * blow;
    float lit = clamp(shade(n) * a * mix(.92, 1.08, u_dark) + .16 * wave + .05 * b, 0., 1.);
    // The leaves above the trunk that is lit catch some of it.
    return Mark(p, lit, there, .85 * smoothstep(.27, .02, abs(bunch.x - live.z)));
  }
  if (kind == ${TUFT}) {
    vec4 top = joint(${tree.fringe.first} + which);
    p = top.xyz + p * top.w + sway(top.xyz, t);
    p.x += a * a * .035 * (sin(t * 1.4 + order()) * .6 + LEE * gust(top.x, t));
    return Mark(p, -1., top.w > .01 ? tone() : -.1, 0.);
  }

  // Wood. The pointer can hardly move it.
  loose = .15;
  vec4 girth = joint(${tree.girth.first} + which);
  float far = p.y * LONG;
  p.xz *= girth.x;
  p = hang(p, n);
  bool open = which == ${tree.trunks[OPEN].wood.curve.id};
  float weight = girth.y < .01 ? -.1 : girth.y * fits(b == 0. ? girth.x * girth.z : girth.z), lamp = open || which == int(live.y) ? 1. : 0.;
  // It's darker below the leaves.
  float lit = shade(n) * mix(1., .42, smoothstep(.22, .55, p.y));
  p += sway(p, t);
  // The root that is still in the air swings.
  if (open) p.x += far * far * .002 * (sin(t * 1.3) * .7 + LEE * gust(p.x, t));
  // Only the side we see.
  if (dot(n, n) > .5) weight *= smoothstep(-.05, .15, dot(n, toEye(p)));
  if (tone() > .5) return Mark(p, -1., tone() * weight, lamp);
  return Mark(p, mix(lit, lit * mix(.45, 1., u_dark) + .3 * u_dark, lamp), weight, lamp);
}
`;

const camera: Camera = { yaw: 0, pitch: 0.13, at: [0, 0.6, 0], fit: [1.2, 0.78] };

export const banyan: Figure = {
  glsl,
  build,
  joints: tree.rig.joints,
  camera,
  // Its trunk is where the golden section of the column is.
  beside: { at: [0, 0.86, 0], fit: [1.26, 0.98], shift: [0.373, 0] },
  room: 30,
  live(m, out) {
    if (m.pressed !== pressed) holding = m.pressed && onTree(m);
    pressed = m.pressed;
    held = holding ? held + m.dt : 0;
    const before = age;
    age = m.still ? 1 : clamp(age + (held > PATIENCE ? -m.dt / SHRINK : m.dt / GROW), 0, 1);
    if (age !== before) tree.pose(age);
    if (!age) looked += m.dt;
    else if (age === 1 || (held && looked < PONDER)) looked = 0;

    // A finger is gone as soon as it has tapped.
    if (m.pointer) [touched, linger] = [under(m), LINGER];
    else if ((linger -= m.dt) < 0) touched = -1;
    lit = age < 1 ? -1 : pointed >= 0 ? pointed : touched;
    out[0] = age;
    out[1] = lit < 0 ? -1 : tree.trunks[lit].wood.curve.id;
    out[2] = lit < 0 ? 9 : tree.trunks[lit].x;
  },
};
