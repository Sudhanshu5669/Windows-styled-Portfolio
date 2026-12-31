import { turn } from '../../../film/bones';
import { during, ease, land, spring, type Key } from '../../../film/space';
import { clamp, cross, mix, unit } from '../../../maths';
import type { Vec3 } from '../../../stipple';
import { add3, beside, bonesOf, breath, fly, mix3, vase, type Stage } from '../cast';
import { fall, PETALS } from '../petals';
import { sky } from '../sky';
import { POOL } from './musashi';

/** When he lets go, and how high above him the fish turns. */
const LOOSE = 7.9, HIGH = 4.9, AIM = 0.275;
/** The bow's grip and the string he has drawn, in the pose he was sculpted in. */
const GRIP = [0, 1.515, AIM] as const, NOCK = 0.895;
/** In the eye of the fish there is a shield, and somebody behind it. All of that is so much smaller than he is, */
const SMALL = 0.129;
/** and by the end of this, we are so far away from it, in its own metres. */
export const CLOSE = 2.6;
/** No camera can look straight up and still know where the top is, so it ends up a tiny bit beside that. */
const ASLANT = 0.005;
/** How long this takes, and how long after that the arrow strikes. */
const END = 11;
export const HIT = 0.3;
/** Where it flies: so far to the right and up from the middle of the picture. */
export const BESIDE = [0.07, 0.05] as const;
/** We follow it, and it's so many metres ahead of us, until it hits the shield, `left` seconds from now. */
export const ahead = (left: number) => 1 + 0.7 * (1 - clamp(left / 1.3, 0, 1)) ** 3;
/** How far it has turned around itself, so many seconds before or after the end of this. */
export const rolled = (after: number) => 7 * Math.max(END - LOOSE + after, 0);

const bones = bonesOf('archer', 'archer'), limbs = bonesOf('archer', 'archer.bow');
/** How much further each of the five parts of a limb turns when he lets go. */
const SPRINGS = [0.0572, 0.0587, 0.0641, 0.0686, 0.079];

/** The bow: `free` is 0 while he holds the string and 1 when it's straight, and `hum` how far the string swings after that. */
function draw(free: number, hum: number): Float32Array {
  limbs.rest();
  for (const [side, way] of [['R', -1], ['L', 1]] as const) SPRINGS.forEach((much, i) => limbs.turn(`limb${i + 1}.${side}`, 0, 0, way * much * free));
  // Both halves of the string go from a tip to where they meet: at his fingers, and later right in the middle.
  const low = NOCK - GRIP[1], middle = mix(low, limbs.at('cord.L')[1], free) + hum;
  for (const side of ['R', 'L'] as const) {
    const name = `cord.${side}`, [x, y] = limbs.at(name), [a, b] = limbs.was(name);
    limbs.hold(name, turn(0, 0, Math.atan2(middle - y, -x) - Math.atan2(low - b, -a)));
  }
  return limbs.done();
}

const WAY: readonly Key[] = [
  { t: 0, eye: [0, 4.5, 1.67], target: POOL, lens: 4 },
  { t: 1.7, eye: [0, 4.3, 1.68], target: POOL, lens: 4.3 },
  { t: 3.2, eye: [0.4, 4.4, 7.4], target: [0, 0.6, 0.9], lens: 7.5 },
  { t: 4.6, eye: [0, 3.4, 12.4], target: [0, 1.02, 0.6], lens: 11.5 },
  { t: 5.6, eye: [0, 3.2, 11.6], target: [0, 1.04, 0.5], lens: 11.5 },
  { t: 7.3, eye: [-0.55, 1.3, 2.9], target: [0.02, 1.13, 0.2], lens: 8 },
  { t: 8.05, eye: [-0.5, 1.35, 2.75], target: [0.02, 1.2, 0.22], lens: 8 },
  { t: 8.9, eye: [-0.12, 1.75, 1.35], target: [0, 4.3, AIM], lens: 6.5 },
  { t: 10, eye: [-0.02, 3.5, 0.5], target: [0, HIGH, AIM], lens: 6.5 },
  { t: END, eye: [0, HIGH - CLOSE * SMALL, AIM + ASLANT], target: [0, HIGH, AIM], lens: 8 },
];

/** He only sees the eye of the fish. */
export function archer({ take, m, t, has }: Stage, other: Stage['take']): number {
  const { camera } = take, calm = breath(m.time), since = t - LOOSE, free = spring(during(since, 0, 0.3), 1.6), near = ease(during(t, 5.8, 7.2));
  fly(camera, WAY, t);
  // In the end it's as bright here as it is where the shield is.
  const arrived = ease(during(t, END - 0.7, END));
  Object.assign(take.exposure, { white: mix(1.12, 1.7, arrived), black: mix(mix(1.05, 1.2, near), 1.35, arrived) });

  const who = take.add('archer');
  bones.rest().turn('chest', 0.006 * calm, 0, 0).turn('head', -0.008 * calm - 0.1 * ease(during(since, 0.1, 0.9)));
  // The string takes nothing along but the arrow. His hand stays where it was.
  const hand = bones.was('hand.R');
  bones.reach('arm.R', 'forearm.R', 'hand.R', [hand[0], hand[1] - 0.012 * free, hand[2] + 0.004 * free], [-0.6, -0.8, -0.2]);
  who.pose = bones.done();
  who.pale = 0.3;
  who.gap = 1.2;
  who.finer = 4;
  who.largest = 1.3;
  who.grooves = 0.7;
  who.there = ease(during(t, 1.5, 2.4));
  const bow = take.add('archer.bow');
  bow.at.move(...GRIP);
  bow.pose = draw(free, since > 0 ? 0.035 * Math.exp(-since * 4) * Math.sin(since * 75) : 0);
  bow.pale = 0.15;
  bow.there = who.there;
  bow.finer = 4;
  bow.largest = 1.4;
  bow.grooves = 0.4;
  // The string is as thin as a line of ink, so it's black on white paper, and white on black.
  const string = take.add('archer.string');
  string.at.copy(bow.at);
  string.pose = bow.pose;
  string.pale = 1;
  string.front = 1.6;
  string.hides = false;
  string.there = who.there;

  const pool = take.add('archer.pool');
  pool.at.move(...POOL);
  pool.there = ease(during(t, 0, 0.9));
  pool.bright = 1.2;
  pool.outline = 0.3;
  pool.finer = 4;
  pool.largest = 1.4;

  // His target turns over his head, and he looks for it in the water.
  const spin = m.time * 0.55, wheel = take.add('archer.wheel');
  wheel.at.move(0, HIGH, AIM).turn(0, Math.PI / 2).turn(2, spin);
  wheel.pale = 0.2;
  wheel.finer = 4;
  wheel.largest = 1.6;
  wheel.there = during(t, 7.6, 8.2) * (1 - during(t, END - 0.6, END - 0.1));
  if (has('achilles.shield')) {
    const shield = take.add('achilles.shield');
    // It faces the place from which we see it last.
    shield.at.move(0, HIGH, AIM).turn(0, Math.PI / 2 - Math.atan(ASLANT / (CLOSE * SMALL))).scale(SMALL);
    shield.there = during(t, 8.2, 8.6);
    vase(shield);
  }
  // The arrow leaves the bow, and then we follow it. It has to get as small as the world in the eye of the fish, but the closer it
  // is to us, the smaller it can be without looking any different.
  const arrow = take.add('archer.arrow'), { eye, target, look } = camera, right: Vec3 = [look[0], look[3], look[6]], up: Vec3 = [look[1], look[4], look[7]];
  const way = since <= 0 ? 0 : 0.62 * land(during(since, 0, 0.3)) + 5 * Math.max(since - 0.1, 0) ** 2, follow = ease(during(t, LOOSE + 0.3, LOOSE + 1.5)), size = mix(1, SMALL, during(t, LOOSE + 0.3, LOOSE + 1));
  const there = unit(add3(target, eye, -1)), flown = add3([0, NOCK + 0.004 * calm + way, AIM], eye, -1), led = add3(add3([0, 0, 0], there, ahead(END + HIT - t)), add3([0, 0, 0], add3([right[0] * BESIDE[0], right[1] * BESIDE[0], right[2] * BESIDE[0]], up, BESIDE[1])));
  const along = unit(mix3([0, 1, 0], there, follow)), side = beside([1, 0, 0], along);
  arrow.at.move(...add3(eye, mix3(flown, led, follow), size)).face(side, along, cross(side, along)).turn(1, rolled(t - END)).scale(size);
  arrow.there = who.there;
  arrow.pale = 0.2;
  arrow.finer = 4;
  arrow.largest = 2;

  sky.water(POOL[0], -0.02, POOL[2], 0);
  for (let i = 0; i < 4; i++) {
    const k = ((m.time * 0.2 + i / 4) % 1 + 1) % 1, rim = i === 3 && t < 1.2;
    sky.ring(i, rim ? 1 : 0.95 * k, rim ? 1.2 * (1 - during(t, 0.5, 1.2)) : 0.55 * Math.sin(Math.PI * k) * during(t, 0.6, 1.6) * (1 - during(t, 5.2, 6.2)), rim ? 1 : 0.25);
  }
  if (t < 4) fall(take, 'lancelot.petal', m.time, { ...PETALS, many: PETALS.many * (1 - during(t, 2, 4)) }).finer = 0.25;

  // What is in the water: the wheel, as far below it as it is above it in the world.
  const seen = ease(during(t, 0.3, 1.4)) * (1 - ease(during(t, 2, 2.7)));
  if (seen <= 0) return 1;
  const rim = camera.project(...POOL), at = other.camera;
  Object.assign(at, { eye: camera.eye, target: camera.target, lens: camera.lens, shift: camera.shift, roll: camera.roll });
  at.aim();
  other.outside = true;
  Object.assign(other.exposure, take.exposure);
  const r = 0.97 * rim.zoom;
  Object.assign(other.iris, { x: rim.x, y: rim.y, w: r, h: r, corner: r, side: 1 });
  const mirrored = other.add('archer.wheel'), wave = 0.012 * Math.sin(m.time * 2.3);
  mirrored.at.move(wave, mix(-1.6, -2.2, during(t, 0, 2.4)), POOL[2] + wave).turn(0, -Math.PI / 2).turn(2, -spin).scale(1.12);
  mirrored.there = seen;
  mirrored.scattered = 0.5 * (1 - seen);
  mirrored.pale = 0.3;
  mirrored.finer = 4;
  mirrored.largest = 1.4;
  return 2;
}
