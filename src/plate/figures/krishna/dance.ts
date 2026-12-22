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
export const coils = [rig.curve(5), rig.curve(5), rig.curve(5)];
/** Where his heads are, which way they look (-1 is left) and how large they are. */
export const HOODS = [
  // The two that Krishna stands on.
  { x: -0.125, y: -0.33, z: 0.03, face: -1, size: 0.9 },
  { x: 0.125, y: -0.33, z: 0.03, face: 1, size: 0.9 },
  // Tall ones behind him. The first two leave room for the ends of Krishna's sash, whichever way the wind blows.
  { x: -0.46, y: -0.035, z: -0.32, face: 1, size: 1.02 },
  { x: 0.48, y: -0.065, z: -0.32, face: -1, size: 1.02 },
  { x: -0.67, y: -0.12, z: -0.16, face: 1, size: 1 },
  { x: 0.69, y: -0.16, z: -0.16, face: -1, size: 1 },
  // Lower ones to the sides and in front.
  { x: -0.8, y: -0.34, z: 0, face: 1, size: 0.95 },
  { x: 0.81, y: -0.38, z: 0, face: -1, size: 0.95 },
  { x: -0.4, y: -0.31, z: 0.14, face: 1, size: 0.95 },
  { x: 0.42, y: -0.34, z: 0.14, face: -1, size: 0.95 },
  { x: 0.02, y: -0.5, z: 0.24, face: 1, size: 0.95 },
];
export const hoods = HOODS.map(() => rig.curve(6));

/** How high the river is. */
export const RIVER = -0.88;

/** Where his body comes out of the water: five joints for each loop. */
export const LOOPS = [
  [[-0.64, -1.14, 0.42], [-0.52, -0.83, 0.44], [0.04, -0.69, 0.44], [0.5, -0.79, 0.38], [0.63, -1.1, 0.34]],
  [[-1.06, -1.08, 0.14], [-1, -0.8, 0.14], [-0.81, -0.68, 0.16], [-0.61, -0.8, 0.18], [-0.55, -1.08, 0.18]],
  [[0.53, -1.08, 0.2], [0.59, -0.82, 0.2], [0.79, -0.7, 0.18], [0.98, -0.82, 0.14], [1.04, -1.08, 0.12]],
];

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
 * he has given in.
 */
export function pose(beat: number, time: number, calm: number): void {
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
    rig.put(first, x * 0.2, RIVER - 0.12, z * 0.5);
    rig.put(first + 1, x * 0.62, RIVER + 0.02 + 0.2 * tall, z * 0.8);
    rig.put(first + 2, atX * 1.09, RIVER + 0.02 + 0.66 * tall, z - 0.01);
    rig.put(first + 3, atX * 1.02, atY - 0.005, z - 0.01);
    rig.put(first + 4, atX + face * 0.03, atY + 0.055 * size, z + 0.01);
    rig.put(first + 5, atX + face * 0.165 * size, atY - 0.02 + nod - bow, z + 0.05);
  }
  for (let i = 0; i < LOOPS.length; i++) {
    for (let k = 0; k < 5; k++) {
      const [x, y, z] = LOOPS[i][k];
      rig.put(coils[i].first + k, x, y + (k === 2 ? 0.012 * Math.sin(time * 0.7 + i * 2) : 0), z);
    }
  }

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
