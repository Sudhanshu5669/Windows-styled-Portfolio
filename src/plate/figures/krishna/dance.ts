// How Krishna dances, and how Kaliya moves under him: where every joint is at a given beat.
//
// It all follows from the beat and the time, and from nothing that happened before. So the
// dance can be looked at anywhere, which the tests do, and it can speed up without falling over.
// Only what is loose is different: the wind moves that (see wind.ts).

import { mix, smooth } from '../../maths';
import { Piece, Rig, type Curve } from '../../rig';

/** The side the wind blows to: -1 is the left and 1 the right. NEXT_PUBLIC_WIND_DIRECTION in .env says which. */
export const LEE = process.env.NEXT_PUBLIC_WIND_DIRECTION === 'right' ? 1 : -1;

export const rig = new Rig();

// Krishna. Of two, the first is on his right, which is our left.
export const torso = rig.curve(6);
export const head = rig.curve(2);
export const hair = Array.from({ length: 14 }, () => rig.curve(7));
export const feather = rig.curve(3);
export const arms = [rig.curve(4, 0.3), rig.curve(4, 0.3)];
export const legs = [rig.curve(4, 0.26), rig.curve(4, 0.26)];
export const flute = rig.curve(2);
export const garland = rig.curve(7);
export const pleats = rig.strip(8);
export const sashes = [rig.strip(13), rig.strip(13)];

// Kaliya.
export const tail = rig.curve(9);
/** Where his heads are, which way they look (-1 is left) and how large they are. */
export const HOODS = [
  // The two that Krishna stands on.
  { x: -0.125, y: -0.33, z: 0.03, face: -1, size: 0.9 },
  { x: 0.125, y: -0.33, z: 0.03, face: 1, size: 0.9 },
  // The ones around them. They leave room for the ends of Krishna's sash, whichever way the wind blows.
  { x: -0.46, y: -0.035, z: -0.32, face: 1, size: 1.02 },
  { x: 0.48, y: -0.065, z: -0.32, face: -1, size: 1.02 },
  { x: -0.4, y: -0.31, z: 0.14, face: 1, size: 0.95 },
  { x: 0.42, y: -0.34, z: 0.14, face: -1, size: 0.95 },
  { x: 0.02, y: -0.5, z: 0.24, face: 1, size: 0.95 },
  { x: -0.77, y: -0.13, z: -0.16, face: 1, size: 1.12 },
  { x: 0.8, y: -0.17, z: -0.16, face: -1, size: 1.12 },
  { x: -0.8, y: -0.41, z: 0.12, face: 1, size: 1.05 },
  { x: 0.82, y: -0.45, z: 0.12, face: -1, size: 1.05 },
  // The large ones, on both sides of him.
  { x: -0.98, y: 0.3, z: -0.46, face: 1, size: 1.5 },
  { x: 1.02, y: 0.26, z: -0.46, face: -1, size: 1.5 },
  { x: -1.43, y: 0.11, z: -0.36, face: 1, size: 1.45 },
  { x: 1.46, y: 0.06, z: -0.36, face: -1, size: 1.45 },
  { x: -1.19, y: -0.19, z: -0.06, face: 1, size: 1.2 },
  { x: 1.21, y: -0.23, z: -0.06, face: -1, size: 1.2 },
  { x: -1.84, y: -0.13, z: -0.24, face: 1, size: 1.35 },
  { x: 1.87, y: -0.18, z: -0.24, face: -1, size: 1.35 },
  { x: -1.6, y: -0.36, z: 0.04, face: 1, size: 1.12 },
  { x: 1.63, y: -0.4, z: 0.04, face: -1, size: 1.12 },
  { x: -2.2, y: -0.32, z: -0.1, face: 1, size: 1.2 },
  { x: 2.22, y: -0.36, z: -0.1, face: -1, size: 1.2 },
];
/** This many of them are close to Krishna. The others are part of the sides. */
export const CLOSE = 11;
/**
 * Those others are laid out as if they were in the middle, just like the loops, and this is where they go (see `aside` in
 * figure.ts). Otherwise they would swing behind the loops when the view leans with the pointer.
 */
export const ASIDE = HOODS.map(({ x }, i) => (i < CLOSE ? 0 : x));
export const hoods = HOODS.map(() => rig.curve(6));

/** How high the river is. */
export const RIVER = -0.88;

/**
 * Where his body comes out of the water, from the middle to the edges of the page. `x` is how far to the side that is,
 * `wide` half of its width at the water, `high` how far he rises there, and `thick` half of how thick he is. The larger
 * `deep` is, the more gently he comes up. `z` is how near it is, and `lean` how much nearer its left end is.
 *
 * The far ones go down right behind the near ones, so it is one long body. It leaves the page on the left and comes back
 * on the right, where it gets thinner until Krishna has the end of it in his hand.
 */
export const LOOPS = [
  { x: 0, wide: 1.5, high: 0.13, deep: 0.8, thick: 0.15, z: 0.5, lean: 0 },
  { x: -2.52, wide: 0.6, high: 0.78, deep: 0.1, thick: 0.19, z: -0.48, lean: 0.06 },
  { x: 2.56, wide: 0.57, high: 0.73, deep: 0.1, thick: 0.145, z: -0.48, lean: 0.06 },
  { x: -3.78, wide: 0.7, high: 0.45, deep: 0.12, thick: 0.2, z: 0.26, lean: 0.08 },
  { x: 3.78, wide: 0.68, high: 0.42, deep: 0.12, thick: 0.165, z: 0.26, lean: 0.08 },
  { x: -5.04, wide: 0.6, high: 0.68, deep: 0.1, thick: 0.2, z: -0.38, lean: 0.06 },
  { x: 5.08, wide: 0.64, high: 0.62, deep: 0.1, thick: 0.18, z: -0.38, lean: 0.06 },
  { x: -6.34, wide: 0.74, high: 0.42, deep: 0.12, thick: 0.195, z: 0.26, lean: 0.08 },
  { x: 6.38, wide: 0.7, high: 0.46, deep: 0.12, thick: 0.19, z: 0.26, lean: 0.08 },
];
const BENDS = 7;
export const loops = LOOPS.map(() => rig.curve(BENDS));
/** The joints of every loop, all equally far apart. It goes on under water, so nobody sees where it ends. */
const BENT = LOOPS.map(({ wide, high, deep, thick, z, lean }) => {
  // Part of an ellipse with its middle that deep under water. The limb cuts its corners a little, so it has to be larger.
  const tall = high + deep, half = wide / Math.sqrt(1 - (deep / tall) ** 2), under = Math.asin(Math.max(-1, (deep - thick - 0.12) / tall));
  const steps = 200, path = Array.from({ length: steps + 1 }, (_, i) => {
    const a = mix(under, Math.PI - under, i / steps);
    return [-1.05 * half * Math.cos(a), RIVER - deep + 1.05 * tall * Math.sin(a), z + lean * Math.cos(a)] as const;
  });
  const walked = [0];
  for (let i = 1; i <= steps; i++) walked.push(walked[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const joints = Array.from({ length: BENDS }, (_, k) => path[walked.findIndex(w => w >= (walked[steps] * k) / (BENDS - 1) - 1e-9)]);
  return { joints, diamonds: Math.round(walked[steps] / 0.21) };
});
/**
 * Next to a title there is only room for the middle of the first one, so there it goes down much sooner. How far to the
 * right its joints are then, and how far above the river.
 */
const SHORT = [[-1.2, -1.6], [-1.15, -0.9], [-0.84, -0.04], [0, 0.2], [0.84, -0.04], [1.15, -0.9], [1.2, -1.6]];
/** How many diamonds there are on the back of each. */
export const DIAMONDS = BENT.map(({ diamonds }) => diamonds);
/** And how much of the limb one takes up, in joints. */
export const PITCH = DIAMONDS.map(diamonds => (BENDS - 1) / diamonds);

/** How large Krishna is, and his head, which is a child's: he was still a boy. */
export const BODY = 1.1;
export const HEAD = 1.21;
const THIGH = 0.215 * BODY, SHIN = 0.205 * BODY, UPPER = 0.155 * BODY, FORE = 0.132 * BODY;

/** Half the width of the pleats in front of his dhoti, and of the ends of his sash, anywhere from 0 at the top to 1. */
export const PLEATS = (t: number) => 0.012 + 0.043 * t ** 0.8;
export const SASH = (t: number) => 0.013 + 0.042 * t ** 0.75;
/** How many joints of the pleats lie against his belly, where the wind can't get hold of them. */
export const LYING = 3;

const hips = new Piece(rig, BODY), chest = new Piece(rig, BODY), skull = new Piece(rig, HEAD);

/** Beats from each stamp to the next. An odd number of them, so that he balances on the other foot every time round. */
const STEPS = [2, 1, 1, 0.5, 0.5, 1, 1, 0.5, 0.5];
const ROUND = STEPS.reduce((sum, step) => sum + step);

const legwork = { stamps: 0, foot: 1, since: 0, sinceOther: 0, weight: 0, up: 0, dip: 0 };

/** What his legs are doing at a beat. It is the same object every time, so take out what you need. */
export function step(beat: number): Readonly<typeof legwork> {
  const round = Math.floor(beat / ROUND);
  let since = beat - round * ROUND, i = 0;
  while (i < STEPS.length - 1 && since >= STEPS[i]) since -= STEPS[i++];
  const left = STEPS[i] - since;

  const l = legwork;
  l.stamps = round * STEPS.length + i;
  /** The foot he stands on: -1 is his right. */
  l.foot = l.stamps % 2 ? -1 : 1;
  /** Beats since that foot came down, and since the other one did. */
  l.since = since;
  l.sinceOther = since + STEPS[(i + STEPS.length - 1) % STEPS.length];
  /** Where his weight is, from -1 to 1. It starts to move just before the stamp. */
  l.weight = l.foot * (2 * (smooth(-0.15, 0.25, since) - smooth(-0.15, 0.25, -left)) - 1);
  /** How far up the other foot is. There is no time for much in a quick step. */
  l.up = (STEPS[i] < 1 ? 0.45 : 1) * smooth(0.06, 0.42, since) * smooth(0.04, 0.26, left);
  /** How far his knees give under the landing. */
  l.dip = smooth(-0.04, 0.1, since) * (1 - smooth(0.1, 0.46, since)) + smooth(-0.04, 0.1, -left);
  return l;
}

/**
 * Puts every joint in its place. `calm` goes from 0, when Kaliya is furious, to 1, when
 * he has given in. `beside` is for when there is a title next to them.
 */
export function pose(beat: number, time: number, calm: number, beside = false): void {
  const late = step(beat - 0.18).weight, later = step(beat - 0.36).weight;
  const { foot, weight, up, dip } = step(beat);
  const sway = Math.sin(beat * Math.PI);

  // Kaliya first, because Krishna stands on him.
  for (let i = 0; i < HOODS.length; i++) {
    const { x, y, z, face, size } = HOODS[i], first = hoods[i].first;
    const nod = 0.012 * Math.sin(time * 1.3 + i * 1.7);
    let atX = x, atY = y, bow = 0;
    if (i < 2) {
      // Pushed down by his weight, and up again when he lets go.
      atY += (i === 0) === (foot < 0) ? -0.03 * dip : 0.05 * up;
    } else {
      bow = 0.05 * calm;
      atX += 0.02 * (1 - 0.6 * calm) * Math.sin(time * 0.9 + i * 2.1);
      atY += nod - 0.012 * dip - bow;
    }
    const tall = atY - RIVER;
    // The further out, the further apart his necks come out of the water. Otherwise they would lie flat on it.
    const root = mix(0.2, 0.86, smooth(0.6, 2.2, Math.abs(x))), aside = ASIDE[i];
    rig.put(first, x * root - aside, RIVER - 0.12, z * 0.5);
    rig.put(first + 1, x * mix(root, 1, 0.525) - aside, RIVER + 0.02 + 0.2 * tall, z * 0.8);
    rig.put(first + 2, atX * 1.09 - aside, RIVER + 0.02 + 0.66 * tall, z - 0.01);
    rig.put(first + 3, atX * 1.02 - aside, atY - 0.005, z - 0.01);
    rig.put(first + 4, atX + face * 0.03 - aside, atY + 0.055 * size, z + 0.01);
    rig.put(first + 5, atX + face * 0.165 * size - aside, atY - 0.02 + nod - bow, z + 0.05);
  }
  // He heaves as if a wave went through him.
  for (let i = 0; i < BENT.length; i++) {
    const heave = 1 + (0.055 - 0.03 * calm) * Math.sin(time * 0.8 + LOOPS[i].x * 1.1);
    BENT[i].joints.forEach(([x, y, z], k) => rig.put(loops[i].first + k, x, RIVER + (y - RIVER) * heave, z));
  }
  if (beside) SHORT.forEach(([x, up], k) => rig.put(loops[0].first + k, x, RIVER + up, LOOPS[0].z));

  // Hips, chest and head. Each leans back over the one below it.
  hips.move(0.055 * weight, 0.152 + 0.012 * up - 0.03 * dip, 0, 0.11 * weight, 0.18 * weight);
  chest.join(hips, 0, 0.07, 0, 0.05 + 0.17 * weight, -0.14 * weight);
  skull.join(chest, 0, 0.225, 0.004, -0.03 - 0.17 * late, -0.34 + 0.12 * late);
  hips.put(torso.first, 0, -0.05, 0);
  hips.put(torso.first + 1, 0, 0.02, 0);
  chest.put(torso.first + 2, 0, 0.012, 0);
  chest.put(torso.first + 3, 0, 0.1, 0.006);
  chest.put(torso.first + 4, 0, 0.19, -0.004);
  skull.put(torso.last, 0, 0.03, 0, 0.34);
  skull.put(head.first, 0, 0.004, 0.01);
  skull.put(head.last, 0, 0.152, 0.008);
  // His hair is loose from his ears down, all the way round the back of his head. The feather nods.
  for (let i = 0; i < hair.length; i++) {
    const { first } = hair[i], round = mix(-1.35, 1.35, i / (hair.length - 1));
    skull.put(first, 0.05 * Math.sin(round), 0.085, 0.005 - 0.05 * Math.cos(round));
    skull.put(first + 1, 0.054 * Math.sin(round), 0.055 - 0.02 * Math.cos(round), -0.056 * Math.cos(round));
  }
  skull.put(feather.first, -0.004, 0.142, 0, 0.2);
  skull.put(feather.first + 1, -0.012 - 0.008 * late, 0.21, 0.015, 0.2);
  skull.put(feather.last, -0.012 - 0.03 * later, 0.3, 0.05, 0.2);

  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1;
    dress(side, legs[i], hoods[i], side === foot ? 0 : up, sway);
    // The garland hangs in a loop from both shoulders.
    const from = garland.first + 3;
    chest.put(from + side * 3, side * 0.036, 0.2, 0.028);
    chest.put(from + side * 2, side * 0.04, 0.12, 0.064);
    chest.put(from + side, side * 0.035 - 0.011 * late, 0.02, 0.068);
  }
  hips.put(garland.first + 3, -0.027 * later, -0.04, 0.086);
  // Both ends of his sash come out of the same knot, on the hip that is out of the wind, and pass
  // behind his arm. They start out level, or a bit higher in front, and that makes them wave up and
  // down. If they waved towards us, nobody would see it.
  for (let i = 0; i < 2; i++) {
    const [back, front] = sashes[i], y = 0.054 - 0.014 * i, z = -0.09 + 0.025 * i;
    hips.put(back.first, LEE * 0.07, y, z);
    hips.put(front.first, LEE * 0.07, y + 0.01 * i, z + 0.024 - 0.002 * i);
  }
  for (let i = 0; i < LYING; i++) {
    const half = PLEATS(i / (pleats[0].last - pleats[0].first)) / BODY, y = 0.055 - 0.045 * i, z = 0.086 - 0.0075 * (LYING - 1 - i) ** 2;
    hips.put(pleats[0].first + i, -half, y, z);
    hips.put(pleats[1].first + i, half, y, z);
  }

  // His right hand holds the flute out, and his left one Kaliya's tail up high.
  const [right, left] = arms, wave = 0.014 * sway + 0.02 * late;
  chest.put(right.first, -0.072, 0.163, -0.024);
  chest.put(right.first + 2, -0.318, 0.12 + wave, 0.064);
  rig.reach(right, UPPER, FORE, 0, -1, -0.1);
  chest.put(right.last, -0.371, 0.136 + wave, 0.077);
  chest.put(flute.first, -0.3, 0.096 + wave, 0.041);
  chest.put(flute.last, -0.544, 0.19 + 1.3 * wave, 0.041);
  chest.put(left.first, 0.072, 0.163, -0.024);
  chest.put(left.first + 2, 0.2, 0.4, 0.018);
  rig.reach(left, UPPER, FORE, 1, -0.4, 0.2);
  chest.put(left.last, 0.212, 0.452, 0.023);

  // The tail comes out of the water behind the hoods and the sash, goes through that hand and lashes about.
  const x = chest.right(0.208, 0.428, 0.018), y = chest.up(0.208, 0.428), z = chest.near(0.208, 0.428, 0.018);
  const lash = Math.sin(beat * Math.PI + 0.6) * (1 - 0.5 * calm), t = tail.first;
  rig.put(t, 0.3, -0.8, -0.35);
  rig.put(t + 1, 0.47, -0.37, -0.44);
  rig.put(t + 2, 0.51, 0.03, -0.38);
  rig.put(t + 3, 0.695, 0.23, -0.28);
  rig.put(t + 4, 0.585, 0.48, -0.12);
  rig.put(t + 5, x + 0.085, y - 0.065, z - 0.045);
  rig.put(t + 6, x - 0.055, y + 0.045, z - 0.045);
  rig.put(t + 7, x - 0.01, y + 0.17, z - 0.03);
  rig.put(t + 8, x + 0.12 + 0.03 * lash, y + 0.16 + 0.02 * lash, z - 0.02);
}

/** One leg: from the hip to the hood it stands on, or bent up in front of the other knee. */
function dress(side: number, leg: Curve, hood: Curve, up: number, sway: number): void {
  const j = rig.joints, ankle = leg.first + 2;
  hips.put(leg.first, side * 0.046, -0.011, 0);
  rig.put(
    ankle,
    mix(side * 0.115, hips.right(side * 0.05, -0.178 + 0.01 * sway, 0.11), up),
    mix(j[(hood.first + 3) * 4 + 1] + 0.095, hips.up(side * 0.05, -0.178 + 0.01 * sway), up),
    mix(0.04, hips.near(side * 0.05, -0.178, 0.11), up),
  );
  rig.reach(leg, THIGH, SHIN, side, 0.3 * up, mix(0.55, 0.3, up));
  // His toes point outwards on the ground and downwards in the air.
  rig.put(
    leg.last,
    j[ankle * 4] + side * mix(0.082, 0.03, up),
    j[ankle * 4 + 1] - mix(0.02, 0.082, up),
    j[ankle * 4 + 2] + mix(0.05, 0.03, up),
  );
}

/** A beat at which he balances on one leg. The drawing starts here, and it is the one still picture if nothing may move. */
export const POISE = 0.55;
pose(POISE, 0, 0);
