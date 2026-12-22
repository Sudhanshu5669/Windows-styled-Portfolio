// Kaliya: eleven of his hundred and one heads, his tail, and three loops of the rest of him.

import { limbsOf, shape, type Limb } from '../../limb';
import { mix } from '../../maths';
import type { Stipple } from '../../stipple';
import { coils, hoods, HOODS, rig, tail } from './dance';
import { TONGUE } from './parts';

/** From his neck, over the hood, to the tip of his nose. */
const HOOD = [
  [0, 0.05, 0.045], [1, 0.054, 0.045], [1.6, 0.084, 0.042], [2.2, 0.114, 0.036], [2.8, 0.121, 0.036], [3.2, 0.095, 0.036],
  [3.55, 0.056, 0.036], [3.9, 0.044, 0.036], [4.25, 0.05, 0.036], [4.6, 0.044, 0.03], [4.86, 0.031, 0.018], [5, 0.014, 0.006],
] as const;
/** How far along that his tongue comes out. */
export const MOUTH = 4.98;
const TAIL = shape([[0, 0.085], [2, 0.078], [4, 0.056], [5.5, 0.03], [7, 0.013], [8, 0.003]]);
const COIL = shape([[0, 0.066], [2, 0.074], [4, 0.066]]);

export function drawKaliya(s: Stipple): void {
  const limb = limbsOf(s, rig);
  HOODS.forEach(({ x, z, size, face }, i) => {
    const of = shape(HOOD, size);
    // The front loop hides where his necks begin, except for the ones that lean out far.
    drawHood(limb(hoods[i], of), Math.abs(x) > 0.6 ? 0.5 : 0.9, size, -face, z < -0.1);
    const tongue = limb(hoods[i], of, TONGUE);
    for (const fork of [-1, 1]) {
      tongue.mark(t => [fork * 0.012 * Math.max(0, t * 2 - 1) + face * 0.004, MOUTH + 0.42 * t, 0], { accent: 1, tone: 0.8, gap: 0.0095 });
    }
  });

  const lash = limb(tail, TAIL);
  // Fewer scales fit round it as it gets thinner.
  for (const [from, to, n] of [[1.4, 4.6, 9], [4.6, 5.9, 6], [5.9, 7.4, 3]]) lash.scales(from, to, n, { tone: 0.26, hide: 0.08 });
  lash.edge(1.4, 8);
  for (const coil of coils) {
    const loop = limb(coil, COIL);
    loop.scales(0.6, 3.4, 8, { tone: 0.42, hide: 0.08 });
    loop.edge(0.6, 3.4);
    // The broad scales of his belly.
    const belly = 30;
    loop.trace(t => [mix(0.65, 3.35, t), 0.46], { tone: 0.75, gap: 0.0125 });
    for (let i = 0; i < belly; i++) loop.trace(t => [mix(0.7, 3.3, i / (belly - 1)), mix(0.54, 0.94, t)], { tone: 0.62, gap: 0.0115 });
  }
}

/** `crown` is the side of him that is up: -1 or 1. Those `far` behind Krishna are drawn lighter. */
function drawHood(hood: Limb, from: number, size: number, crown: number, far: boolean): void {
  const thin = far ? 1.3 : 1;
  hood.fill(from, 5, 620, (u, across) => ({ tone: u > 3.7 ? 0.3 : Math.abs(across) > 0.42 ? 0.5 : 0.05, hide: 0.085 }));
  hood.edge(from, 5, { gap: 0.0092 });

  // Ribs spread the hood, and broad scales run down his throat.
  for (const across of far ? [-0.74, 0.74] : [-0.8, -0.56, 0.56, 0.8]) hood.trace(t => [mix(from, 3.35, t), across], { tone: 0.92, gap: 0.0155 * thin });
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
