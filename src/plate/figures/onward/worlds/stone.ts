import { turn } from '../../../film/bones';
import { during, ease } from '../../../film/space';
import { mix, unit } from '../../../maths';
import { bonesOf, BESIDE, set, stand, type Steps, type World } from '../cast';
import steps from '../steps/stone.json';
import { CYCLE, walk } from '../walk';
import { weather } from '../weather';

const bones = bonesOf('stone', 'stone.walker');

/** How steep the mountain is, how large the boulder is, and where its middle is, from the ground below him. */
const STEEP = 0.34, R = 0.92, AHEAD = 1.73, UP = 1.56;
/** His hands push it: how far they are from its middle, to both sides and in all, how far below that they were sculpted, and how far they go along with it, up and down, in radians. */
const ASIDE = 0.235, REACH = 0.985, SCULPTED = -0.276, MIDDLE = -0.15, ALONG = 0.34;
/** They hold on for this part of a double step. Then they go back for the next push. */
const HOLDS = 0.62;
/** When he hands over to the next one, in seconds. */
const ENDS = 4 * CYCLE;
/** The sun is right behind the boulder when we look at it from the side. */
const SUN = unit([0.180, 0.118, -1]);

/** One has to imagine Sisyphus happy. */
export const stone: World = {
  rise: x => STEEP * x,
  steps: steps as Steps,
  collar: [0.055, 0.055, 0.02],
  wind: { fast: 4, wild: 0.45, hangs: -0.1, short: 0.9 },
  keys: [
    { t: 0, ...BESIDE },
    { t: 2.9, eye: [2.5, 0.9, 4.7], target: [0.72, 1.36, 0], lens: 5.0 },
    { t: 6.2, eye: [-0.2, 0.62, 9.4], target: [0.75, 1.8, 0], lens: 5.0 },
  ],
  show({ take, t, time, x, y, way, side }) {
    take.lamp = unit([0.55, 0.42, 0.55]);
    take.behind = unit([-0.4, 0.5, -0.72]);
    Object.assign(take.air, { from: 12, to: 240, thick: 0.72 });
    Object.assign(take.exposure, { white: 1.2, black: 1 });

    Object.assign(take.add('stone.far'), { front: 0.9, behind: 0.9, largest: 1.6, finer: 4, fade: [0, 0.05, 0, 0.5] });
    set(take, 'stone.ground stone.temple stone.trees', { front: 0.72, behind: 0.9, bright: 1.8, wind: 0.03 });

    // It goes a little faster with every push, and never stops, because then it would roll all the way down again.
    const push = 4 * Math.PI * way.steps, more = 0.014 * Math.sin(push - 0.8), boulder = take.add('stone.boulder');
    boulder.at.move(x + AHEAD + more, y + UP + more * STEEP, 0).turn(2, (-(x + more) * Math.hypot(1, STEEP)) / R);
    Object.assign(boulder, { baked: 0, front: 1.05, behind: 1.5, largest: 1.4, finer: 3, gap: 2 });

    // He comes in like everybody else, and then he puts all of his weight into it.
    const pushes = ease(during(t, 0, 1.1)) * (1 - ease(during(t, ENDS - 1.1, ENDS))), who = stand(take.add('stone.walker'), x, y), feet = walk(bones, { ...way, lean: 0.07 + pushes * (0.2 + 0.05 * Math.sin(push - 0.8)) }, time * 0.6);
    for (const [s, which, shift] of [['R', -1, 0.05], ['L', 1, 0.55]] as const) {
      const count = way.steps + shift, q = count - Math.floor(count), back = ease(during(q, HOLDS, 1)), at = MIDDLE + (q < HOLDS ? mix(-ALONG, ALONG, q / HOLDS) : mix(ALONG, -ALONG, back));
      const far = REACH + 0.09 * Math.sin(Math.PI * back), flat = Math.sqrt(far * far - ASIDE * ASIDE);
      bones.reach(`arm.${s}`, `forearm.${s}`, `hand.${s}`, [which * ASIDE, UP + flat * Math.sin(at), AHEAD + more - flat * Math.cos(at)], [which * 0.8, -0.6, -0.1]);
      bones.hold(`hand.${s}`, turn(at - SCULPTED - 0.25 * Math.sin(Math.PI * back)));
    }
    who.pose = bones.done();
    Object.assign(who, { pale: 0.45, wind: 0.1 });

    // The sun has just come up. By the evening he will be on his way down.
    weather.sun(side, { way: SUN, r: 0.158 * take.camera.lens, glow: 1.5, much: 0.085, large: 1.1, accent: 0.93 });
    // Small stones roll away below it, and there is dust where it has been.
    const under: readonly [number, number, number] = [x + AHEAD + 0.28, y + UP - R * 0.94, 0.05];
    weather.burst(side, { at: under, age: true, up: 0.8, wide: 1, life: 1, falls: 1, blown: 0.12, trail: 0.02, dots: 2, much: 0.004, large: 1 });
    for (const [age, which] of [[feet.right, -1], [feet.left, 1]] as const) {
      const at = who.at.point(...bones.at(which < 0 ? 'toes.R' : 'toes.L'));
      weather.burst(side, { at: [at[0], at[1] - 0.01, at[2]], age, up: 0.5, wide: 0.6, life: 1.1, falls: 0.25, blown: 0.1, trail: 0.001, dots: 1, much: 0.004, large: 0.9 });
    }
    return { who, bones, feet };
  },
};
