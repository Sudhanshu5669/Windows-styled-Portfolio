import { bonesOf, BESIDE, set, stand, type Steps, type World } from '../cast';
import steps from '../steps/space.json';
import { walk } from '../walk';
import { weather } from '../weather';

const bones = bonesOf('space', 'space.walker');

/** Where the planet comes up. */
const PLANET = [58, 38, -262] as const;

/** A moon that nobody has a name for, a long way from the ship. The rover has lost a wheel, and nobody gets left behind. */
export const space: World = {
  steps: steps as Steps,
  sole: 0.014,
  collar: [0.155, 0.15, 0.0],
  wind: { fast: 1.6, wild: 0.3, hangs: -0.05, short: 0.9 },
  keys: [
    { t: 0, ...BESIDE },
    { t: 3.0, eye: [3.3, 0.7, 4.7], target: [-0.5, 1.3, -0.6], lens: 4.8 },
    { t: 6.1, eye: [-2.7, 0.55, 5.6], target: [1.3, 1.95, -1.2], lens: 4.8 },
  ],
  show({ take, t, time, x, y, way, side }) {
    take.lamp = [-0.35, 0.48, 0.8];
    take.behind = [0.58, 0.52, -0.62];
    // There is no air, so the mountains at the horizon are as clear as his boots.
    Object.assign(take.air, { from: 60, to: 900, thick: 0.35 });
    Object.assign(take.exposure, { white: 1.2, black: 1 });

    const planet = take.add('space.planet');
    planet.at.move(PLANET[0], PLANET[1] + 1.1 * t, PLANET[2]).turn(2, 0.004 * t).scale(1.3);
    Object.assign(planet, { front: 1.05, behind: 0.7, largest: 1.5, finer: 4, haze: 0 });
    // We look along the plain in front of the mountains, so it would be a solid bar if all of it were there.
    set(take, 'space.far', { front: 0.85, behind: 0.8, bright: 0.95, largest: 1.6, outline: 0.15, fade: [0, 0.11, 0, 0.4] });
    set(take, 'space.ground space.rover space.lander', { front: 0.72, behind: 0.8, bright: 1.4 });

    const heavy = 2 * Math.PI * way.steps, who = stand(take.add('space.walker'), x, y), feet = walk(bones, { ...way, lean: 0.1 + 0.03 * Math.sin(2 * heavy) }, time * 0.7);
    who.pose = bones.done();
    // A suit like that is white, even on white paper.
    Object.assign(who, { front: 0.9, behind: 1.3, bright: 1.23 });

    weather.stars(side, { turned: time * 0.004, much: 0.85, large: 1.05 });
    // What his boots throw up falls down again as if somebody had asked it to take its time.
    for (const [age, which] of [[feet.right, -1], [feet.left, 1]] as const) {
      weather.burst(side, { at: [who.at.point(...bones.at(which < 0 ? 'toes.R' : 'toes.L'))[0] - 0.02, y + 0.03, -which * 0.1], age, up: 0.62, wide: 0.72, life: 2, falls: 0.165, blown: 0, trail: 0.001, dots: 1, much: 0.007, large: 0.85 });
    }
    // Every now and then a stone gets here from a long way off, with nothing to slow it down.
    weather.flurry(side, { way: [-46, -17, 4], trail: 0.16, dots: 60, much: 0.0035, large: 1.1, box: [170, 90, 150] });
    return { who, bones, feet };
  },
};
