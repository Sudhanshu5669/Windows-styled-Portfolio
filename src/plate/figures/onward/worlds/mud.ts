import type { Vec3 } from '../../../stipple';
import { bonesOf, BESIDE, set, shake, stand, type Steps, type World } from '../cast';
import steps from '../steps/mud.json';
import { walk } from '../walk';
import { weather } from '../weather';

const bones = bonesOf('mud', 'mud.walker');

/** When shells come down, where, how large they are, and how bright. The first one is so close that he ducks. */
const SHELLS: readonly (readonly [at: number, place: Vec3, size: number])[] = [[1.5, [-17, 0, -16], 1.5], [3.3, [-6.7, 0, -3.4], 1], [5.8, [24, 0, -13.5], 1.3], [7.4, [22.5, 0, -15], 1.5]];

/** The light of a shell: it's there at once, and gone soon. */
const flare = (t: number) => (t < 0 ? 0 : Math.min(1, t * 25) * Math.exp(-t * 4.5));

/** No man's land, a hundred years ago. One of them is still going. */
export const mud: World = {
  steps: steps as Steps,
  collar: [0.055, 0.06, 0.02],
  wind: { fast: 7, wild: 0.45, hangs: 0.42, short: 1 },
  keys: [
    { t: 0, ...BESIDE },
    { t: 2.9, eye: [4.1, 0.78, 3.7], target: [0.35, 1.18, 0], lens: 5.2 },
    { t: 6.1, eye: [-2.3, 0.62, 5.6], target: [1.5, 1.42, 0], lens: 5.2 },
  ],
  show({ take, t, time, x, y, way, side }) {
    let light = 0, near = 0;
    take.lamp = [-0.35, 0.48, 0.8];
    take.behind = [0.58, 0.52, -0.62];
    Object.assign(take.air, { from: 12, to: 130, thick: 0.72 });
    Object.assign(take.exposure, { white: 1.5, black: 1 });

    for (const [at, place, size] of SHELLS) {
      const age = t - at, bright = flare(age);
      light += bright / (size * 1.2);
      if (size === 1) near = bright;
      weather.burst(side, { at: place, age, up: 12 * size, wide: 4 * size, life: 2.4 * size, falls: 0.9, blown: 0.3, trail: 0.05, dots: 5, much: 0.12, large: 1.15, accent: 0.6 * Math.exp(-3 * age) });
      // Smoke is left when the earth has come down again.
      weather.burst(side, { at: [place[0], place[1] + 0.3, place[2]], age, up: 4.5 * size, wide: 1.9 * size, life: 3.6, falls: -0.06, blown: 0.14, trail: 0.001, dots: 1, much: 0.1, large: 1.2, accent: 0.35 * Math.exp(-2.5 * age) });
    }
    // Smoke stands above what is left of a village, and the clouds hang low.
    const sky = [take.add('mud.smoke'), take.add('storm.lid')];
    sky[1].at.move(40 - t * 2, 6, 60).turn(1, 0.3);
    for (const thing of sky) Object.assign(thing, { front: 0.75 + 0.9 * light, behind: 0.6 + 1.4 * light, outline: 0.4, largest: 1.7, finer: 4 });
    // The parachute flare sinks, and swings to and fro.
    const shine = take.add('mud.flare'), swing = 0.16 * Math.sin(time * 1.3);
    shine.at.move(3.4 - t * 0.32, 5.3 - t * 0.13, -13).turn(2, swing).scale(1.5);
    Object.assign(shine, { front: 1.6, behind: 1.4, finer: 4, largest: 1.5, pale: 0.5 });
    set(take, 'mud.ruin mud.trees', { front: 0.9 + 0.5 * light, behind: 0.9 + 1.2 * light, bright: 2, pale: 0.45, largest: 1.5 });
    set(take, 'mud.ground mud.tank mud.wire', { front: 0.7 + 0.6 * light, behind: 0.85 + 1.1 * light, bright: 3.1, pale: 0.25 });
    const grave = take.add('mud.grave');
    grave.at.move(3.05, 0, -1.75).turn(1, 0.4);
    Object.assign(grave, { front: 1.1, behind: 1.2, finer: 4 });

    const who = stand(take.add('mud.walker'), x, y);
    // He knows that sound. By the time it's here, he is already smaller.
    const ducks = Math.max(0, Math.min(1, (t - 2.9) * 5)) * Math.min(1, Math.exp((3.75 - t) * 2.2)), feet = walk(bones, { ...way, lean: 0.2 * ducks }, time);
    bones.turn('neck', 0.12 * ducks).turn('arm.R', 0.02 * Math.sin(time * 2.1)).turn('head', 0, 0.16 * Math.sin(time * 0.7) * (1 - ducks));
    who.pose = bones.done();
    // There is so much around him that on white paper he has to be a lot darker than that.
    Object.assign(who, { front: 1.15 + 0.15 * light, behind: 1.5 + 0.9 * light, bright: 0.15 });
    shake(take.camera, 0.055 * near, time);

    weather.flurry(side, { way: [-3.4, -8.5, 0.4], trail: 0.045, dots: 20, much: 0.42, large: 0.9 });
    return { who, bones, feet };
  },
};
