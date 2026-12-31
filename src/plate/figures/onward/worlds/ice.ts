import { ease, during } from '../../../film/space';
import { mix, unit } from '../../../maths';
import type { Vec3 } from '../../../stipple';
import { bonesOf, BESIDE, set, stand, type Steps, type World } from '../cast';
import steps from '../steps/ice.json';
import { walk } from '../walk';
import { weather } from '../weather';

const bones = bonesOf('ice', 'ice.walker');

/** How far behind him the sledge is, from its middle, and where its rope is tied to it. */
const BEHIND = 3.95, RING: Vec3 = [1.75, 0.32, 0];

/** A blizzard at the end of the world. His ship will never leave it, but he will. */
export const ice: World = {
  steps: steps as Steps,
  sole: 0.004,
  collar: [0.07, 0.07, 0.03],
  wind: { fast: 12, wild: 0.55, hangs: 0.02, short: 1.15 },
  keys: [
    { t: 0, ...BESIDE },
    { t: 2.7, eye: [3.3, 0.85, 4.4], target: [-0.7, 0.98, 0], lens: 5.2 },
    { t: 6.0, eye: [-4.4, 1.75, 5.2], target: [0.7, 1.35, -1.4], lens: 5.2 },
  ],
  show({ take, t, time, x, y, way, side }) {
    // The storm tears open for a moment, and there she is.
    const clear = ease(during(t, 3.2, 5)) * (1 - ease(during(t, 7.3, 8.6)));
    take.lamp = [-0.35, 0.48, 0.8];
    take.behind = [0.58, 0.52, -0.62];
    Object.assign(take.air, { from: 7, to: mix(38, 200, clear), thick: mix(0.96, 0.75, clear) });
    Object.assign(take.exposure, { white: 1.15, black: 0.95 });

    set(take, 'ice.bergs', { front: 0.9, behind: 1, bright: 1.15, largest: 1.6 });
    const ship = take.add('ice.ship');
    ship.at.move(34.7, -0.75, -17.4).turn(1, -0.6).scale(0.5);
    Object.assign(ship, { front: 2.1, behind: 2, bright: 0.33, largest: 1.6, finer: 4, outline: 1.2 });
    set(take, 'ice.ground ice.far', { front: 0.95, behind: 1, bright: 1.1, outline: 0.15 });
    const flag = take.add('ice.flag');
    flag.at.move(4.6, 0, -2.4);
    Object.assign(flag, { wind: 0.12, front: 1.05, behind: 1.2, finer: 3 });

    const who = stand(take.add('ice.walker'), x, y), feet = walk(bones, { ...way, lean: 0.1 + 0.04 * Math.sin(way.steps * 4 * Math.PI) }, time);
    who.pose = bones.done();

    // The sledge comes along in small jerks, one with each of his steps, and the rope between them is always tight.
    const at = x - BEHIND + 0.035 * Math.sin(way.steps * 4 * Math.PI - 0.9), rocks = 0.012 * Math.sin(at * 7) + 0.008 * Math.sin(at * 17);
    const sledge = take.add('ice.sledge');
    sledge.at.move(at, 0.015 + 0.5 * Math.abs(rocks), 0).turn(2, rocks).turn(0, 0.01 * Math.sin(at * 11));
    Object.assign(sledge, { front: 1.1, behind: 1.4, finer: 2, largest: 1.3, gap: 1 });
    const from = who.at.point(...bones.at('knot')), to = sledge.at.point(...RING), way_ = unit([to[0] - from[0], to[1] - from[1], to[2] - from[2]]), across = unit([way_[1], -way_[0], 0]);
    const rope = take.add('ice.rope');
    rope.at.move(...from).face(way_, across, [way_[1] * across[2] - way_[2] * across[1], way_[2] * across[0] - way_[0] * across[2], way_[0] * across[1] - way_[1] * across[0]]).scale(Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / 2);
    Object.assign(rope, { front: 1.1, behind: 1.2, finer: 3, gap: 1, hides: false });

    const gust = 0.5 + 0.5 * Math.sin(time * 0.9);
    weather.flurry(side, { way: [-11, -1.3, 0.6], trail: 0.03, dots: 4, much: mix(0.36 + 0.1 * gust, 0.06, clear), large: 0.95, stray: 0.07, gusts: 0.8 });
    weather.flurry(side, { way: [-6.5, -2.2, 0.5], much: mix(0.13, 0.05, clear), large: 1.5, stray: 0.16, gusts: 0.3 });
    // Snow is blown along the ground like smoke.
    weather.flurry(side, { way: [-8.5, 0, 0.4], trail: 0.04, dots: 5, much: 0.27, large: 0.9, stray: 0.09, gusts: 0.8, box: [16, 0.42, 13], bed: 0.01 });
    return { who, bones, feet };
  },
};
