import type { Take } from '../../../film';
import { during, ease, Place } from '../../../film/space';
import type { Vec3 } from '../../../stipple';
import { air, fly, round, type Key, type Scene } from './scene';

const LONG = 1.8;
/** The middle of the helmet, and of its visor. */
export const HELMET: Vec3 = [0.062, 1.6, 0.19];
const VISOR: Vec3 = [0.062, 1.62, 0.41];
/** How high the astronaut jumps, in metres, when that is, and how long it takes to get there. */
export const TOP = { high: 0.6, t: 0.6, long: 1.5 };

/** The last stretch of it already leads to the next scene, over the shoulder of whoever is there. */
export const WAY: readonly Key[] = [
  { t: -1.1, eye: [-3.4, 3.2, 17], target: [0.4, 1.6, 0] },
  { t: 0, eye: [-1.5, 1.15, 7.6], target: [0.1, 1.15, 0] },
  { t: 0.6, eye: [-1, 0.95, 5.1], target: [0, 1.25, 0] },
  { t: 1.2, eye: [-0.77, 1.75, 3.34], target: [0.04, 1.75, 0.09] },
  { t: LONG, eye: [-0.51, 2.55, 2.24], target: [0.054, 2.12, -0.01] },
];
/** How long the film is exposed, and the haze (see `air`). */
export const AIR = [1.5, 1.1, 8, 40, 0.6] as const;
/** Where the light comes from. */
export const SUN: Vec3 = [-0.62, 0.45, 0.64];

/** Moves the astronaut. Nothing falls fast up here, so at the highest place there is time to look around. */
export const float = (at: Place, t: number) => at.move(0, TOP.high * (1 - (1 - during(t, TOP.t - TOP.long, TOP.t)) ** 2), 0).turn(2, 0.09 * Math.sin(t * 1.9)).turn(1, 0.12 * Math.sin(t * 1.3));

/** Puts in the moon and the astronaut, who still have to get to their places. */
export function walk(take: Take) {
  const ground = take.add('moon'), astronaut = take.add('moon.astronaut');
  ground.finer = 4;
  ground.outline = 0.4;
  astronaut.gap = 2.6;
  astronaut.finer = 4;
  return { ground, astronaut };
}

export const moon: Scene = {
  long: LONG,
  note: 'Somebody takes a walk on the moon.',
  needs: ['moon', 'moon.astronaut'],
  show(take, t) {
    air(take, ...AIR);
    take.camera.shift = [0.5, -0.25];
    fly(take.camera, WAY, t);
    float(walk(take).astronaut.at, t);
    return { kind: 'stars', t, strength: 0.9, speed: 0.03 };
  },
  // Usually the astronaut turns into somebody else. As long as that one is still on the way, something else is in the visor.
  window(take, t) {
    if (t < 0.8) return undefined;
    const { x, y, zoom } = take.camera.project(...float(new Place(), t).point(...VISOR));
    return round(x, y, 0.13 * zoom * ease(during(t, 0.8, 1.2)) + 5.5 * during(t, 1.1, LONG) ** 3);
  },
};
