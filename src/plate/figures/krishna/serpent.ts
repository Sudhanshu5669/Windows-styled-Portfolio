// Kaliya: some of his hundred and one heads, his tail, and as much of the rest of him as there is room for.

import { limbsOf, shape, type Limb, type Look } from '../../limb';
import { mix } from '../../maths';
import type { Stipple } from '../../stipple';
import { ASIDE, CLOSE, DIAMONDS, hoods, HOODS, loops, LOOPS, PITCH, rig, tail } from './dance';
import { TONGUE } from './parts';

/** From his neck, over the hood, to the tip of his nose. */
const HOOD = [
  [0, 0.05, 0.045], [1, 0.054, 0.045], [1.6, 0.084, 0.042], [2.2, 0.114, 0.036], [2.8, 0.121, 0.036], [3.2, 0.095, 0.036],
  [3.55, 0.056, 0.036], [3.9, 0.044, 0.036], [4.25, 0.05, 0.036], [4.6, 0.044, 0.03], [4.86, 0.031, 0.018], [5, 0.014, 0.006],
] as const;
/** How far along that his tongue comes out. */
export const MOUTH = 4.98;
const TAIL = shape([[0, 0.085], [2, 0.078], [4, 0.056], [5.5, 0.03], [7, 0.013], [8, 0.003]]);

/** This many diamonds at either end of the loop in front of Krishna are part of the sides. */
export const ENDS = 8;

/** The part of him that Krishna dances on. */
export function drawKaliya(s: Stipple): void {
  for (let i = 0; i < CLOSE; i++) drawHead(s, i);
  drawLoop(s, 0, ENDS, DIAMONDS[0] - ENDS);
  const lash = limbsOf(s, rig)(tail, TAIL);
  // Fewer scales fit round it as it gets thinner.
  for (const [from, to, n] of [[1.4, 4.6, 9], [4.6, 5.9, 6], [5.9, 7.4, 3]]) lash.scales(from, to, n, { tone: 0.26, hide: 0.08 });
  lash.edge(1.4, 8);
  for (let u = 1.9; u < 6.4;) {
    const half = (0.75 * TAIL(u)[0]) / rig.speed(tail, u);
    drawDiamond(lash, u, half, 0, { tone: 0.8, gap: 0.0115 });
    u += 2.1 * half;
  }
}

/** The rest of him. */
export function drawSides(s: Stipple): void {
  for (let i = CLOSE; i < HOODS.length; i++) drawHead(s, i);
  // The first diamond of each only ever slides further down into the water.
  drawLoop(s, 0, 1, ENDS);
  drawLoop(s, 0, DIAMONDS[0] - ENDS, DIAMONDS[0]);
  for (let i = 1; i < LOOPS.length; i++) drawLoop(s, i, 1, DIAMONDS[i]);
}

function drawHead(s: Stipple, i: number): void {
  const { x, z, size, face } = HOODS[i], limb = limbsOf(s, rig), of = shape(HOOD, size);
  s.aside = ASIDE[i];
  // The front loop hides where his necks begin, except for the ones that lean out far.
  drawHood(limb(hoods[i], of), Math.abs(x) > 0.6 ? 0.5 : 0.9, size, -face, z < -0.1);
  const tongue = limb(hoods[i], of, TONGUE);
  for (const fork of [-1, 1]) {
    tongue.mark(t => [fork * 0.012 * Math.max(0, t * 2 - 1) + face * 0.004, MOUTH + 0.42 * t, 0], { accent: 1, tone: 0.8, gap: 0.0095 });
  }
  s.aside = 0;
}

/**
 * His body, from one diamond on his back to another. All of them look exactly the same, so that his skin can slide
 * along without end (see index.ts). Only the outline stays where it is.
 */
function drawLoop(s: Stipple, i: number, from: number, to: number): void {
  const { x, thick } = LOOPS[i], pitch = PITCH[i];
  const loop = limbsOf(s, rig)(loops[i], shape([[0, thick], [1, thick]]));
  // An even number of rows, because every other one is shifted.
  const long = pitch * rig.speed(loops[i], 1), rows = 2 * Math.round((long * Math.sqrt(s.scale)) / 0.0587), belly = Math.round(long / 0.045);
  s.aside = x;
  loop.edge(from * pitch, to * pitch);
  for (let k = from; k < to; k++) {
    const along = (t: number) => (k + t) * pitch;
    loop.scales(along(0), along(1), 92 * thick, { tone: 0.3, hide: 0.058 }, rows);
    drawDiamond(loop, along(0.5), 0.47 * pitch, -0.26, { tone: 0.9, gap: 0.0105, straight: true });
    drawDiamond(loop, along(0.5), 0.25 * pitch, -0.26, { tone: 0.75, gap: 0.0115, accent: 1, straight: true }, 0.2);
    // The broad scales of his belly.
    loop.trace(t => [along(t), 0.46], { tone: 0.75, gap: 0.0125, straight: true });
    for (let j = 0; j < belly; j++) loop.trace(t => [along((j + 0.5) / belly), mix(0.54, 0.94, t)], { tone: 0.62, gap: 0.0125, straight: true });
  }
  s.aside = 0;
}

/** A diamond with its middle at (u, across). It is `half` as long as that to either side, and `wide` across. */
function drawDiamond(limb: Limb, u: number, half: number, across: number, look: Look, wide = 0.38): void {
  limb.trace(t => {
    const side = Math.min(3, Math.floor(t * 4)), a = t * 4 - side;
    const [x, y] = [[a, 1 - a], [1 - a, -a], [-a, a - 1], [a - 1, a]][side];
    return [u + half * x, across + wide * y];
  }, look);
}

/** `crown` is the side of him that is up: -1 or 1. Those `far` behind Krishna are drawn lighter. */
function drawHood(hood: Limb, from: number, size: number, crown: number, far: boolean): void {
  const thin = far ? 1.3 : 1;
  hood.fill(from, 3.6, 620, (_, across) => ({ tone: Math.abs(across) > 0.42 ? 0.5 : 0.05, hide: 0.085 }));
  // His head is small, so it takes more of them to hide what is behind it.
  hood.fill(3.6, 5, 1700, { tone: 0.16, hide: 0.06 });
  hood.edge(from, 5, { gap: 0.0092 });

  // Ribs spread the hood, and broad scales run down his throat. There is no room for ribs under his chin.
  for (const across of far ? [-0.74, 0.74] : [-0.8, -0.56, 0.56, 0.8]) {
    hood.trace(t => [mix(from, across * crown > 0 ? 3.35 : 2.6, t), across], { tone: 0.92, gap: 0.0155 * thin });
  }
  const throat = 16;
  for (let i = 0; i < throat; i++) {
    const u = mix(from, 3.4, i / (throat - 1));
    hood.trace(t => [u - 0.05 * (1 - (t * 2 - 1) ** 2), 0.36 * (t * 2 - 1)], { tone: 0.6, gap: 0.0135 * thin });
  }

  // Mouth, eye and nostril.
  hood.trace(t => [mix(4.97, 4.12, t), crown * (-0.1 - 0.52 * t + 0.3 * t * t)], { tone: 0.9, gap: 0.0085 });
  const r = 0.0095 * size;
  hood.mark(t => [crown * 0.013 * size + r * Math.cos(t * 2 * Math.PI), 4.42 + 6 * r * Math.sin(t * 2 * Math.PI), 0.04 * size], { accent: 1, gap: 0.006 });
  hood.mark(t => [crown * 0.014 * size, 4.38 + 0.04 * t, 0.042 * size], { accent: 1, gap: 0.006 });
  hood.mark(t => [crown * 0.012 * size, 4.82 + 0.02 * t, 0.03 * size], { tone: 0.8, gap: 0.007 });
}
