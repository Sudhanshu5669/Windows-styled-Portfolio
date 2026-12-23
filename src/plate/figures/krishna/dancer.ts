// Krishna: a peacock feather in his hair, his flute in one hand and Kaliya's tail in the other.

import { limbsOf, shape, Sheet, type Limb, type Look } from '../../limb';
import { mix } from '../../maths';
import type { Stipple } from '../../stipple';
import { LEE } from '../../wind';
import { arms, BODY, feather, flute, garland, hair, HEAD, head, legs, pleats, rig, sashes, torso } from './dance';
import { CLOTH, DHOTI, FACE, HAIR, SKIN } from './parts';

const SIDES = [-1, 1];

const skin: Look = { hide: 0.045 };
const cloth: Look = { accent: 1, hide: 0.05 };
/** Loose cloth folds over itself, so it hides less. */
const loose: Look = { accent: 1, hide: 0.028 };
const hem: Look = { accent: 1 };
const fold: Look = { accent: 1, tone: 0.62, gap: 0.0125 };
const gold: Look = { accent: 1, gap: 0.0085 };
const fine: Look = { tone: 0.62, gap: 0.0052 };
const tress: Look = { tone: 0.42, hide: 0.03, gap: 0.0078 };

/** Straight across a limb, and a wave from 0 up to 1 and back. */
const wide = (t: number) => t * 2 - 1;
const arch = (t: number) => Math.sin(t * Math.PI);

const TRUNK = shape([
  [0, 0.09, 0.05], [0.7, 0.103, 0.056], [1.4, 0.077, 0.05], [2, 0.054, 0.043], [2.5, 0.062, 0.047], [3.1, 0.083, 0.052],
  [3.6, 0.084, 0.046], [4, 0.06, 0.036], [4.35, 0.03, 0.029], [5, 0.026, 0.027],
], BODY);
const SKULL = shape([
  [0, 0.012, 0.03], [0.08, 0.027, 0.045], [0.25, 0.043, 0.054], [0.45, 0.052, 0.058], [0.65, 0.055, 0.06],
  [0.82, 0.048, 0.054], [0.95, 0.027, 0.034], [1, 0.006, 0.01],
], HEAD);
const PLUME = shape([[0, 0.004, 0.003], [0.6, 0.019, 0.003], [1.15, 0.043, 0.003], [1.55, 0.049, 0.003], [1.85, 0.032, 0.003], [2, 0.004, 0.003]]);
const THIN = shape([[0, 0.002], [6, 0.002]]);
const ARM = shape([
  [0, 0.034], [0.35, 0.031], [0.8, 0.025], [1.1, 0.024], [1.35, 0.0245], [1.9, 0.0155], [2.2, 0.02], [2.6, 0.022], [2.88, 0.015], [3, 0.004],
], BODY);
const LEG = shape([[1, 0.034], [1.4, 0.033], [1.9, 0.0175], [2.1, 0.02], [2.5, 0.021], [2.85, 0.016], [3, 0.006]], BODY);
const TROUSERS = shape([[0, 0.064], [0.5, 0.061], [1, 0.048], [1.3, 0.046], [1.55, 0.05], [1.66, 0.056]], BODY);

/** Where his hair starts: high in the middle and down to his ears. */
const hairline = (across: number) => 0.8 - 0.36 * Math.abs(across) ** 2.6;

export function drawKrishna(s: Stipple): void {
  const limb = limbsOf(s, rig);
  drawHead(limb(head, SKULL, FACE), limb(head, SKULL, HAIR));
  // From his ears down his hair is loose.
  for (const lock of hair) limb(lock, THIN, HAIR).mark(t => [0, 6 * t, 0], t => ({ ...tress, tone: 0.58, accent: t * t }));
  drawFeather(limb(feather, PLUME));

  const chest = limb(torso, TRUNK, SKIN);
  chest.fill(1.6, 4.25, 4600, skin);
  limb(torso, TRUNK, FACE).fill(4.25, 5, 4600, skin);
  // The outline stops where his arms begin.
  chest.edge(1.6, 3.42);
  chest.edge(3.86, 4.9);
  for (const [top, drop] of [[4.12, 0.36], [4, 0.62]]) chest.trace(t => [top - drop * (1 - wide(t) ** 2), wide(t) * 0.66], gold);

  for (const arm of arms) drawArm(limb(arm, ARM, SKIN));
  const pipe = limb(flute, shape([[0, 0.0095], [1, 0.0095]]));
  pipe.fill(0, 1, 9000, { hide: 0.02 });
  pipe.edge(0, 1);
  for (const u of [0.06, 0.94]) pipe.trace(t => [u, wide(t)], gold);

  // His dhoti: a leg for each leg, and the pleats that fall in front.
  for (const leg of legs) {
    drawFoot(limb(leg, LEG, SKIN));
    const trousers = limb(leg, TROUSERS, DHOTI);
    trousers.fill(0, 1.66, 3600, cloth);
    trousers.edge(0, 1.66, hem);
    for (const u of [1.6, 1.66]) trousers.trace(t => [u, wide(t)], gold);
    for (let i = 0; i < 6; i++) trousers.trace(t => [mix(0.15 + 0.1 * (i % 3), 1.58, t), -0.8 + i * 0.32 + 0.22 * Math.sin(t * 3 + i)], fold);
  }
  const seat = limb(torso, TRUNK);
  seat.fill(0, 1.6, 3600, cloth);
  seat.edge(0.25, 1.6, hem);
  for (const u of [1.6, 1.72]) seat.trace(t => [u, wide(t)], gold);
  const front = new Sheet(s, rig, pleats, CLOTH);
  front.fill(0.2, 7, 4200, loose);
  front.edge(0.2, 7, hem);
  for (let i = 1; i < 6; i++) front.trace(t => [mix(0.7, 7, t), i / 3 - 1], fold);
  front.trace(t => [7 - 0.21 * Math.abs(((t * 6) % 1) - 0.5), wide(t)], gold);

  // The ends of his sash are cut like a swallow's tail.
  const cut = (across: number) => 12 - 0.9 * (1 - Math.abs(across));
  for (const sash of sashes) {
    const ribbon = new Sheet(s, rig, sash, CLOTH);
    ribbon.fill(0, 12, 5200, (u, across) => (u < cut(across) - 0.15 ? loose : null));
    ribbon.edge(0, 12, hem);
    for (const across of [-0.36, 0.36]) ribbon.trace(t => [mix(0.3, cut(across), t), across], fold);
    ribbon.trace(t => [cut(wide(t)), wide(t)], gold);
  }
  // They come out of a knot on his hip.
  for (const r of [0.02, 0.012, 0.004]) {
    seat.mark(t => [LEE * 0.08 + r * Math.cos(t * 2 * Math.PI), 1.48 + 15 * r * Math.sin(t * 2 * Math.PI), 0.03], { accent: 1, hide: 0.02 });
  }

  // A garland of marigolds.
  const string = limb(garland, shape([[0, 0.01], [6, 0.01]])), flowers = 24;
  for (let i = 0; i < flowers; i++) {
    const u = mix(0.1, 5.9, i / (flowers - 1));
    for (const r of [0.011, 0.002]) {
      string.mark(t => [r * Math.cos(t * 2 * Math.PI), u + 11 * r * Math.sin(t * 2 * Math.PI), 0.012], { accent: 1, hide: 0.024 });
    }
  }
}

function drawHead(face: Limb, locks: Limb): void {
  face.fill(0, 0.8, 3200, (u, across) => (u < hairline(across) ? skin : null));
  face.edge(0, 0.5);
  // His hair is combed down from the crown.
  locks.edge(0.45, 1, { gap: 0.0075 });
  for (let i = 0; i < 15; i++) {
    const across = mix(-0.94, 0.94, i / 14);
    locks.trace(t => [mix(0.98, hairline(across) + 0.02, t), across], tress);
  }

  for (const side of SIDES) {
    // Lids, iris and brow.
    face.trace(t => [0.475 + 0.035 * arch(t) ** 0.8, side * mix(0.15, 0.72, t)], { tone: 0.85, gap: 0.0045 });
    face.trace(t => [0.468 - 0.012 * arch(t), side * mix(0.17, 0.66, t)], { tone: 0.55, gap: 0.007 });
    face.trace(t => [0.478 + 0.012 * Math.sin(t * 2 * Math.PI), side * (0.42 + 0.05 * Math.cos(t * 2 * Math.PI))], { tone: 0.8, gap: 0.004 });
    face.trace(t => [0.565 + 0.04 * Math.sin(t * 2.67), side * mix(0.13, 0.8, t)], { tone: 0.75, gap: 0.005 });
    // The mark on his forehead.
    face.trace(t => [mix(0.55, 0.72, t), side * mix(0.02, 0.07, t)], { accent: 1, tone: 0.85, gap: 0.005 });
    for (const r of [0.013, 0.005]) {
      const long = r / (0.152 * HEAD);
      face.mark(t => [side * 0.06 * HEAD + r * Math.cos(t * 2 * Math.PI), 0.27 + long * Math.sin(t * 2 * Math.PI), 0], { accent: 1, gap: 0.0075 });
    }
  }
  // Nose and mouth.
  face.trace(t => [mix(0.5, 0.335, t), -0.07 - 0.05 * t * t], fine);
  face.trace(t => [0.325 - 0.008 * arch(t), mix(-0.13, 0.08, t)], fine);
  face.trace(t => [0.222 + 0.022 * wide(t) ** 2, mix(-0.26, 0.24, t)], { tone: 0.8, gap: 0.0045 });
  face.trace(t => [0.175 + 0.012 * wide(t) ** 2, mix(-0.13, 0.12, t)], fine);
  // A gold band with a peak.
  for (const lift of [0, 0.035]) face.trace(t => [hairline(wide(t)) - 0.03 + lift, wide(t) * 0.98], gold);
  face.trace(t => [hairline(wide(t) * 0.34) + 0.02 + 0.2 * (1 - Math.abs(wide(t))) ** 1.4, wide(t) * 0.34], gold);
}

function drawFeather(plume: Limb): void {
  plume.mark(t => [0, 1.1 * t, 0], { gap: 0.008 });
  for (let i = 0; i < 15; i++) {
    const v = i / 14, from = mix(0.15, 1.25, v), to = mix(0.45, 1.98, v), out = i < 14 ? 1 : 0.4;
    for (const side of SIDES) {
      plume.mark(t => {
        const u = mix(from, to, t);
        return [side * out * PLUME(u)[0] * Math.sin((t * Math.PI) / 2), u, 0];
      }, { tone: 0.62, gap: 0.0105 });
    }
  }
  for (const [r, accent] of [[0.029, 1], [0.021, 1], [0.012, 0], [0.005, 0]]) {
    plume.mark(t => [r * Math.cos(t * 2 * Math.PI), 1.42 + 7.5 * r * Math.sin(t * 2 * Math.PI), 0.006], { accent, gap: 0.0075 });
  }
}

/** With a band above the elbow, bangles, and fingers closed round what it holds. */
function drawArm(arm: Limb): void {
  arm.fill(0, 3, 4600, skin);
  arm.edge(0, 3);
  for (const u of [0.42, 0.5, 1.78, 1.86, 1.94]) arm.trace(t => [u, wide(t) * 0.98], gold);
  for (const u of [2.35, 2.52, 2.69]) arm.trace(t => [u, mix(-0.2, 0.95, t)], { tone: 0.62, gap: 0.006 });
}

/** Bare, with bells round the ankle. The jewels he dances on have turned his soles red. */
function drawFoot(leg: Limb): void {
  leg.fill(1.72, 2.35, 4600, skin);
  leg.fill(2.35, 3, 4600, { accent: 1, tone: 0.4 });
  leg.edge(1.7, 3);
  for (const u of [1.84, 1.9, 1.96]) leg.trace(t => [u, wide(t) * 0.98], gold);
}
