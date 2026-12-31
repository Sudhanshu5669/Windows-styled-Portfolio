import { mix } from '../../../maths';
import { bonesOf, BESIDE, set, stand, type Steps, type World } from '../cast';
import steps from '../steps/storm.json';
import { lean, walk } from '../walk';
import { weather } from '../weather';

/** The way up begins here, and it's as steep as this. */
const FOOT = 0.6, STEEP = 0.24;

const bones = bonesOf('storm', 'storm.walker');

/** When lightning strikes, which of the bolts it is, how bright it gets, and where on the page that is, to the right of the middle. */
const STRIKES = [[0.95, 1, 0.8, 1.7], [2.7, 0, 1, -1.5], [4.3, 2, 0.75, 0.9], [5.6, 1, 0.9, 1.9], [7.1, 0, 0.8, -0.8]] as const;
/** How far away they are, just in front of the clouds, how large, and where they were sculpted. */
const FAR = 112, SIZE = 0.75, SCULPTED = [43, -77, 143], AWAY = -281;

/** How bright a stroke is after so many seconds. It goes out for a moment, and comes back once: more flickering than that could hurt somebody. */
const flicker = (t: number) => (t < 0 ? 0 : t < 0.07 ? 1 : t < 0.13 ? 0.3 : t < 0.22 ? 0.9 : 0.9 * Math.exp((0.22 - t) * 6));

/** How much light all of them give right now, on top of the usual. */
export const flash = (t: number) => STRIKES.reduce((sum, [at, , bright]) => sum + bright * flicker(t - at), 0);

/** A thunderstorm high up in the mountains. */
export const storm: World = {
  rise: x => STEEP * 0.5 * (x - FOOT + Math.hypot(x - FOOT, 0.25)),
  steps: steps as Steps,
  collar: [0.05, 0.05, 0.02],
  wind: { fast: 10, wild: 0.62, hangs: 0.12, short: 1 },
  keys: [
    { t: 0, ...BESIDE },
    { t: 2.7, eye: [3.5, 0.62, 4.5], target: [0.25, 1.12, 0], lens: 5.2 },
    { t: 5.9, eye: [-2.6, 1.5, 5.5], target: [1.0, 1.2, 0], lens: 5.2 },
  ],
  show({ take, m, t, time, x, y, way, side }) {
    const light = flash(t), { camera } = take;
    take.lamp = [-0.35, 0.48, 0.8];
    take.behind = [0.58, 0.52, -0.62];
    Object.assign(take.air, { from: 14, to: 210, thick: 0.62 });
    Object.assign(take.exposure, { white: 1.45, black: 0.95 });

    const far = [take.add('storm.clouds'), take.add('storm.lid')];
    far[0].at.move(-t * 1.2, 0, 0);
    far[1].at.move(-t * 2.4, 0, 0);
    for (const thing of far) Object.assign(thing, { front: 0.65 + 1.6 * light, behind: 0.5 + 2.6 * light, bright: 1.4, pale: 0.6 * Math.min(1, light), outline: 0.4, largest: 1.7, finer: 4 });
    for (const [at, which, bright, where] of STRIKES) {
      const there = flicker(t - at) * bright;
      if (there < 0.05) continue;
      const bolt = take.add(`storm.bolt${which}`);
      // It strikes where we can see it, wherever the camera is looking. On a phone that's closer to him.
      const [right, , back] = camera.place(where * Math.min(1, m.half / 2.6), 0, FAR);
      bolt.at.move(right, 0, back).turn(1, Math.atan2(camera.look[2], camera.look[8])).scale(SIZE).move(-SCULPTED[which], 0, -AWAY);
      // On white paper, it's a stroke of ink.
      Object.assign(bolt, { baked: 0, front: 8, behind: 0, bright: 0, outline: 0, there: Math.min(1, 0.4 + there), hides: false, finer: 4, largest: 3.6 });
    }
    // There is mist in the abyss.
    const peaks = take.add('storm.peaks');
    peaks.at.move(0, -7, 0);
    Object.assign(peaks, { front: 0.58 + 0.75 * light, behind: 0.5 + 1.8 * light, bright: 2.5, pale: 0.6 * Math.min(1, light), largest: 1.5, finer: 4, fade: [0, 0.055, 0, 0.75] });
    set(take, 'storm.ground storm.tree', { front: 0.75 + 0.55 * light, behind: 0.8 + 1.2 * light, bright: 1.9 });
    const flags = take.add('storm.flags');
    Object.assign(flags, { wind: 0.12, front: 1 + 0.2 * light, behind: 0.9 + 0.9 * light, finer: 2 });

    const who = stand(take.add('storm.walker'), x, y), feet = walk(bones, way, time);
    lean(bones, way, { ahead: 0.34, aside: 0.33, hand: [-0.05, -0.36, 0.42] });
    // He keeps the rain out of his eyes, and when it flashes, he ducks a little.
    const duck = Math.min(1, light);
    bones.turn('arm.L', -0.06 * Math.sin(time * 2.3) - 0.1 * duck, 0.05 * Math.sin(time * 1.9)).turn('forearm.L', -0.05 * Math.sin(time * 2.9 + 1) - 0.08 * duck);
    who.pose = bones.done();
    Object.assign(who, { front: 1.15 + 0.1 * light, behind: 1.5 + 0.8 * light });

    // Heavy rain, and in front of it all, the drops that come in one gust after the other.
    const gust = mix(0.5, 1, 0.5 + 0.5 * Math.sin(time * 1.1));
    weather.flurry(side, { way: [-5.2, -9, 0.5], trail: 0.05, dots: 24, much: 0.55, large: 0.95 });
    weather.flurry(side, { way: [-8, -6.5, 0.8], trail: 0.035, dots: 15, much: 0.3 * gust, large: 0.95, stray: 0.04 });
    return { who, bones, feet };
  },
};
