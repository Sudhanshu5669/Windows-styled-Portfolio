import { between, type Turn } from '../../../film/bones';
import { during, ease, land, type Key } from '../../../film/space';
import { cross, mix, unit } from '../../../maths';
import type { Vec3 } from '../../../stipple';
import { add3, beside, bonesOf, breath, carry, DISC, fly, mix3, settle, turned, type Stage } from '../cast';
import { fall, PETALS } from '../petals';
import { sky } from '../sky';

/** When he cuts, how many seconds that takes, and when the two halves are on the water. */
const CUT = 7, FAST = 0.18, DOWN = 8.7;
/** When the petal comes down, where it is when the blade gets there, and where it falls. */
const COMES = 3.3, PETAL: Vec3 = [-0.14, 1.27, 0.85];
export const POOL: Vec3 = [0, 0, 1.65];

/** Where the grips of his swords are, where the blades point, and where the edges look, in the pose he was sculpted in. */
const LONG = { at: [-0.3811, 0.825, 0.1505], blade: [-0.6143, -0.6143, 0.4954], edge: [0.105, -0.9559, 0.2742] } as const satisfies Record<string, Vec3>;
const SHORT = { at: [0.378, 0.8257, 0.1536], blade: [0.5873, -0.6852, 0.4307], edge: [-0.1247, -0.9368, 0.327] } as const satisfies Record<string, Vec3>;

/** The cut goes from his left hip to above his right shoulder, past the front, all in one plane. */
const DRAWN: Vec3 = unit([0.55, -0.35, -0.76]), RAISED: Vec3 = unit([-0.66, 0.7, 0.27]);
const AXIS = unit(cross(RAISED, DRAWN)), AHEAD = cross(AXIS, DRAWN), WIDE = 2 * Math.PI - Math.acos(DRAWN[0] * RAISED[0] + DRAWN[1] * RAISED[1] + DRAWN[2] * RAISED[2]);
const blade = (a: number): Vec3 => add3([DRAWN[0] * Math.cos(a), DRAWN[1] * Math.cos(a), DRAWN[2] * Math.cos(a)], AHEAD, Math.sin(a));
/** Halfway to his hip, the blade passes in front of him. */
const PAST = { blade: unit([0.12, -0.55, 0.83]), edge: [0.3, -0.8, 0.2] } as const satisfies Record<string, Vec3>;

const bones = bonesOf('musashi', 'musashi');
const WAY: readonly Key[] = [
  { t: 0, eye: [0, 1.15, 7.6], target: [0, 1.02, 0] },
  { t: 2, eye: [0.1, 1.2, 6.2], target: [0, 1.12, 0] },
  { t: 3.4, eye: [-0.32, 1.52, 1.8], target: [0, 1.51, 0.1] },
  { t: 4.9, eye: [-0.22, 1.53, 1.6], target: [0.01, 1.51, 0.1] },
  { t: 6.4, eye: [0.3, 1.2, 6.9], target: [-0.05, 1.28, 0] },
  { t: 7.7, eye: [0.1, 1.3, 7.1], target: [-0.05, 1.25, 0] },
  { t: 9.2, eye: [0, 3.2, 4.6], target: [0, 0.1, 1.5], lens: 5.5 },
  { t: 10.7, eye: [0, 4.5, 1.67], target: POOL, lens: 4 },
];

/** A thousand days, and ten thousand more: he stands still, and then there is a petal. */
export function musashi({ take, m, t }: Stage): void {
  const { camera } = take, calm = breath(m.time), coil = ease(during(t, 4.9, 6.7)), cut = land(during(t, CUT, CUT + FAST)), after = settle(t - CUT, 11, 5), a = WIDE * cut;
  fly(camera, WAY, t);
  Object.assign(take.exposure, { white: 1.15, black: 0.95 });

  // His body: he winds up towards his left hip, and lets go. His head keeps looking at us.
  const wound = coil * (1 - 1.75 * cut), who = take.add('musashi');
  bones.rest().move(0, 0.002 * calm - 0.045 * coil * (1 - 0.4 * cut), 0.02 * coil).turn('hips', 0, 0.18 * wound).turn('waist', 0.04 * coil, 0.3 * wound).turn('chest', 0.008 * calm + 0.05 * coil * (1 - cut), 0.26 * wound);
  bones.turn('neck', 0, -0.34 * wound).turn('head', -0.004 * calm, -0.36 * wound);
  for (const [side, x] of [['R', -0.35], ['L', 0.35]] as const) bones.reach(`thigh.${side}`, `shin.${side}`, `foot.${side}`, bones.was(`foot.${side}`), [x, 0.1, 1]);
  // His hand, and the sword in it.
  const near = mix3(add3([0, 0, 0], LONG.at), [0.13, 1.02, 0.34], coil), goal = mix3(near, [-0.5, 1.6, 0], cut), out = Math.sin(Math.PI * cut);
  let up: Vec3, edge: Vec3;
  if (t < CUT) [up, edge] = coil < 0.5 ? [mix3(LONG.blade, PAST.blade, coil * 2), mix3(LONG.edge, PAST.edge, coil * 2)] : [mix3(PAST.blade, DRAWN, coil * 2 - 1), mix3(PAST.edge, AHEAD, coil * 2 - 1)];
  else [up, edge] = [blade(a), cross(AXIS, blade(a))];
  up = unit(up);
  const how: Turn = between(LONG.blade, beside(LONG.edge, LONG.blade), up, beside(edge, up)), grip = turned(how, add3(LONG.at, bones.was('hand.R'), -1));
  bones.reach('arm.R', 'forearm.R', 'hand.R', add3(add3(goal, [0, -0.04 * out, 0.2 * out]), grip, -1), [mix(-0.8, -0.5, cut), mix(-0.2, -0.6, cut), mix(-0.6, 0.5, cut)]);
  bones.hold('hand.R', how).twist('wrist.R', 'hand.R');
  bones.turn('arm.L', -0.12 * coil * (1 - cut), 0, 0.1 * coil + 0.12 * after);
  const swing = after * 0.35 + 0.03 * Math.sin(m.time * 0.9);
  bones.turn('tail', 0.1 * swing, 0, swing * (1 - during(t, CUT + 0.4, CUT + 2))).turn('slipped', 0, 0, 0.25 * (after - during(t, CUT, CUT + 1)));
  who.pose = bones.done();
  who.gap = 1.2;
  who.pale = 0.3;
  who.finer = 4;
  who.largest = 1.2;
  for (const sword of [carry(take.add('musashi.katana'), who, bones, 'katana', LONG.at, LONG.blade, LONG.edge), carry(take.add('musashi.wakizashi'), who, bones, 'wakizashi', SHORT.at, SHORT.blade, SHORT.edge)]) {
    sword.pale = 0.75;
    // While we look down, their tips would still be in the picture.
    sword.there = 1 - ease(during(t, 8.7, 9.4));
  }

  // What the blade leaves in the air.
  const gone = during(t, CUT + FAST, CUT + 0.9);
  if (cut > 0 && gone < 1) sky.arc(goal, DRAWN, AHEAD, Math.max(0.12, a * gone), a, 0.35, 0.82, 1.1 * (1 - gone) ** 2);

  // A petal comes down past his eyes, slower and slower, and gets on with it in two halves.
  if (t > COMES) {
    const falling = during(t, COMES, CUT), fallen = during(t, CUT, DOWN), high = (1 - falling) ** 2.1, size = mix(0.045, 0.11, ease(during(t, 4.9, 6.4)));
    for (const half of fallen > 0 ? [-1, 1] : [0]) {
      const petal = take.add('lancelot.petal'), sway = 0.11 * Math.sin(t * 1.9) * Math.sqrt(high);
      const place = fallen > 0 ? mix3(PETAL, add3(POOL, [0.09 * half, 0.012, 0.03 * half]), fallen * fallen * (3 - 2 * fallen)) : add3(PETAL, [sway + 0.16 * Math.sqrt(high), 0.48 * high, -0.12 * high]);
      petal.at.move(...place).turn(1, mix(0.5 * Math.sin(t * 1.3), 0.5 * half, fallen)).turn(0, mix(0.55 * Math.sin(t * 1.7) - 0.2, -1.5, ease(fallen))).turn(2, 0.35 * Math.sin(t * 1.1) + half * 1.4 * Math.sin(Math.PI * fallen)).scale(size);
      if (half) petal.fade = [half * 90, 0, 0, 0.5];
      petal.cut = half !== 0;
      petal.there = during(t, COMES, COMES + 0.4) * (1 - during(t, 10.4, 11.1));
      petal.finer = 3;
      petal.pale = 1;
      petal.baked = 0;
    }
  }

  // Rings: around his feet at first, then where the petal has come down. One of them gets golden, and that's the pool.
  if (t < CUT) {
    sky.water(0, 0, 0.1, 0.85);
    for (let i = 0; i < 3; i++) {
      const k = ((m.time * 0.16 + i / 3) % 1 + 1) % 1;
      sky.ring(i, 0.25 + 1.9 * k, 0.5 * Math.sin(Math.PI * k) * (1 - during(t, 5.4, 6.8)));
    }
  } else {
    sky.water(...POOL, 0.85 * (1 - during(t, 8.4, 10)));
    const since = t - DOWN + 0.15;
    for (let i = 0; i < 4; i++) {
      const k = during(since, i * 0.32, i * 0.32 + 2.6), last = i === 1;
      sky.ring(i, last ? mix(0.02, 1, land(k)) : 0.03 + (1.5 - 0.1 * i) * k, last ? during(k, 0, 0.05) * mix(0.9, 1.2, k) : k > 0 && k < 1 ? 0.95 * (1 - k) * (1 - during(t, 10.4, 11.4)) : 0, last ? ease(during(k, 0.35, 0.8)) : 0);
    }
  }
  // The sun stays behind him, wherever we go. Only when we look down it's gone.
  sky.disc(DISC.x, sunrise(take), DISC.r, 0.95 * (1 - during(t, 8.6, 9.8)), { gold: 1, glow: 0.6, mist: 0.55 });
  fall(take, 'lancelot.petal', m.time, PETALS).finer = 0.25;
}

/** How high up on the page the sun is. Its disc is where the moon was before, and it goes up while the camera looks down. */
function sunrise({ camera: { look, lens } }: Stage['take']): number {
  return DISC.y - 0.137 + (lens * look[5]) / Math.sqrt(Math.max(1 - look[5] ** 2, 0.01));
}
