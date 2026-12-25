import { during, ease, land } from '../../../film/space';
import { mix } from '../../../maths';
import { around, LENS, type Scene } from './scene';
import { hole, MIDDLE, shadow } from './space';

/** How far it leans towards us, so that India is in the middle. */
const LEAN = 0.37;

/**
 * First it's the black hole. We rise above its disc and fly through it, and the dark ball in the middle turns out to be a planet at
 * night: the lights of the cities come on, all the light around it gathers in one place, and there the sun comes up.
 */
export const earth: Scene = {
  long: 2.3,
  note: 'And one small planet, with all of us on it.',
  needs: ['earth'],
  from: { scene: hole, sooner: 1.15 },
  show(take, t) {
    const soft = (from: number, to: number) => ease(during(t, from, to)), dive = during(t, 1.3, 2.3);
    const size = mix(shadow(hole.long + t), 1.36 + 0.1 * t, soft(-1.05, 0.3)), far = mix(Math.sqrt((LENS / size) ** 2 + 1), 1.04, ease(dive) ** 0.6);
    const { camera } = take;
    camera.eye = [0, 0, far];
    camera.target = [0, 0, 0];
    camera.shift = MIDDLE;
    camera.lens = LENS;
    camera.roll = 0.12 * (1 - land(during(t, -0.6, 1))) - 0.5 * dive ** 2;
    camera.aim();
    // The sun is right behind it, and comes around.
    const sun = mix(-1.5, 1.15, soft(-0.9, 1.9)), lamp = take.lamp = [-Math.cos(sun) * 0.96, mix(-0.12, 0.28, soft(-0.2, 1.2)), Math.sin(sun) * 0.96] as const;
    const thing = take.add('earth');
    thing.at.turn(0, LEAN).turn(1, mix(1.5, 0, land(during(t, -0.9, 1.2))));
    // Not before the disc has stopped passing in front of it.
    thing.there = soft(-0.75, -0.4);
    // One half of its light is the cities, and the other half is the sun.
    const cities = soft(-0.75, -0.05), day = soft(-0.25, 0.7);
    thing.front = cities + day;
    thing.baked = cities / Math.max(cities + day, 1e-3);
    thing.behind = day;
    thing.finer = 4;
    const speed = Math.max(0.05, 0.8 * Math.sin(Math.PI * during(t, -1.1, 0.5)) ** 2, dive), { look } = camera, along = (axis: number) => look[axis] * lamp[0] + look[axis + 3] * lamp[1] + look[axis + 6] * lamp[2];
    const ring = during(t, 0.25, 0.9);
    // The hole was where the middle of the sky is, and the planet goes to the middle of the screen.
    const centred = soft(-1.15, 0);
    // By now, all of the hole has turned into stars.
    if (ring === 1) return { kind: 'stars', t, strength: 0.8, speed, centred };
    // The sky leaves room for the ball, and the disc has to pass in front of it.
    thing.hides = false;
    return {
      kind: 'hole', t: hole.long + t, strength: mix(1, 0.8, soft(-0.6, 0)), speed, centred,
      dawn: {
        above: soft(-1.15, -0.4), out: 14 * during(t, -0.8, 0.1) ** 3, lean: -0.8 * soft(-1.15, 0.1), disc: during(t, -0.6, -0.05),
        sun: Math.atan2(along(1), along(0)), gathered: soft(-0.45, 0.4), ring, shadow: during(t, -0.65, 0.05),
      },
    };
  },
  window: (take, t) => (t < 1.35 ? undefined : around(take, [0, 0, 1], 0.004 + 0.75 * during(t, 1.35, 2.2) ** 2.4)),
};
