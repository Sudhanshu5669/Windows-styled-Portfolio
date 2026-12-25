import type { Take, Thing } from '../../../film';
import { during, ease, type Plane } from '../../../film/space';
import { mix } from '../../../maths';
import type { Vec3 } from '../../../stipple';
import { AIR as MOON_AIR, float, HELMET, moon, SUN, TOP, walk, WAY as MOON_WAY } from './moon';
import { air, around, fly, REACH, type Key, type Scene } from './scene';

/** The middle of the head with its headphones, the joint that it nods on, and the middle of the record. */
const HEAD: Vec3 = [0.053, 1.07, -0.25], NECK: Vec3 = [0.052, 0.977, -0.204], RECORD: Vec3 = [-0.843, 0.778, -0.568];
/** Both speakers: where the cone is and which way it looks. */
const CONES = [-1, 1].map(side => ({ at: [side * 0.77, 1.182, -0.838], turn: side * -0.435 }));
/** The song on the screen: where the first bar of its lowest track is, how far it is to the next bar and to the next track, and how many there are of both. */
export const SONG = { at: [-0.37, 0.989, -0.883], bar: 0.00625, track: 0.11, bars: 130, tracks: 4 } as const;

/** What to add to a place at the desk to get to the same one on the moon: the head is where the helmet is at the top of the jump. */
const AWAY: Vec3 = [HELMET[0] - HEAD[0], HELMET[1] + TOP.high - HEAD[1], HELMET[2] - HEAD[2]];
const back = ([x, y, z]: Vec3): Vec3 => [x - AWAY[0], y - AWAY[1], z - AWAY[2]];
const WAY: readonly Key[] = [
  ...MOON_WAY.map(key => ({ ...key, t: key.t - moon.long, eye: back(key.eye), target: back(key.target) })),
  { t: 0.6, eye: [-0.44, 1.56, 1.42], target: [0.035, 0.95, -0.53] },
  { t: 1.3, eye: [-0.5, 1.72, 1.2], target: [0.02, 0.9, -0.6], lens: 5 },
  { t: 2.1, eye: [0.8, 1.6, 1.35], target: [0.04, 0.9, -0.6], lens: 5 },
  { t: 2.5, eye: [0.66, 1.35, 0.2], target: [0.72, 1.18, -0.83] },
  { t: 3, eye: [0.72, 1.182, -0.73], target: [0.8, 1.182, -0.9] },
];
const AIR = [2.4, 1.7, 2.2, 4, 0.5] as const;

/** While the song is played, a line runs from one side of the page to the other. This is when that is, and how soft its edge is, in metres. */
const LINE = { start: 0.1, end: 0.95, soft: 0.07 };
/** The seam between two halves of somebody: how far it leans forward, as people do who jump or work, how wide it is, and how light it is inside of them. */
const SEAM = { lean: 0.36, wide: 0.025, inside: 0.45 };

export const desk: Scene = {
  long: 3,
  note: 'Somebody makes music all night.',
  needs: ['desk', 'desk.head'],
  from: { scene: moon, sooner: 1.2 },
  show(take, t, { half }, turned) {
    // Without the moon, all of it is over before it begins.
    const since = turned ? t : Infinity, soft = (from: number, to: number) => ease(during(since, from, to));
    const here = soft(-0.5, 0.1), [white, black, near, far, thick] = AIR.map((n, i) => mix(MOON_AIR[i], n, here));
    air(take, white, black, near, far, thick);
    take.camera.shift = [mix(0.5, 0.35, here), mix(-0.25, -0.28, here)];
    fly(take.camera, WAY, t);

    // They look away from us, unless they have only just begun to turn around.
    const beat = (((t % 0.46) + 0.46) % 0.46) / 0.46, turn = Math.PI * (soft(-1.15, 0) - 1), lit = soft(0.45, 0.9), who = take.add('desk.producer'), head = take.add('desk.head');
    for (const thing of [who, head]) {
      thing.at.move(...HEAD).turn(1, turn).move(-HEAD[0], -HEAD[1], -HEAD[2]);
      thing.gap = 2;
      thing.finer = 4;
      thing.outline = 2.5;
      thing.front = mix(1.6, 1.7, lit);
      thing.baked = lit;
      thing.pale = 0.8 * (1 - lit);
    }
    head.at.move(...NECK).turn(0, -0.17 * Math.cos(beat * 2 * Math.PI)).turn(1, 0.25 * Math.sin(t * 1.7)).move(-NECK[0], -NECK[1], -NECK[2]);
    take.lamp = [mix(SUN[0], 0, lit), mix(SUN[1], 0.35, lit), mix(SUN[2], 0.94, lit)];
    if (since < 0) arrive(take, since, turn, [who, head]);

    const [, y, z] = SONG.at, edge = Math.min(half, REACH) + 0.9, played = take.camera.across(mix(-edge, edge, during(since, LINE.start, LINE.end)), y, z);
    if (since > LINE.start) {
      const things = studio(take, t, beat);
      // Whatever has been played is the studio, and the rest of it is still among the stars. It's cut along a plane through the line
      // and our eye, so on the page it ends right at the line, and nobody can look into anything.
      const { eye } = take.camera, out = eye[2] - z, side = eye[0] - played, long = Math.hypot(out, side) * LINE.soft;
      if (since < LINE.end) for (const thing of things) thing.slice([-out / long, 0, side / long, (out * played - side * z) / long + 0.5]);
    }
    if (since >= LINE.end) return { kind: 'none' };
    return { kind: 'stars', t: moon.long + t, strength: 0.9, speed: 0.03 + 0.3 * Math.sin(Math.PI * during(since, -1.2, -0.2)) ** 2, song: { lined: during(since, -0.75, 0.15), played } };
  },
  window: (take, t) => (t < 2.1 ? undefined : around(take, [0.77, 1.182, -0.838], 0.115 * ease(during(t, 2.1, 2.35)) + 0.08 * ease(during(t, 2.6, 2.95)))),
};

/** Everything but whoever sits there. The record turns, and the speakers jump. */
function studio(take: Take, t: number, beat: number): readonly Thing[] {
  const room = take.add('desk'), record = take.add('desk.record'), kick = Math.exp(-beat * 5) * Math.sin(beat * 26);
  record.at.move(...RECORD).turn(1, -t * 5.5).move(-RECORD[0], -RECORD[1], -RECORD[2]);
  const cones = CONES.map(({ at: [x, y, z], turn }) => {
    const cone = take.add('desk.cone');
    cone.at.move(x, y, z).turn(1, turn).move(0, 0, 0.014 * kick);
    cone.baked = 0;
    cone.front = 1.6 + Math.abs(kick);
    return cone;
  });
  const things = [room, record, ...cones];
  for (const thing of things) thing.finer = 4;
  return things;
}

/**
 * It's the same somebody. The front half of them still is an astronaut, the back half already makes music, and all it takes is that
 * they turn around. Meanwhile the moon stays behind.
 */
function arrive(take: Take, t: number, turn: number, who: readonly Thing[]): void {
  const { ground, astronaut } = walk(take), apart = during(t, -0.5, -0.1);
  ground.at.move(-AWAY[0], -AWAY[1] - 30 * during(t, -1.2, -0.25) ** 3.5, -AWAY[2]);
  ground.there = 1 - ease(during(t, -0.5, -0.25));
  float(astronaut.at.move(...HEAD).turn(1, turn + Math.PI).move(-HELMET[0], -HELMET[1] - TOP.high, -HELMET[2]), moon.long + t);
  astronaut.baked = 1 - ease(during(t, -1.2, -0.85));
  // In the end the suit falls apart into stars, and those are what the song is made of.
  astronaut.scattered = 3 * apart ** 2;
  astronaut.there = 1 - apart;
  astronaut.through = during(t, -0.5, -0.35);
  /** Everything of them that is further in front than this, as they look, or everything behind that. */
  const half = (side: 1 | -1, far: number): Plane => {
    const x = -Math.sin(turn), z = -Math.cos(turn), k = side / SEAM.wide;
    return [x * k, -SEAM.lean * k, z * k, (SEAM.lean * HEAD[1] - x * HEAD[0] - z * HEAD[2] - far) * k + 0.5];
  };
  const seam = mix(-0.7, 0, ease(during(t, -1.2, -0.75)));
  astronaut.slice(half(1, seam), SEAM.inside);
  for (const thing of who) thing.slice(half(-1, seam + 0.75 * ease(during(t, -0.45, 0))), SEAM.inside);
}
