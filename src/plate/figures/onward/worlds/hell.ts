import { between } from '../../../film/bones';
import { during, ease } from '../../../film/space';
import { mix, unit } from '../../../maths';
import type { Vec3 } from '../../../stipple';
import { add3, bonesOf, BESIDE, mix3, set, shake, stand, type Steps, type World } from '../cast';
import steps from '../steps/hell.json';
import { swing, walk } from '../walk';
import { weather } from '../weather';

const bones = bonesOf('hell', 'hell.walker');

/** When the devil takes a breath, when the fire comes out of his mouth, and when he has none left. */
const INHALES = 2.0, FIRE = 3.3, OUT = 8.0;
/** The joint of his neck, and his mouth while he keeps still. */
const NECK: Vec3 = [10.47, 2.86, -14], MOUTH: Vec3 = [9.34, 2.83, -12.38];
/** The way the shield looked when it was sculpted. */
const FACING = unit([0.1, 0.34, 0.93]);
/** Where the lava boils over, how high, and when that is. */
const VENTS: readonly (readonly [Vec3, number])[] = [[[-2.4, 0.1, -3.4], 5.5], [[6.4, 0.1, -4.6], 6.5], [[3.1, 0, -8.5], 8]];

/** Hell, and he goes on. */
export const hell: World = {
  steps: steps as Steps,
  collar: [0.075, 0.06, 0.05],
  wind: { fast: 11, wild: 0.6, hangs: 0.05, short: 1.1 },
  keys: [
    { t: 0, ...BESIDE },
    { t: 3.4, eye: [-2.5, 1.35, 3.9], target: [1.55, 1.62, -1.2], lens: 5.2 },
    { t: 6.6, eye: [2.6, 0.85, 4.1], target: [0.5, 1.3, -0.1], lens: 5.2 },
    { t: 8.9, eye: [-1.2, 1.1, 6.4], target: [1.3, 1.45, -0.5], lens: 5.2 },
  ],
  show({ take, t, time, x, y, way, side }) {
    const inhales = ease(during(t, INHALES, INHALES + 0.95)) * (1 - ease(during(t, FIRE - 0.15, FIRE + 0.2))), breathes = Math.min(1, Math.max(0, (t - FIRE) * 6)) * (1 - during(t, OUT - 0.5, OUT + 0.2)), hot = breathes * (0.88 + 0.12 * Math.sin(time * 17));
    take.lamp = [-0.35, 0.48, 0.8];
    take.behind = [0.55, 0.3, -0.78];
    Object.assign(take.air, { from: 11, to: 95, thick: 0.66 });
    Object.assign(take.exposure, { white: 1.5, black: 1 });

    const sky = [take.add('storm.clouds'), take.add('storm.lid')];
    sky[0].at.move(-60, -20, 60).turn(1, -0.5);
    sky[1].at.move(-t * 2, 2, 0);
    for (const thing of sky) Object.assign(thing, { front: 0.45, behind: 1.3 + 0.3 * Math.sin(time * 1.1), glow: 0.9, outline: 0.4, largest: 1.7, finer: 4 });
    Object.assign(take.add('hell.spires'), { front: 0.7, behind: 1.3, glow: 0.35, largest: 1.6, finer: 4 });
    Object.assign(take.add('hell.devil'), { front: 1 + 0.3 * hot, behind: 1.1, bright: 1.25, glow: 0.3 + 0.4 * hot, largest: 1.5, finer: 4 });

    // He rears up, takes a deep breath, and then he comes down with all of it.
    const head = take.add('hell.head'), sways = 0.03 * Math.sin(time * 1.1), back = 0.24 * inhales - 0.10 * breathes + 0.02 * Math.sin(time * 19) * breathes;
    // His head turns around the axis from ear to ear.
    head.at.move(...NECK).move(0, 0.35 * inhales, -0.25 * inhales + 0.35 * breathes).turn(1, 0.025 * (2.5 - x) + sways - 0.61).turn(0, -back).turn(1, 0.61).move(-NECK[0], -NECK[1], -NECK[2]);
    Object.assign(head, { front: 1.05 + 0.2 * hot, behind: 1.2, glow: 0.3 + 0.6 * hot, largest: 1.4, finer: 4 });
    const mouth = head.at.point(...MOUTH);

    const fire = { front: 0.95, behind: 1.2 + 0.7 * hot, glow: 0.35 + 0.5 * hot };
    set(take, 'hell.bones', fire);
    set(take, 'hell.ground', { ...fire, bright: 2.4 });

    // Against the fire he leans even further forward, and holds the shield up to where it comes from.
    const up = ease(during(t, INHALES + 0.3, FIRE - 0.1)) * (1 - ease(during(t, OUT, OUT + 1.2))), pushed = Math.max(0, Math.min(1, (t - FIRE - 1) * 4)) * (1 - during(t, OUT, OUT + 0.8));
    const who = stand(take.add('hell.walker'), x, y), feet = walk(bones, { ...way, lean: 0.06 + 0.16 * pushed }, time);
    swing(bones, 'R', way.steps, 0.45);
    const shoulder = bones.at('arm.L'), low = add3(shoulder, [-0.05, -0.18, 0.44]), high = add3(shoulder, [0.06 + 0.015 * Math.sin(time * 27) * pushed, -0.10, 0.45 - 0.04 * pushed]), grip = mix3(low, high, up);
    // Its face goes from ahead of him to the devil. His own places have z where the page has x, and x where it has -z.
    const at: Vec3 = [x + grip[2], y + grip[1], -grip[0]], to = unit([mouth[0] - at[0], mouth[1] - at[1], mouth[2] - at[2]]), looks = unit(mix3(unit([0.15, 0.2, 1]), [-to[2], to[1] + 0.12, to[0]], 0.25 + 0.6 * up));
    const how = between(FACING, [0, 1, 0], looks, [0, 1, 0]), was = bones.was('shield'), joint = bones.was('hand.L'), [a, b, c] = [joint[0] - was[0], joint[1] - was[1], joint[2] - was[2]];
    bones.reach('arm.L', 'forearm.L', 'hand.L', [grip[0] + how[0] * a + how[1] * b + how[2] * c, grip[1] + how[3] * a + how[4] * b + how[5] * c, grip[2] + how[6] * a + how[7] * b + how[8] * c], [0.7, -0.7, 0.1]).hold('hand.L', how);
    who.pose = bones.done();
    Object.assign(who, { behind: 1.5 + 0.8 * hot, bright: 0.45, glow: 0.35 + 0.65 * hot });

    // The fire splits at his shield, and goes by on all sides.
    const shield: Vec3 = add3(at, to, 0.1);
    if (t > FIRE && t < OUT + 1.6) weather.stream(side, { from: add3(mouth, to, -0.3), to: shield, shield: 0.44, far: (t - FIRE) * 13, wide: 1.05, much: 0.5 * (1 - during(t, OUT - 0.2, OUT + 0.8)), large: 1.25, accent: 0.82 });
    VENTS.forEach(([place, high_], i) => weather.burst(side, { at: place, age: true, up: high_ * (0.75 + 0.25 * Math.sin(time * 0.9 + i * 2)), wide: 0.9, life: 1.7, falls: 1, blown: 0.25, trail: 0.06, dots: 4, much: 0.045, large: 1.1, accent: 0.9 }));
    // Embers are drawn towards him while he takes his breath, and fly from him after that.
    weather.flurry(side, { way: [mix(-2.6, 2.2, inhales) - 3 * breathes, 1.3, mix(0.3, -2, inhales)], trail: 0.05, dots: 4, much: 0.10, large: 1.05, stray: 0.16, accent: 0.92, box: [15, 7, 14] });
    shake(take.camera, 0.012 * breathes, time);
    return { who, bones, feet };
  },
};
