import type { Figure, Moment } from '../../figure';
import type { Film, Take } from '../../film';
import { Clock } from '../../film/clock';
import type { Reel } from '../../film/reel';
import { during, ease } from '../../film/space';
import { FIT } from '../closing';
import type { Stage } from './cast';
import reels from './reels.json';
import { scenes } from './scenes';
import { build, data, glsl, place, sky } from './sky';
import { ALL, at, begins, BEST, latest, SCENES } from './story';

// Five who have practised for so long that they are calm: Musashi, Arjun, Achilles, Hanuman and Lancelot. There is a circle in all
// of it, which is the sun, the rim of a pool, a shield, a pendant and the moon, and then the sun again.

type Has = (name: string) => boolean;
let has: Has = () => false;
const clock = new Clock({ all: ALL, best: BEST, ready: () => SCENES[0].needs.every(has), latest: now => latest(now, has) });
/** Goes on with another moment. */
export const jump = (to: number) => clock.jump(to);

const stage: { -readonly [key in keyof Stage]?: Stage[key] } = {};

function shoot(m: Moment, here: Has, [take, other]: readonly Take[]): number {
  has = here;
  clock.advance(m);
  const { scene, t } = at(clock.now);
  sky.clear(m.bottom, m.half);
  sky.time(m.time);
  const used = scenes[SCENES[scene].name](Object.assign(stage, { take, m, t, has }) as Stage, other);
  sky.camera(take.camera);
  // The first of them comes out of nothing but the sun.
  if (!m.still && scene === 0 && m.time - clock.came < 1.6) {
    const there = ease(during(m.time - clock.came, 0, 1.5));
    for (const thing of take.things()) {
      thing.there *= there;
      thing.scattered += 0.5 * (1 - there);
    }
  }
  return used ?? 1;
}

/** When each file has to be here. The shield is already in the eye of the fish. */
const needed = Object.keys(reels).map(name => begins(name as (typeof SCENES)[number]['name']) - (name === 'achilles' ? 3 : 0));

const film: Film = {
  folder: 'warriors',
  reels: Object.values(reels) as readonly unknown[] as readonly Reel[],
  few: 1,
  due: reel => (needed[reel] - clock.now) / clock.speed,
  sky: { glsl, data, dots: 200000 },
  beyond: [0.02, 0.02],
  shoot,
};

const figure: Figure = {
  glsl: glsl + place,
  build,
  data,
  film,
  room: 14,
  camera: { yaw: 0, pitch: 0, at: [0, 0, 0], fit: FIT, lean: 0 },
};

export const warriors = (): Figure => figure;
