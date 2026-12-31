import { turn } from '../../../film/bones';
import { during, ease } from '../../../film/space';
import { mix } from '../../../maths';
import { add3, bonesOf, BESIDE, set, stand, type Steps, type World } from '../cast';
import steps from '../steps/sand.json';
import { lean, walk } from '../walk';
import { weather } from '../weather';

const bones = bonesOf('sand', 'sand.walker');

/** Where the flame of his lantern is in the sculpture. */
const LIGHT = [0.172, 1.272, 0.636] as const;

/** A storm in the desert. Somebody has been here before. */
export const sand: World = {
  steps: steps as Steps,
  collar: [0.115, 0.11, 0.05],
  wind: { fast: 12.4, wild: 0.6, hangs: 0.08, short: 1.1 },
  keys: [
    { t: 0, ...BESIDE },
    { t: 2.6, eye: [3.0, 0.95, 4.2], target: [0.05, 1.22, 0], lens: 5.1 },
    { t: 5.9, eye: [1.3, 0.62, 7.6], target: [1.05, 1.72, 0], lens: 5.1 },
  ],
  show({ take, t, time, x, y, way, side }) {
    // For a moment the storm holds its breath. Whoever is out there takes the same step as he does, and has done so for longer.
    const clear = ease(during(t, 2.8, 4.4)) * (1 - ease(during(t, 7.2, 8.6)));
    take.lamp = [-0.35, 0.48, 0.8];
    take.behind = [0.58, 0.52, -0.62];
    Object.assign(take.air, { from: mix(5, 14, clear), to: mix(44, 420, clear), thick: mix(0.96, 0.74, clear) });
    Object.assign(take.exposure, { white: 1.2, black: 1 });

    const wall = take.add('sand.wall');
    wall.at.move(-t * 1.6, 0, 0);
    Object.assign(wall, { front: 0.95, behind: 1, largest: 1.7, finer: 4, outline: 0.5 });
    // On white paper it has to be darker than the sky.
    const statue = take.add('sand.colossus');
    statue.at.move(-6.5, 0, 0);
    Object.assign(statue, { front: 1.5, behind: 1.3, bright: 0.26, largest: 1.5, finer: 4, outline: 1.3 });
    set(take, 'sand.ground sand.ruins sand.far', { front: 0.7, behind: 0.85, bright: 1.9 });

    const who = stand(take.add('sand.walker'), x, y), feet = walk(bones, { ...way, lean: 0.05 + 0.03 * Math.sin(time * 1.3) }, time);
    lean(bones, way, { ahead: 0.40, aside: 0.32, lift: 0.07, hand: [-0.09, -0.3, 0.38] });
    // He holds the light up against the storm. The wind would like to have it.
    bones.turn('arm.L', -0.05 * Math.sin(time * 1.7), 0.04 * Math.sin(time * 1.1));
    bones.hold('lantern', turn(0.42 + 0.16 * Math.sin(time * 5.1) + 0.07 * Math.sin(time * 8.3 + 1), 0.3 * Math.sin(time * 1.3), 0.14 * Math.sin(time * 4.3 + 2)));
    who.pose = bones.done();
    Object.assign(who, { pale: 0.45, wind: 0.12, glow: 0.9 + 0.3 * Math.sin(time * 9) * Math.sin(time * 6.1) });

    const gust = 0.5 + 0.5 * Math.sin(time * 0.8);
    weather.flurry(side, { way: [-10, -0.5, 0.7], trail: 0.035, dots: 5, much: mix(0.34, 0.03, clear) + mix(0.06, 0.02, clear) * gust, large: 0.85, stray: 0.1, gusts: 0.8 });
    // Most of it is blown along the ground.
    weather.flurry(side, { way: [-8, 0, 0.5], trail: 0.045, dots: 6, much: 0.34, large: 0.85, stray: 0.07, gusts: 0.8, box: [16, 0.55, 14], bed: 0.02 });
    weather.flurry(side, { way: [-12.5, 0.3, 0.4], trail: 0.05, dots: 8, much: mix(0.16, 0.05, clear), large: 0.95, stray: 0.16, gusts: 1, box: [17, 2.4, 16], bed: 0.1 });
    for (const [age, which] of [[feet.right, -1], [feet.left, 1]] as const) {
      const at = who.at.point(...bones.at(which < 0 ? 'toes.R' : 'toes.L'));
      weather.burst(side, { at: [at[0], at[1] - 0.02, at[2]], age, up: 0.8, wide: 0.7, life: 1, falls: 0.3, blown: 0.9, trail: 0.02, dots: 2, much: 0.012, large: 0.85 });
    }
    // The light of his lantern gets as far as it can.
    const { eye, lens } = take.camera, light = who.at.point(...bones.at('lantern', LIGHT)), way_ = add3(light, eye, -1), away = Math.hypot(...way_);
    weather.sun(side, { way: way_, away: away - 0.1, r: (0.02 * lens) / away, glow: 13 + 2 * Math.sin(time * 9.7) * Math.sin(time * 6.1), much: 0.007, large: 0.85, accent: 0.95 });
    return { who, bones, feet };
  },
};
