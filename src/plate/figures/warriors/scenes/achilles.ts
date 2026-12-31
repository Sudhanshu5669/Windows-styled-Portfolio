import { during, ease, type Key } from '../../../film/space';
import { cross, mix, unit } from '../../../maths';
import type { Vec3 } from '../../../stipple';
import { add3, bonesOf, breath, fly, mix3, settle, vase, type Stage } from '../cast';
import { sky } from '../sky';
import { ahead, BESIDE, CLOSE, HIT, rolled } from './archer';

/** His elbow is in the middle of his shield, and his hand so far to the side of that. */
const HAND = -0.266, ARM = 0.262;
/** That way he holds it while he waits for the arrow. Later it swings to his side like a door. */
const RAISED: Vec3 = [0.05, 1.5, 0.3], ASIDE: Vec3 = [0.3, 1.18, 0.11];
/** So much of the arrow stays in front of his shield. */
const STUCK = 0.9;
/** The middle between his eyes, in the pose he was sculpted in, and how far each of them is from it. He looks a little to his right there. */
export const EYES = { at: [-0.0433, 1.6742, 0.1257] as Vec3, apart: 0.0302, turned: 0.33 };

const bones = bonesOf('achilles', 'achilles');
/** At first the camera sees nothing but the shield, wherever the middle of that is, and in the end nothing but his eyes. */
const way = (shield: Vec3, eyes: Vec3): readonly Key[] => [
  { t: 0, eye: add3(shield, [0, 0, CLOSE]), target: shield },
  { t: HIT + 0.05, eye: add3(shield, [0, 0, CLOSE]), target: shield },
  { t: 1.4, eye: add3(shield, [-0.12, 0, 2.1]), target: add3(shield, [-0.03, 0, 0]) },
  { t: 2.9, eye: [-0.55, 1.5, 4], target: [0, 1.42, 0.1] },
  { t: 3.9, eye: [-0.35, 1.56, 3], target: [0, 1.52, 0.1] },
  { t: 6, eye: add3(eyes, [0, 0, 1]), target: eyes },
  { t: 8, eye: add3(eyes, [0, 0, 0.92]), target: eyes },
];

/** Whoever has seen everything doesn't have to hurry. */
export function achilles({ take, m, t, has }: Stage): void {
  const { camera } = take, calm = breath(m.time), aside = ease(during(t, 1.5, 3.3)), hit = t > HIT ? Math.exp(-(t - HIT) * 9) * Math.sin((t - HIT) * 60) : 0, gone = ease(during(t, 6.3, 7.7));
  bones.rest().turn('chest', 0.006 * calm, 0.05 * (1 - aside)).turn('neck', 0, 0.1 * aside).turn('head', 0.1 * (1 - aside), (EYES.turned - 0.1) * aside);
  // The shield goes its own way, as far from his shoulder as his arm is long, and his arm follows it.
  const shoulder = bones.at('arm.L'), raised = add3(RAISED, shoulder, -1), held = (to: Vec3) => add3(add3(shoulder, unit(to), ARM), [0, 0.003 * calm, 0]);
  const at = add3(held(mix3(raised, add3(ASIDE, shoulder, -1), aside)), [0, 0, -0.04 * settle(t - HIT, 22, 8) * (1 - aside)]);
  const out = unit([Math.sin(1.12 * aside), 0.03 * aside + 0.1 * Math.sin(Math.PI * aside), Math.cos(1.12 * aside)]), right = unit(cross([0, 1, 0], out)), up = cross(out, right);
  const between = bones.at('head', EYES.at);
  fly(camera, way(held(raised), between), t);
  camera.shift = [0.05 * hit, 0.03 * hit];
  Object.assign(take.exposure, { white: mix(1.7, 1.2, during(t, 1.5, 3.4)), black: 1.35 });
  Object.assign(take.air, { from: 2, to: 6, thick: 0.2 });

  const who = take.add('achilles');
  bones.reach('arm.L', 'forearm.L', 'hand.L', add3(at, right, HAND), [0.7, -0.5, 0.5]);
  who.pose = bones.done();
  const parts = [who];
  for (const name of ['achilles.head', 'achilles.arm'] as const) {
    if (!has(name)) continue;
    const part = take.add(name);
    part.pose = who.pose;
    parts.push(part);
  }
  if (has('achilles.shield')) {
    const shield = take.add('achilles.shield');
    shield.at.move(...at).face(right, up, out);
    parts.push(shield);
    // The arrow that we have followed all the way strikes it, and stays there.
    if (has('archer.arrow')) {
      const arrow = take.add('archer.arrow'), far = t < HIT ? camera.eye[2] - at[2] - ahead(HIT - t) : STUCK;
      arrow.at.move(...at).face(right, up, out).turn(0, 0.03 * hit).move(...BESIDE, far).turn(0, -Math.PI / 2).turn(1, rolled(Math.min(t, HIT)));
      parts.push(arrow);
    }
  }
  if (has('achilles.spear')) {
    const spear = take.add('achilles.spear');
    spear.at.move(-0.3545, 0.999, 0.0897);
    parts.push(spear);
  }
  for (const part of parts) {
    part.pale = 0.15;
    part.gap = 1;
    part.finer = 4;
    part.largest = 1.6;
    part.grooves = 0.6;
    // The shield was there before. Whatever we can see of him beside it comes a moment later.
    part.there = part.name.endsWith('.shield') || part.name.startsWith('archer') ? 1 - gone : (1 - gone) * ease(during(t, 0, 0.6));
    part.scattered = 0.35 * gone;
    if (part.name === 'achilles.shield') vase(part);
  }

  // Troy burns. Of everybody there, two eyes are left.
  const fire = ease(during(t, 3.2, 6.8));
  sky.embers(m.time, 0.25 + 0.75 * fire, [0, 1.5, 0.6], 3);
  sky.smoke(0.9 * fire, m.time, 0.5, mix(0.2, 1.3, fire));
  const eyes = camera.project(...between);
  // They close, and when they open again, they are somebody else's.
  sky.eyes(eyes.x, eyes.y, EYES.apart * eyes.zoom, 1.1 * ease(during(t, 5.9, 7)), 1 - ease(during(t, 7.8, 7.97)));
}
