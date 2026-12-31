import { turn } from '../../../film/bones';
import { gait } from '../../../film/gait';
import { during, ease, type Key } from '../../../film/space';
import { cross, mix, unit } from '../../../maths';
import type { Vec3 } from '../../../stipple';
import { add3, beside, bonesOf, breath, DISC, fly, type Stage } from '../cast';
import { fall, type Fall } from '../petals';
import { sky } from '../sky';
import { EYES as BEFORE } from './achilles';

/** He was sculpted with his toes up a little. */
const FLAT = 0.092, CYCLE = 2.5, REACH = 0.68;
/** So fast he comes towards us, and this is what his feet do. */
const { pace: PACE, ankle: ANKLE, step } = gait({ cycle: CYCLE, reach: REACH, ground: 0.62, heel: [0.1192, -0.028], ball: [0.0971, 0.212], flat: FLAT, strike: 0.3, push: 0.62, kick: 0.3, lift: 0.06 });
/** His eyes, his pendant, and the gada in his fist, in the pose he was sculpted in. */
const EYES: Vec3 = [0, 1.7678, 0.3472], APART = 0.0334;
export const PENDANT: Vec3 = [0.0028, 1.465, 0.2902], ROUND = 0.0392;
const FIST: Vec3 = [-0.5332, 0.7515, 0.1666], SIZE = 0.85;
/** When he comes to a halt, and how long all of it takes. */
const HALT = 15.8, END = 19.6;

/** The gods let it rain flowers on him. */
const FLOWERS: Omit<Fall, 'many'> = { large: 0.03, middle: [0, 1.2, 0.6], box: 2.8, wind: [0.03, -0.42, -0.05], sway: 0.05, tumble: 1.2, pink: 0.4 };

const bones = bonesOf('hanuman', 'hanuman');
const WAY: readonly Key[] = [
  // The camera backs away from him, but not as fast as he walks.
  { t: 4.2, eye: [0.45, 0.8, 8.4], target: [0, 1.06, 0] },
  { t: 6.7, eye: [0.3, 0.6, 7.1], target: [0, 1, 0] },
  { t: 7.6, eye: [0.6, 0.5, 4.4], target: [0, 0.6, 0.1] },
  { t: 8.7, eye: [0.7, 0.42, 2.1], target: [0, 0.2, 0.12] },
  { t: 9.8, eye: [0.2, 0.36, 2], target: [-0.03, 0.2, 0.12] },
  { t: 11.2, eye: [-0.85, 0.44, 2], target: [-0.5, 0.35, 0.3] },
  { t: 12.7, eye: [-0.9, 0.98, 1.75], target: [-0.42, 0.88, 0.2] },
  { t: 14.1, eye: [0.25, 1.12, 1.7], target: [0, 1.08, 0.2] },
  { t: 15.4, eye: [0.42, 1.5, 1.6], target: [0, 1.48, 0.22] },
  { t: 16.8, eye: [-0.16, 1.76, 1.7], target: [0, 1.76, 0.28] },
  { t: 17.9, eye: [-0.06, 1.74, 1.5], target: [0, 1.7, 0.28] },
];

/** He could tear all of it down. He walks. */
export function hanuman({ take, m, t, has }: Stage): void {
  const { camera } = take, calm = breath(m.time), p = 0.12 + Math.min(t, HALT + 0.6) / CYCLE, walking = 1 - ease(during(t, HALT - 0.6, HALT + 0.8)), a = 2 * Math.PI * p, lean = 2 * Math.PI * (p - 0.31);
  // He is white, on paper as well.
  Object.assign(take.exposure, { white: 1.15, black: 1.25 });

  const who = take.add('hanuman'), side = Math.cos(lean), bow = 0.05 + 0.2 * ease(during(t, 16.6, 17.7)) * (1 - ease(during(t, 18.2, 19.2)));
  bones.rest().move(-0.03 * side * walking, (-0.05 + 0.017 * Math.cos(2 * lean)) * walking, 0.015 * Math.sin(2 * a) * walking);
  bones.turn('hips', 0.03 * walking, 0.11 * Math.cos(a) * walking, -0.035 * side * walking).turn('waist', 0, -0.1 * Math.cos(a - 0.15) * walking, 0.025 * side * walking);
  bones.turn('chest', 0.02 * walking + 0.007 * calm, -0.13 * Math.cos(a - 0.3) * walking, 0.02 * side * walking);
  // Whatever his feet do, his eyes stay on us.
  bones.hold('neck', turn(0.04 * walking + bow * 0.4, 0.02 * Math.cos(a) * walking)).hold('head', turn(bow + 0.012 * Math.cos(2 * lean) * walking, 0.015 * Math.cos(a) * walking, 0.01 * side * walking));
  let since = 9, where = 0;
  for (const [name, x, q] of [['R', -0.15, p % 1], ['L', 0.15, (p + 0.5) % 1]] as const) {
    const foot = step(q), was = bones.was(`foot.${name}`);
    bones.reach(`thigh.${name}`, `shin.${name}`, `foot.${name}`, [mix(was[0], x, walking), mix(ANKLE, foot.y, walking), was[2] + foot.z * walking], [x * 1.6, 0, 1]);
    for (const [part, pitch] of [['foot', foot.pitch], ['toes', foot.toes]] as const) bones.hold(`${part}.${name}`, turn(mix(FLAT, pitch, walking), x < 0 ? -0.1 : 0.1));
    if (q * CYCLE < since) [since, where] = [q * CYCLE, x];
  }
  // His arms swing against his legs, and the one with the gada hardly does.
  const back = Math.cos(a - 0.25) * walking;
  bones.turn('arm.R', 0.1 + 0.13 * back, 0, -0.03).turn('forearm.R', -0.1 - 0.05 * back).hold('hand.R', turn(0.62 + 0.1 * back, -0.45)).twist('wrist.R', 'hand.R');
  bones.turn('arm.L', -0.02 - 0.27 * back, 0, 0.02).turn('forearm.L', -0.12 - 0.12 * back);
  // Whatever hangs on him comes a little later.
  const late = (much: number, by: number) => much * Math.cos(a - by) * walking;
  bones.turn('beads', 0.012 * Math.cos(2 * lean - 0.8) * walking, 0, 0.03 * Math.cos(lean - 0.7) * walking);
  for (let i = 1; i <= 3; i++) bones.turn(`cloth${i}`, 0.07 * Math.cos(2 * a - 0.7 * i) * walking - 0.02 * i, late(0.05, 0.6 * i), late(0.06, 0.5 * i));
  for (let i = 1; i <= 6; i++) bones.turn(`tail${i}`, 0.05 * Math.sin(m.time * 1.1 - 0.7 * i), 0.09 * Math.sin(m.time * 0.8 - 0.75 * i), 0.07 * Math.sin(m.time * 0.95 - 0.6 * i));
  who.pose = bones.done();
  who.gap = 1.2;
  who.pale = 0.1;
  who.finer = 4;
  who.combed = true;
  who.largest = 1.6;
  who.outline = 0.5;
  who.grooves = 0.8;
  who.bright = 1.3;
  // His strands are open below, and where they stand up or hang over, that's the side we look at.
  who.inside = 0.8;

  if (has('hanuman.gada')) {
    const gada = take.add('hanuman.gada'), swing = 0.1 * Math.cos(a - 1) * walking, up = unit([-0.2, -0.87, 0.44 - swing]), right = beside([0.9, 0, 0.4], up);
    gada.at.move(...bones.at('hand.R', FIST)).face(right, up, cross(right, up)).scale(SIZE);
    gada.gap = 1.2;
    gada.finer = 4;
    gada.largest = 1.6;
    gada.grooves = 0.8;
    gada.pale = 0.1;
    gada.there = who.there;
  }

  // In the end, his pendant is where the moon will be. It leans on his chest and looks down a little, so we look up at it.
  const near = (ROUND * 8) / DISC.r, low = add3(bones.at('beads', PENDANT), [0, 0.914, 0.405], (-DISC.y * near) / 8);
  const eyes = bones.at('head', EYES), [x, y, z] = eyes;
  fly(camera, [{ t: 0, eye: [x, y, z + (0.92 * APART) / BEFORE.apart], target: eyes }, { t: 1.6, eye: [x + 0.03, y + 0.01, z + 1.15], target: eyes }, ...WAY, { t: END - 0.3, eye: add3(low, [0, -0.405, 0.914], near), target: low }], t);
  const gone = ease(during(t, END - 0.8, END));
  for (const thing of take.things()) thing.there = 1 - gone;
  sky.disc(DISC.x, DISC.y, DISC.r, 0.95 * gone, { gold: 0.25 * (1 - gone), moon: 1, glow: 0.3 });

  // He comes out of the smoke of a city that he has set on fire, and it rains flowers on him.
  const seen = camera.project(x, y, z);
  sky.eyes(seen.x, seen.y, APART * seen.zoom, 1.1 * (1 - ease(during(t, 0.6, 1.7))), ease(during(t, 0.08, 0.34)));
  if (t < 2.4) {
    // At first there is only his outline in the smoke.
    who.haze = 1 - ease(during(t, 0.5, 2.3));
    who.through = 1 - ease(during(t, 0.4, 1.7));
  }
  sky.smoke(mix(0.9, 0.42, ease(during(t, 0.6, 4))) * (1 - ease(during(t, 10.6, 14.6))), m.time, 0.5, mix(1.3, 0.1, ease(during(t, 0.6, 4))));
  if (t < 11) sky.embers(m.time, 1 - ease(during(t, 6.6, 10.6)), [0, 1.2, 0.8], 3.4);
  else fall(take, 'lancelot.flower', m.time, { ...FLOWERS, many: 0.7 * ease(during(t, 11, 13.1)) * (1 - ease(during(t, 17.6, 19.2))) });
  if (walking > 0.1 && since < 1.4) sky.dust(where, 0.01, REACH / 2 + 0.06 - PACE * since, since + 0.01);
}
