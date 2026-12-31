import type { Figure, Moment } from '../../figure';
import type { Film, Take } from '../../film';
import { Clock } from '../../film/clock';
import type { Reel } from '../../film/reel';
import { ease, during, fly, type Key } from '../../film/space';
import { clamp } from '../../maths';
import { FIT } from '../closing';
import { BESIDE, mix3, wayIn, type Stage, type Walker } from './cast';
import reels from './reels.json';
import { mixWind, scarf } from './scarf';
import { ALL, around, at, begins, BEST, FRONT, lasts, WORLDS } from './story';
import { build, data, glsl, place, weather } from './weather';
import { worlds } from './worlds';

// One walk that never stops, while the world around it changes. Somebody climbs a mountain in a thunderstorm, then a front of bad
// weather goes over him, and somebody else is on a battlefield, in the same step. All that stays is his scarf.

type Has = (name: string) => boolean;
let has: Has = () => false;
const arrived = (world: number) => WORLDS[around(world)].needs.every(has);
const clock = new Clock({ all: ALL, best: BEST, from: -FRONT, ready: () => arrived(0), latest: () => Infinity });
/** Whether the next front brings the same world once more, and how far waves have gone along his scarf in all the times that it did. */
let again = false, extra = 0;
/** Goes on with another moment. */
export const jump = (to: number) => clock.jump(to);

const placeOf = (world: number) => worlds[WORLDS[world].name];

/** The way of the camera through all worlds, compared to where he is. After the last one, it's where it began. */
const KEYS: readonly Key[] = WORLDS.flatMap((_, i) => placeOf(i).keys.map(key => ({ ...key, t: key.t + begins(i) })));
const LAPS: readonly Key[] = [-ALL, 0, ALL].flatMap(lap => KEYS.map(key => ({ ...key, t: key.t + lap })));

/** How far waves have gone along his scarf when he enters a world, in radians. At the end it's a number of whole waves, or it would jump there. */
const WAVES = WORLDS.reduce<number[]>((sum, _, i) => [...sum, sum[i] + placeOf(i).wind.fast * lasts(i)], [0]);
const WHOLE = 200 * Math.PI, EVEN = (Math.max(1, Math.round(WAVES[WORLDS.length] / WHOLE)) * WHOLE) / WAVES[WORLDS.length];

/** He never stands still. If the next world hasn't arrived when its front has to set out, he goes through this one again. */
function goOn(m: Moment): void {
  const { world, t } = at(clock.now), end = clock.now - t + lasts(world), sets = clock.now < end - FRONT;
  clock.advance(m);
  if (sets && clock.now >= end - FRONT) again = !arrived(world + 1);
  if (!again || clock.now < end) return;
  clock.jump(clock.now - lasts(world));
  extra += placeOf(world).wind.fast * lasts(world);
}

/** How far from the middle he can get on a phone, in units of the page. */
const ASIDE = 0.6;

const stage: { -readonly [key in keyof Stage]?: Stage[key] } = {};

function shoot(m: Moment, here: Has, takes: readonly Take[]): number {
  has = here;
  goOn(m);
  const { world, t, other, s, front } = at(clock.now, !clock.rounds && !m.still, again), [first, second, third] = takes;
  weather.clear(m.bottom, m.half, m.time);
  // The front comes in from the right. When it has gone all the way, the new world is all there is.
  const passing = front !== undefined, x = passing ? (-front / FRONT) * (m.half + 0.8) : 0, lean = -0.22;

  /** One of the worlds, seen from where the camera is, and whoever is in it. */
  const enter = (take: Take, which: number, since: number, side: number): Walker => {
    const place_ = placeOf(which), way = wayIn(place_, since), { camera } = take;
    fly(camera, LAPS, clock.now, BESIDE.lens);
    camera.eye = [camera.eye[0] + way.x, camera.eye[1] + way.height, camera.eye[2]];
    camera.target = [camera.target[0] + way.x, camera.target[1] + way.height, camera.target[2]];
    Object.assign(camera, { near: 0.4, far: 1200 });
    camera.aim();
    // On a phone he stays close to the middle, or we would lose him.
    const aside = camera.project(way.x, way.height + 1, 0).x;
    camera.shift = [clamp((2.6 - m.half) / 1.1, 0, 1) * (ASIDE * Math.tanh(aside / ASIDE) - aside), 0];
    if (passing) Object.assign(take.front, { x, lean, side: side ? 1 : -1 });
    return place_.show(Object.assign(stage, { take, m, t: since, time: m.time, x: way.x, y: way.height, way, has: here, side }) as Stage);
  };
  // Until the front has reached the middle, the next world is behind it. After that, the last one is still ahead of it.
  const him = enter(first, world, t, other >= 0 ? Number(s > 0) : Number(passing)), here_ = placeOf(world);
  const them = other >= 0 ? enter(third, other, s, Number(s < 0)) : undefined;
  if (passing) weather.front(x, lean, 0.22);
  weather.camera(first.camera);
  // The scarf is in both worlds, so it's in a picture of its own, and only the first front of all brings it along.
  second.camera.look.set(first.camera.look);
  Object.assign(second.camera, { eye: first.camera.eye, target: first.camera.target, lens: first.camera.lens, shift: first.camera.shift, near: first.camera.near, far: first.camera.far });
  Object.assign(second.exposure, first.exposure);
  second.lamp = first.lamp;
  second.behind = first.behind;
  if (passing && other < 0) Object.assign(second.front, first.front);
  // While it changes hands, it gets as wide as the next one needs it.
  const there = other >= 0 ? placeOf(other) : here_, [from, to] = s < 0 ? [here_, there] : [there, here_], changed = ease(during(s < 0 ? s : t, -0.5, 0.5)), blown = (WAVES[world] + here_.wind.fast * t + extra) * EVEN;
  if (has('scarf')) scarf(second, him, mix3(from.collar, to.collar, changed), mixWind(from.wind, to.wind, changed), blown, them, s < 0 ? changed : 1 - changed);
  return other >= 0 ? 3 : 2;
}

/** When each file has to be here: as soon as the front that brings its world can be seen. */
const needed = Object.keys(reels).map(name => begins(Math.max(0, WORLDS.findIndex(world => world.name === name))) - FRONT);

const film: Film = {
  folder: 'onward',
  reels: Object.values(reels) as readonly unknown[] as readonly Reel[],
  few: 1,
  due: reel => (needed[reel] - clock.now) / clock.speed,
  sky: { glsl, data, dots: 200000 },
  fronts: true,
  flat: 0.03,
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

export const onward = (): Figure => figure;
