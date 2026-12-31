import { during, ease, type Key } from '../../../film/space';
import { mix } from '../../../maths';
import { bonesOf, breath, DISC, fly, type Stage } from '../cast';
import { fall, PETALS } from '../petals';
import { sky } from '../sky';

/** Where the apple tree stands, and where the pommel of his sword is. */
const TREE = [1.75, 0, -1.6] as const, POMMEL = [0.03, 1.18, 0.3] as const;
const END = 10.5;

const bones = bonesOf('lancelot', 'lancelot');
const WAY: readonly Key[] = [
  { t: 0, eye: [0.2, 2.75, 4.4], target: [0.2, 2.95, -1.2] },
  { t: 0.9, eye: [0.15, 2.6, 5], target: [0.15, 2.75, -1.2] },
  { t: 3, eye: [-0.3, 1.45, 8.6], target: [0, 1.24, 0] },
  { t: 4.2, eye: [-0.35, 1.45, 8.2], target: [0, 1.24, 0] },
  { t: 6, eye: [-0.3, 1.52, 3.1], target: [0, 1.44, 0.1] },
  { t: 7.1, eye: [-0.1, 1.52, 3.2], target: [0, 1.44, 0.1] },
  { t: 9.2, eye: [0, 1.4, 9], target: [0, 1.3, 0] },
  { t: END, eye: [0, 1.4, 9.4], target: [0, 1.3, 0] },
];

/** The best of all knights, and the gentlest. He waits, and so does his sword. */
export function lancelot({ take, m, t, has }: Stage): void {
  const { camera } = take, calm = breath(m.time), gone = ease(during(t, END - 1.5, END - 0.1));
  fly(camera, WAY, t);
  Object.assign(take.exposure, { white: 1.12, black: 0.92 });
  Object.assign(take.air, { from: 6, to: 13, thick: 0.35 });

  const who = take.add('lancelot');
  bones.rest().turn('chest', 0.006 * calm).turn('neck', -0.003 * calm).turn('head', -0.05 * ease(during(t, 5, 6.2)) + 0.05 * ease(during(t, 7.2, 8.4)));
  // His hands rest on the sword, so they don't go up and down with his chest.
  for (const [side, x] of [['R', -0.7], ['L', 0.7]] as const) bones.reach(`arm.${side}`, `forearm.${side}`, `hand.${side}`, bones.was(`hand.${side}`), [x, -0.7, -0.1]);
  who.pose = bones.done();
  if (has('lancelot.cape')) {
    const cape = take.add('lancelot.cape');
    cape.pose = who.pose;
    cape.wind = 0.012;
  }
  const sword = take.add('lancelot.sword');
  sword.at.move(...POMMEL).turn(2, Math.PI);
  sword.pale = 0.75;
  if (has('lancelot.banner')) take.add('lancelot.banner').at.move(...TREE).move(-0.62, 0.02, 0.72).turn(1, -0.25).turn(0, -0.2);
  if (has('lancelot.tree')) {
    take.add('lancelot.tree').at.move(...TREE);
    // One flower, thousands of times.
    const bloom = take.add('lancelot.flower');
    bloom.at.move(...TREE);
    bloom.flock = 'lancelot.tree';
    bloom.baked = 0;
    bloom.wind = 0.012;
    bloom.pale = 1;
    bloom.bright = 2;
    bloom.outline = 0.6;
  }
  const there = t < 1.2 ? ease(during(t, 0, 1.1)) : 1 - gone;
  for (const thing of take.things()) {
    thing.gap = 1.2;
    thing.finer = thing.flock ? 1 : 4;
    if (!thing.flock) thing.largest = 1.3;
    thing.pale = Math.max(thing.pale, 0.15);
    thing.there = there;
    thing.scattered = 0.25 * (1 - there);
  }

  // The moon turns into the sun of another morning.
  sky.disc(DISC.x, DISC.y, DISC.r, 0.95, { gold: gone, moon: 1 - gone, glow: mix(0.3, 0.6, gone), mist: 0.55 * gone });
  sky.water(0, 0, 0.1, 0.85 * ease(during(t, END - 1, END)));
  fall(take, 'lancelot.petal', m.time, { ...PETALS, many: mix(1, PETALS.many, gone) }).finer = 0.25;
}
