import { during, ease } from '../../../film/space';
import type { Vec3 } from '../../../stipple';
import { bonesOf, BESIDE, set, shake, stand, type Steps, type World } from '../cast';
import steps from '../steps/rain.json';
import { swing, walk } from '../walk';
import { weather } from '../weather';

const bones = bonesOf('rain', 'rain.walker');

/** When the bus is right in front of him, how fast it is, how far it is from him, and where its wheels are. */
const PASSES = 2.95, FAST = 8.6, BESIDE_HIM = 1.95, WHEELS = [3.1, -3.05] as const;
/** How high the water stands. */
const WATER = -0.045;

/** Monday. */
export const rain: World = {
  steps: steps as Steps,
  sole: -0.004,
  collar: [0.065, 0.065, 0.02],
  wind: { fast: 9, wild: 0.55, hangs: -0.1, short: 0.95 },
  keys: [
    { t: 0, ...BESIDE },
    { t: 2.7, eye: [0.7, 1.25, 9.9], target: [0.7, 1.7, 0], lens: 5.1 },
    { t: 5.7, eye: [2.9, 1.0, 4.1], target: [0.12, 1.28, 0], lens: 5.1 },
  ],
  show({ take, t, time, x, y, way, side }) {
    take.lamp = [-0.35, 0.48, 0.8];
    take.behind = [0.58, 0.52, -0.62];
    Object.assign(take.air, { from: 4.5, to: 24, thick: 0.86 });
    Object.assign(take.exposure, { white: 1.25, black: 1 });

    const lid = take.add('storm.lid');
    lid.at.move(-t * 2, 4, 0);
    Object.assign(lid, { front: 0.8, behind: 0.9, outline: 0.4, largest: 1.7, finer: 4 });
    set(take, 'rain.street rain.ground rain.near', { front: 0.95, behind: 1.05, bright: 1.75, wind: 0.05 });
    const auto = take.add('rain.auto');
    auto.at.move(-2.7, -0.06, -1.5).turn(1, Math.PI - 0.12);
    Object.assign(auto, { front: 0.9, behind: 1.1, bright: 1.5, largest: 1.4, finer: 4 });

    // The bus that he hasn't caught goes by, right through the largest puddle. That was the end of his umbrella.
    const him = x + 0.1, bus = him + (t - PASSES) * FAST, soaked = t > PASSES;
    if (Math.abs(bus - him) < 15) {
      const it = take.add('rain.bus');
      it.at.move(bus, -0.06 + 0.012 * Math.sin(time * 17), BESIDE_HIM).turn(2, 0.004 * Math.sin(time * 9));
      Object.assign(it, { front: 1.05, behind: 1.1, largest: 1.7, finer: 4, gap: 1 });
    }
    const hit = Math.max(0, t - PASSES - 0.42), braces = ease(during(hit, 0, 0.18)) * (1 - ease(during(hit, 0.5, 1.4)));

    const who = stand(take.add('rain.walker'), x, y), feet = walk(bones, { ...way, lean: 0.05 + 0.10 * braces }, time);
    // The wind pulls at whatever he holds.
    const pulls = 0.5 * Math.sin(time * 2.1) + 0.3 * Math.sin(time * 5.3 + 1);
    bones.turn('arm.L', -0.10 * pulls - 0.2 * braces, 0.05 * pulls, 0.05 * Math.sin(time * 1.7)).turn('hand.L', -0.09 * pulls - (soaked ? 0.22 : 0), 0, 0.08 * Math.sin(time * 3.1));
    swing(bones, 'R', way.steps, 0.12);
    who.pose = bones.done();
    who.wind = 0.15;

    const umbrella = take.add(soaked ? 'rain.umbrella' : 'rain.whole'), [a, b, c, d, e, f, g, h, i] = bones.turned('hand.L');
    // What is left of it flaps in the wind.
    const flaps = soaked ? 0.05 * Math.sin(time * 13) + 0.03 * Math.sin(time * 21 + 1) : 0;
    umbrella.at.copy(who.at).move(...bones.at('grip')).face([a, d, g], [b, e, h], [c, f, i]).turn(2, flaps).turn(0, 0.6 * flaps);
    Object.assign(umbrella, { front: 1.1, behind: 1.4, largest: 1.3, finer: 2, gap: 1, pale: 0.35 });

    // It pours. Whatever falls into the water makes a ring there.
    weather.flurry(side, { way: [-3.6, -9.5, 0.4], trail: 0.05, dots: 24, much: 0.40, large: 0.95 });
    weather.rings(side, { bed: WATER + 0.012, r: 0.13, dots: 30, much: 0.30, large: 0.8 });
    const wheel = (which: 0 | 1, far: number): Vec3 => [bus + WHEELS[which], WATER, far];
    if (Math.abs(bus - him) < 9) weather.burst(side, { at: wheel(1, BESIDE_HIM - 1.0), age: true, up: 3.4, wide: 2.6, life: 0.9, falls: 1, blown: 1.1, trail: 0.04, dots: 5, much: 0.10, large: 1.05 });
    weather.burst(side, { at: [him - 0.1, WATER, 0.55], age: t - PASSES - 0.36, up: 5.2, wide: 2.3, life: 1.5, falls: 1.05, blown: 0.35, trail: 0.05, dots: 6, much: 0.14, large: 1.1 });
    const last = feet.right < feet.left ? -1 : 1, at = who.at.point(...bones.at(last < 0 ? 'toes.R' : 'toes.L'));
    weather.burst(side, { at: [at[0], WATER, at[2]], age: Math.min(feet.right, feet.left), up: 1.7, wide: 1.2, life: 0.7, falls: 1, blown: 0.2, trail: 0.03, dots: 3, much: 0.02, large: 0.95 });
    shake(take.camera, 0.006 * Math.exp(-(((bus - him) / 5) ** 2)), time);
    return { who, bones, feet };
  },
};
