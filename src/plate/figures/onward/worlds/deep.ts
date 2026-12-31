import { during, ease } from '../../../film/space';
import { SPOT, type Flock } from '../../../film/reel';
import { mix, unit } from '../../../maths';
import { seeded, type Vec3 } from '../../../stipple';
import { bonesOf, BESIDE, set, stand, type Stage, type Steps, type World } from '../cast';
import steps from '../steps/deep.json';
import { walk } from '../walk';
import { weather } from '../weather';

const bones = bonesOf('deep', 'deep.walker'), spine = bonesOf('deep', 'deep.whale');

/** Seconds from one breath to the next. */
const BREATH = 2.9;

/** A school of small fish. They come the other way, and part where he is. */
const MANY = 230, OWN = 5, rand = seeded(12), own = Float32Array.from({ length: MANY * OWN }, rand);
const school = { many: MANY, rows: new Float32Array(MANY * SPOT), at: [0, 0, 0], size: 14, largest: 1.6, moving: true } satisfies Flock;

function swim({ take, t, time }: Stage, him: Vec3): void {
  const { rows } = school, middle: Vec3 = [mix(9.5, -8, during(t, 0.2, 7.6)), 1.75 + 0.2 * Math.sin(time * 0.6), -0.9];
  school.at = [middle[0] - 7, middle[1] - 7, middle[2] - 7];
  /** Where one of them is, a moment earlier or later. */
  const place = (i: number, ahead: number): Vec3 => {
    const [a, b, c, d, e] = own.subarray(i * OWN, i * OWN + OWN), clock = time + ahead, turning = a * 2 * Math.PI + clock * mix(0.5, 0.9, d), wide = Math.sqrt(b);
    const p: Vec3 = [middle[0] - ahead * 2.3 + 3.1 * (c * 2 - 1) + 0.5 * Math.sin(clock * 1.3 + e * 9), middle[1] + 0.85 * wide * Math.sin(turning) + 0.12 * Math.sin(clock * 2.1 + c * 20), middle[2] + 1.5 * wide * Math.cos(turning)];
    // Nobody wants to touch him.
    const [x, y, z] = [p[0] - him[0], (p[1] - him[1]) * 0.75, p[2] - him[2]], far = Math.hypot(x, y, z) + 1e-3, away = Math.max(0, 1.35 - far) * 0.9;
    return [p[0] + (x / far) * away * 0.4, Math.max(0.2, p[1] + (y / far) * away), p[2] + (z / far) * away];
  };
  for (let i = 0; i < MANY; i++) {
    const at = place(i, 0), next = place(i, 0.06), to = i * SPOT, [x, y, z] = unit([next[0] - at[0], next[1] - at[1], next[2] - at[2]]);
    // Its nose was sculpted towards +x. It beats its tail, so it turns a little from side to side.
    const yaw = Math.atan2(-z, x) + 0.28 * Math.sin(time * mix(13, 19, own[i * OWN + 3]) + i), pitch = Math.asin(Math.max(-1, Math.min(1, y)));
    const [sy, cy, sp, cp] = [Math.sin(yaw / 2), Math.cos(yaw / 2), Math.sin(pitch / 2), Math.cos(pitch / 2)];
    rows.set([...at, mix(0.75, 1.35, own[i * OWN + 4]), sy * sp, sy * cp, cy * sp, cy * cp, 1, 1, 1, 0], to);
  }
  const fish = take.add('deep.fish');
  fish.flock = school;
  Object.assign(fish, { baked: 0, front: 1.25, behind: 1.3, largest: 1.2, outline: 1 });
}

/** The bottom of the sea. It's quiet down there, but every step is as heavy as anywhere else. */
export const deep: World = {
  steps: steps as Steps,
  sole: 0.033,
  collar: [0.1, 0.095, 0.02],
  wind: { fast: 2.4, wild: 0.42, hangs: -0.12, short: 0.85 },
  keys: [
    { t: 0, ...BESIDE },
    { t: 3.1, eye: [3.5, 0.8, 5.0], target: [-0.5, 1.75, -1.2], lens: 4.6 },
    { t: 6.1, eye: [-3.9, 1.35, 5.4], target: [1.1, 1.75, -1.6], lens: 4.8 },
  ],
  show(stage) {
    const { take, t, time, x, y, way, side } = stage;
    take.lamp = [-0.3, 0.86, 0.42];
    take.behind = [0.5, 0.62, -0.6];
    // Water swallows whatever is far away.
    Object.assign(take.air, { from: 5, to: 34, thick: 0.93 });
    Object.assign(take.exposure, { white: 1.2, black: 1.02 });

    // The whale comes from behind him, glides over him, and is gone before he can look up. While it's above him, it's dark.
    const swims = -12.5 + 3.1 * t, beat = time * 1.05, above = Math.exp(-(((swims - x) / 3.6) ** 2)), leaves = ease(during(t, 2.6, 5.4));
    const whale = take.add('deep.whale');
    whale.at.move(swims, 3.35 + 1.3 * leaves + 0.12 * Math.sin(beat), -4.4 - 8 * leaves).turn(1, Math.PI + 0.1 + 0.5 * Math.sin(Math.PI * leaves)).turn(0, 0.10 * Math.sin(time * 0.5) - 0.16 * Math.sin(Math.PI * leaves)).turn(2, -0.08 * Math.sin(Math.PI * leaves)).scale(0.86);
    spine.rest().turn('chest', 0, 0, 0.035 * Math.sin(beat));
    (['waist', 'hips', 'tail', 'fluke'] as const).forEach((name, i) => spine.turn(name, 0, 0, [0.05, 0.09, 0.13, 0.24][i] * Math.sin(beat - 0.55 * (i + 1))));
    for (const [name, which] of [['fin.R', 1], ['fin.L', -1]] as const) spine.turn(name, which * (0.16 * Math.sin(beat * 0.6 + 0.5) - 0.08), 0, 0.08 * Math.sin(beat * 0.6));
    whale.pose = spine.done();
    Object.assign(whale, { front: 1.3, behind: 2.1, largest: 1.6, finer: 4, haze: 0.5, outline: 1.3 });

    const dim = 1 - 0.22 * above;
    set(take, 'deep.wreck', { front: 1.05 * dim, behind: 1.2, largest: 1.6 });
    set(take, 'deep.ground', { front: 0.85 * dim, behind: 0.9, bright: 1.5 });
    set(take, 'deep.anchor', { front: 1.1 * dim, behind: 1.2, bright: 1 });
    set(take, 'deep.fans', { front: 1.15, behind: 1.2, wind: 0.015 });
    // The current moves the kelp, slowly, all of it at once.
    const kelp = take.add('deep.kelp');
    kelp.at.move(0.10 * Math.sin(time * 0.55), 0, 0);
    Object.assign(kelp, { front: 1.05, behind: 1.25, bright: 1.35, inside: 0.8, largest: 1.4, finer: 3, wind: 0.17 });

    const who = stand(take.add('deep.walker'), x, y), feet = walk(bones, { ...way, lean: 0.05 + 0.02 * Math.sin(time * 0.8) }, time * 0.6);
    // One hand parts the water, and the lamp swings a little.
    const stroke = 2 * Math.PI * way.steps, pulls = Math.sin(stroke);
    bones.turn('arm.L', 0.16 * pulls, 0.22 * Math.cos(stroke), 0.1 * pulls).turn('forearm.L', -0.12 * pulls, 0.1 * pulls).turn('hand.L', 0.18 * Math.cos(stroke), 0.12 * pulls);
    bones.turn('arm.R', 0.08 * Math.sin(stroke + 0.9)).turn('hand.R', 0.06 * Math.sin(stroke + 1.6), 0.08 * Math.sin(time * 0.9));
    who.pose = bones.done();
    Object.assign(who, { front: 1.15 * (1 - 0.12 * above), wind: 0.06 });
    swim(stage, [x + 0.1, 1.15, 0]);

    // What he breathes out goes up in clouds, and the light comes down in beams.
    const since = ((time % BREATH) + BREATH) % BREATH, valve = who.at.point(...bones.at('valve'));
    weather.beams(side, { x: 0.35 + 0.25 * Math.sin(time * 0.1), y: 1.45, reach: 3.2, much: 0.34, large: 1.15 });
    weather.burst(side, { at: valve, age: since, up: 1.05, wide: 0.36, life: 2.8, falls: -0.12, blown: 0.09, trail: 0, dots: 24, much: 0.011, large: 0.85 });
    for (const [age, which] of [[feet.right, -1], [feet.left, 1]] as const) weather.burst(side, { at: [who.at.point(...bones.at(which < 0 ? 'foot.R' : 'foot.L'))[0] + 0.05, 0.03, -which * 0.1], age, up: 0.42, wide: 0.5, life: 1.7, falls: 0.03, blown: 0.05, trail: 0.001, dots: 1, much: 0.005, large: 0.85 });
    weather.flurry(side, { way: [-0.42, -0.07, 0.05], much: 0.24, large: 0.95, stray: 0.16, box: [14, 7, 13] });
    return { who, bones, feet };
  },
};
