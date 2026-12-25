import { during, ease } from '../../../film/space';
import { mix } from '../../../maths';
import type { Vec3 } from '../../../stipple';
import { air, fly, type Key, type Scene } from './scene';

const HIT = 0.95;
/** Where the ball is. It bounces once on its way in, and comes past us on its way out. */
function ball(t: number): Vec3 {
  if (t < HIT) {
    const k = during(t, -1, HIT), bounce = 0.72, y = k < bounce ? mix(2.15, 0.06, (k / bounce) ** 1.7) : mix(0.06, 0.5, Math.sin((((k - bounce) / (1 - bounce)) * Math.PI) / 2));
    return [mix(9, -8.3, k), y, mix(0, 0.2, k)];
  }
  const k = (t - HIT) / 0.5;
  return [-8.3 + 3.1 * k, 0.5 + 1.15 * k, 0.2 + 1.9 * k];
}

/** A place behind the ball. With a smaller number, it's closer to it. */
function behind(t: number, far: number): Vec3 {
  const [x, y, z] = ball(t);
  return [x + 0.62 * far, y + 0.13 * far, z + 0.1 * far];
}
/** After the ball, down the pitch, and then to the side of whoever hits it. */
const WAY: readonly Key[] = [
  { t: -1, eye: behind(-1, 0.32), target: ball(-1), roll: 0.5 },
  { t: -0.4, eye: behind(-0.4, 0.8), target: [-8.8, 1.1, 0], roll: 0.12 },
  { t: 0.2, eye: [1.6, 1.35, 0.35], target: [-8.8, 1.15, 0] },
  { t: 0.75, eye: [-5.1, 1.3, 1.7], target: [-8.9, 1.25, 0] },
  { t: 1.3, eye: [-5.6, 1.3, 1.9], target: [-8.9, 1.35, 0] },
  { t: 2.6, eye: [-5.9, 1.32, 1.75], target: [-8.9, 1.45, 0], roll: 0.03 },
];

/** A ball comes in, and somebody hits it out of the ground. */
export const stadium: Scene = {
  long: 2.6,
  note: 'Somebody hits a six.',
  needs: ['stadium', 'stadium.arms', 'ball'],
  show(take, t) {
    air(take, 1.7, 1.2, 14, 90, 0.7);
    const { camera } = take;
    camera.shift = [0.45, -0.25];
    camera.far = 260;
    fly(camera, WAY, t);
    const ground = take.add('stadium');
    ground.finer = 4;
    ground.outline = 0.15;
    for (const who of ['stadium.keeper', 'stadium.batter']) {
      const thing = take.add(who);
      thing.gap = 2;
      thing.finer = 4;
    }
    // The bat waits behind the shoulder, comes down through the ball, and goes up on the other side.
    const arms = take.add('stadium.arms'), swing = mix(-4.4 + 0.07 * Math.sin(t * 8), 0.22, ease(during(t, HIT - 0.2, HIT + 0.17))) - 0.22 * ease(during(t, HIT + 0.17, HIT + 0.7));
    arms.at.move(-8.75, 1.33, 0.06).turn(2, swing).move(8.75, -1.33, -0.06);
    arms.gap = 2;
    arms.finer = 4;
    arms.baked = 0.6;
    const thing = take.add('ball');
    thing.at.move(...ball(t)).turn(2, t * 21).turn(0, 0.4).scale(0.13);
    thing.baked = 0;
    thing.gap = 1.6;
    return { kind: 'none' };
  },
};
