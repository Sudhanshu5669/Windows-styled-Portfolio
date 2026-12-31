// The walk that never stops. Whoever he is, and whatever is in his way, it's always the same one: bent forward, one heavy step
// after the other.

import { between, turn, type Skeleton } from '../../film/bones';
import { gait } from '../../film/gait';
import { ease } from '../../film/space';
import { mix, unit } from '../../maths';
import type { Vec3 } from '../../stipple';

/** Seconds for two steps, how far a foot goes from front to back, and which part of that time it's on the ground. */
export const CYCLE = 2.2;
const REACH = 0.72, GROUND = 0.64;
/** All of them were sculpted with their toes up a little, and the front half of their boots stays on the ground while the heel comes up. */
const FLAT = 0.149;
const { pace, step } = gait({ cycle: CYCLE, reach: REACH, ground: GROUND, heel: [0.104, -0.045], ball: [0.027, 0.056], flat: FLAT, strike: 0.2, push: 0.62, kick: 0.26, lift: 0.05 });

/** So many metres he goes in a second, against the wind. */
export const PACE = pace;
/** How long a leg can get, from the hip to the ankle. */
const LEG = 0.885;

/** Where he is, for his legs. */
export interface Way {
  /** How many double steps he has made. His right heel comes down whenever it's a whole number. */
  steps: number;
  /** How far he has come. */
  x: number;
  /** How high the ground is where one foot stands: -1 is his right one and 1 his left one. */
  ground(x: number, side: -1 | 1): number;
  /** How high his hips are above the ground, all in all. */
  height: number;
  /** How much thicker the soles of his boots are than most, in metres. */
  sole?: number;
  /** How far he leans into it, on top of the usual, in radians. */
  lean?: number;
}

/** What his feet are doing: how high each of them is, and how long ago each one came down, in seconds. */
export interface Feet {
  right: number;
  left: number;
}

/** Where a foot stands that came down in a certain step. */
export const foothold = (step: number, way: Pick<Way, 'x' | 'steps'>) => way.x + (step - way.steps) * CYCLE * PACE + REACH / 2;

const feet: Feet = { right: 0, left: 0 };

/** Takes his legs, his back and his head through the step that he is in. His arms go along, and whoever he is can use them for something else after that. */
export function walk(bones: Skeleton, way: Way, time: number): Feet {
  const { steps, lean = 0, sole = 0 } = way, a = 2 * Math.PI * steps, over = a - 2 * Math.PI * 0.32, side = Math.cos(over), bob = Math.cos(2 * over);
  // The storm shakes him, and he never gives way.
  const shaken = 0.5 * Math.sin(time * 1.7) + 0.3 * Math.sin(time * 2.9 + 1) + 0.2 * Math.sin(time * 4.7 + 2);
  const down = -0.052 + 0.02 * bob;
  const stands = ([['right', -1, steps], ['left', 1, steps + 0.5]] as const).map(([name, which, count]) => {
    const begun = Math.floor(count), q = count - begun, foot = step(q), from = foothold(begun - (which > 0 ? 0.5 : 0), way);
    const here = way.ground(from, which), next = way.ground(from + CYCLE * PACE, which), swing = Math.max(0, (q - GROUND) / (1 - GROUND));
    feet[name] = q * CYCLE;
    // On its way to a higher place it goes up first, and to a lower one it comes down last.
    const high = mix(here, next, ease(next > here ? Math.min(1, swing * 1.5) : Math.max(0, swing * 1.5 - 0.5)));
    return { which, foot, y: high + foot.y + sole - way.height };
  });
  // His hips are as high as his legs allow.
  let hips = down;
  for (const { which, foot, y } of stands) {
    const hip = bones.was(which < 0 ? 'thigh.R' : 'thigh.L'), far = Math.min(Math.abs(foot.z), LEG * 0.7);
    hips = Math.min(hips, y + Math.sqrt(LEG * LEG - far * far) - hip[1]);
  }
  bones.rest().move(-0.034 * side, hips, 0.018 * Math.sin(2 * a + 0.6));
  bones.turn('hips', 0.04 + lean * 0.6 + 0.025 * Math.sin(2 * a + 0.4), 0.12 * Math.cos(a), -0.045 * side);
  bones.turn('waist', lean * 0.4 + 0.03 * Math.sin(2 * a - 0.2) + 0.012 * shaken, -0.1 * Math.cos(a - 0.2), 0.03 * side);
  bones.turn('chest', 0.02 * Math.sin(2 * a - 0.5) + 0.016 * shaken, -0.13 * Math.cos(a - 0.35), 0.02 * side);
  // Whatever the rest of him does, he keeps looking at where he is going.
  bones.hold('neck', turn(0.03 + lean * 0.6 + 0.02 * Math.sin(2 * a - 0.8), 0.02 * Math.cos(a))).hold('head', turn(0.05 + lean * 0.35 + 0.02 * Math.sin(2 * a - 1.1) + 0.015 * shaken, 0.03 * Math.cos(a - 0.4), 0.02 * side));
  for (const { which, foot, y } of stands) {
    const s = which < 0 ? 'R' : 'L', was = bones.was(`foot.${s}`);
    bones.reach(`thigh.${s}`, `shin.${s}`, `foot.${s}`, [mix(was[0], which * 0.1, 0.6), y, foot.z], [which * 0.22, 0, 1]);
    for (const [part, pitch] of [['foot', foot.pitch], ['toes', foot.toes]] as const) bones.hold(`${part}.${s}`, turn(pitch, which * 0.06));
  }
  return feet;
}

/** How an arm swings that has nothing to do: against its leg, and not much, because he keeps his elbows close to him. */
export function swing(bones: Skeleton, side: 'R' | 'L', steps: number, much = 1): void {
  const back = Math.cos(2 * Math.PI * steps - 0.3) * (side === 'R' ? 1 : -1) * much;
  bones.turn(`arm.${side}`, 0.2 * back).turn(`forearm.${side}`, -0.06 - 0.08 * Math.abs(back) + 0.06 * back);
}

/**
 * He leans on something long that he holds in his right hand, such as an ice axe or a staff. It goes along with his left foot, and stays
 * where he has put it until he has passed it. His bones have to be called `grip`, where he holds it, and `tip`, where it meets the ground.
 */
export function lean(bones: Skeleton, way: Way, { ahead, aside, lift = 0.1, hand }: { ahead: number; aside: number; lift?: number; hand: Vec3 }): void {
  const count = way.steps + 0.5, begun = Math.floor(count), q = count - begun, from = foothold(begun - 0.5, way) + ahead, swung = ease(Math.max(0, (q - GROUND) / (1 - GROUND)));
  const height = (at: number) => way.ground(at - ahead, 1) - way.height, here = from + CYCLE * PACE * swung;
  const tip: Vec3 = [-aside, mix(height(from), height(from + CYCLE * PACE), swung) + lift * Math.sin(Math.PI * swung), here - way.x];
  const grip = bones.was('grip'), was = bones.was('tip'), long = Math.hypot(grip[0] - was[0], grip[1] - was[1], grip[2] - was[2]), up = unit([grip[0] - was[0], grip[1] - was[1], grip[2] - was[2]]);
  // His hand would like to be here, so the staff leans that way.
  const [x, y, z] = bones.at('arm.R'), to = unit([x + hand[0] - tip[0], y + hand[1] - tip[1], z + hand[2] - tip[2]]), across = (v: Vec3, axis: Vec3): Vec3 => {
    const d = v[0] * axis[0] + v[1] * axis[1] + v[2] * axis[2];
    return unit([v[0] - axis[0] * d, v[1] - axis[1] * d, v[2] - axis[2] * d]);
  };
  const how = between(up, across([1, 0, 0], up), to, across([1, 0, 0], to)), joint = bones.was('hand.R'), a = joint[0] - grip[0], b = joint[1] - grip[1], c = joint[2] - grip[2];
  const wrist: Vec3 = [tip[0] + to[0] * long + how[0] * a + how[1] * b + how[2] * c, tip[1] + to[1] * long + how[3] * a + how[4] * b + how[5] * c, tip[2] + to[2] * long + how[6] * a + how[7] * b + how[8] * c];
  bones.reach('arm.R', 'forearm.R', 'hand.R', wrist, [-0.5, -0.6, -0.6]).hold('hand.R', how);
}
