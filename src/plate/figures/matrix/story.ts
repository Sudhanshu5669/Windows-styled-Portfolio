import { mix, smooth } from '../../maths';
import { risen, rainAt, orbit, shot, when, RISE } from './camera';
import { DEEP, HIGH, HOME, HOUSES, LANE, leftOf, rightOf, topOf, WIDE } from './city';
import { isCats, prowl } from './cat';
import { blow, hang, show } from './coat';
import { AGAIN, bodyAt, COILS, DRY, ENDS, FLIES, groundAt, LANDS, STARTS, TALL, THUD, WAVE, WHOLE } from './course';
import { columnsFor } from './layout';
import { rig, take, type Hips } from './runner';

// Turns a moment of the story into numbers for the shader: where the camera is, where it rains, and where every joint of them is.

/** Four numbers for each of these: see `City` in shader.ts. After them come the joints, and then four for each house. */
export const NUMBERS = 12;

/** The top row in the picture when the camera is where it starts, and the highest roof. */
const TOP = -13, ROOFTOP = -3;
/** The cat walks this much closer to us than whoever runs there. */
const ASIDE = 0.24;
/** For something that never happens, or always has. */
const NEVER = 1e5;
/** Where they turn up again. */
const BACK = bodyAt(WHOLE).x;

export interface Now {
  /** Seconds of the story, all rounds of it. */
  time: number;
  /** How much somebody is holding on to it, from 0 to 1, and how far around they have turned it. */
  held: number;
  turned: number;
  /** What the pointer is at, and how much it counts. */
  pointer: { x: number; y: number };
  near: number;
  /** Half the width of the picture. */
  half: number;
  /** True when there's only this one picture. */
  still: boolean;
}

/** Moves the body. Says where it is, how high the ground is there, and what the coat has to know about it. */
function move(t: number): { x: number; y: number; ground: number; hips: Hips } {
  const { pose, x, y, facing, tipped } = bodyAt(t), up = y + risen(t);
  return { x, y: up, ground: groundAt(x, up) / TALL, hips: take(pose, { x: x / TALL, y: up / TALL, z: 0, facing, tipped }) };
}

/** Seconds from one step of the coat to the next. They are always at the same moments of the story, so that it does the same in every round and on every screen. */
const TICK = 1 / 120;
/** The last step it has taken, and where they were. */
let tick = NaN, was = { x: 0, y: 0 };
function wear(t: number, still: boolean): void {
  const next = Math.ceil(t / TICK);
  // Without motion there's only one picture. It should look as if somebody had stopped the film there, so the last few seconds have to go by first.
  if (!(next >= tick && next < tick + 1 / TICK)) turnUp(still ? next - 5 / TICK : next);
  while (tick < next) {
    const { x, y, ground, hips } = move(++tick * TICK);
    if (Math.hypot(x - was.x, y - was.y) > TALL) turnUp(tick);
    else blow(hips, tick * TICK, TICK, ground);
    was = { x, y };
  }
  show(1 - next + t / TICK);
}

/** They have only just turned up here. The coat has to look as if it had been there all the time, so it hangs there in the wind for a while. */
function turnUp(now: number): void {
  const STEPS = 60, time = now * TICK, { x, y, ground, hips } = move(time);
  hang(hips);
  for (let i = 1; i <= STEPS; i++) blow(hips, time - (STEPS - i) / 50, 1 / 50, ground);
  tick = now;
  was = { x, y };
}

/** How far away you can still see something. */
export const HAZE = 15;

/** From where to where you see the street, next to what the camera looks at, this far behind the front of the houses. */
function inSight([cy, sy, cp, sp]: number[], far: number, zoom: number, half: number, behind: number): [number, number] {
  // Down where the houses end you see the most of it, because the camera is above them.
  const z = -LANE - behind, down = far + 2 * sp;
  // Where the left and the right edge of the picture meet it. From the side, one of them may never get there.
  const edge = (side: number) => {
    const sharp = cy * far * zoom + side * half * cp * sy;
    return sharp > 0.01 ? (side * half * (down - cp * cy * z) + sy * z * far * zoom) / sharp : side * 99;
  };
  const from = edge(-1), to = edge(1);
  if (Math.abs(sy) < 0.01) return [from, to];
  const away = [HAZE, 0.5].map(much => ((down - much) / cp - cy * z) / sy).sort((a, b) => a - b);
  return [Math.max(from, away[0]), Math.min(to, away[1])];
}

/** What makes a ring of light run over everything, and how bright that is. */
const RINGS = [
  { at: THUD, x: 0.9, y: -2.2, bright: 1.1 },
  ...LANDS.flatMap((at, i) => (at ? [{ at, x: bodyAt(at).x, y: topOf(HOUSES[i]), bright: i === HOME + 1 ? 1 : 0.7 }] : [])),
  { at: FLIES, x: ENDS, y: bodyAt(FLIES).y, bright: 1.6 },
  { at: WAVE, x: ENDS, y: risen(WAVE) + 0.3, bright: 1.5 },
];

/** What the camera sees at a moment of the story, and which columns and houses that takes. */
export function sight(t: number, { held, turned, half }: Pick<Now, 'held' | 'turned' | 'half'>) {
  const view = shot(t), since = t - FLIES, raining = 1 - smooth(DRY, DRY + 2, t), circling = smooth(0.9, 2.3, since) * (1 - smooth(4.3, 5.7, since));
  const yaw = view.yaw + turned, pitch = view.pitch + 0.16 * held, far = mix(view.far, Math.min(view.far, 5.4), held), zoom = view.zoom * mix(1, view.far > 6 ? 1.2 : 1, held);
  const lens = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)], y = mix(view.y, Math.max(view.y, 0.4), held);
  /** How much it rains everywhere, and not only over the street. */
  const deep = Math.max(circling, held * raining);

  // The columns are where the street is, unless it rains everywhere.
  const reach = WIDE * columnsFor(half), [left, right] = inSight(lens, far, zoom, half, 0);
  // If that's too much of it, what is far away has to go.
  const between = right - left < 2 * reach ? (left + right) / 2 : lens[1] > 0 ? right - reach : left + reach;
  const middle = view.x + between * (1 - deep), column = Math.floor(middle / WIDE);
  // The houses begin with the first one in sight. That can be one of which you only see the back.
  const start = view.x + Math.min(left, inSight(lens, far, zoom, half, DEEP * WIDE)[0]) - 0.25, first = HOUSES.findIndex(house => rightOf(house) > start);
  return { lens, yaw, x: view.x, y, far, up: view.up, zoom, deep, middle, reach, column, first: first < 0 ? HOUSES.length : first };
}

/** Fills in the numbers for this moment. */
export function tell(out: Float32Array, { time, held, turned, pointer, near, half, still }: Now): void {
  const { round, t } = when(time), clock = rainAt(round, t), since = t - FLIES, up = Math.round(risen(t) / HIGH);
  const view = sight(t, { held, turned, half }), { yaw, far, zoom, deep } = view, [cy, sy, cp, sp] = view.lens;
  wear(t, still);
  const body = move(t);
  const pouring = t > THUD && t < WHOLE + 0.6, top = t < DRY + 4 || pouring || since > 0 ? TOP - up : ROOFTOP;

  out.set(view.lens, 0);
  out.set([view.x, view.y, LANE, far], 4);
  out.set([0, view.up, zoom, half], 8);
  // The rain goes on from round to round, so its columns and rows are counted from where it started.
  const across = Math.round((ENDS - STARTS) / WIDE) * round, down = -RISE * round;
  out.set([view.column, top, across, down], 12);
  // It has been raining for a while when the drawing comes on.
  out.set([clock, round ? -NEVER : -1.7, since > 0 ? NEVER : rainAt(round, DRY), TOP - up + down], 16);
  out.set([since > 0 ? 4 - 80 * smooth(0.2, 2, since) : -NEVER, t < DRY ? -NEVER : TOP + 9.5 * (t - DRY), deep, Math.max(since, -1)], 20);
  const pours = rainAt(round, AGAIN) - 0.35;
  out.set([Math.floor(BACK / WIDE) - 4, Math.floor(BACK / WIDE) + 4, pouring ? pours : NEVER, pours + 1.3], 24);
  // Whoever holds on to it wants to see it as it is.
  out.set([pointer.x, pointer.y, near * (1 - held), view.first], 28);

  // How much of them is there: at first from the head down, and the second time from the feet up.
  const from = t < DRY ? mix(1.25, -0.2, smooth(2.5, 3.6, t)) : -1, to = t > THUD ? mix(-0.2, 1.25, smooth(AGAIN + 0.35, WHOLE - 0.05, t)) : 9;
  // Where they are in the picture. The rig thinks that it's seen from straight ahead, so they are turned instead of the camera.
  const waist = 0.5 * TALL, put = (x: number, y: number, z: number) => {
    const near = sy * x + cy * z;
    return [cy * x - sy * z, cp * y - sp * near, sp * y + cp * near] as const;
  };
  const { joints } = rig;
  /**
   * Puts the joints of one of them into the picture, around a place that is this far along the street, this high up and this much closer to us
   * than the lane. Says how high up in the picture that is, and how far away from us.
   */
  const all = joints.length / 8, place = (cats: boolean, x: number, y: number, z: number) => {
    const [vx, vy, vz] = put(x - view.x, y - view.y, z), away = far - vz, size = (far * zoom) / away, up = vy + view.up / size, near = 4.2 - 4.2 / size;
    for (let joint = 0; joint < all; joint++) {
      if (isCats(joint) !== cats) continue;
      const j = joint * 4, at = NUMBERS * 4 + j, [a, b, c] = put(joints[j] * TALL - x, joints[j + 1] * TALL - y, joints[j + 2] * TALL - z);
      out[at] = vx + a;
      out[at + 1] = up + b;
      out[at + 2] = near + c;
      out[at + 3] = joints[j + 3] - yaw;
    }
    return { up, away };
  };
  const runner = place(false, body.x, body.y + waist, 0), cat = prowl(t, ASIDE / TALL), seen = cat && 1 - smooth(HAZE * 0.7, HAZE, place(true, cat.x, cat.y, ASIDE).away);
  out.set([runner.up - cp * waist, TALL, from, to], 32);
  out.set([smooth(DRY - 0.2, DRY + 1.2, t), Math.max(orbit(t), held), t, view.x + far * sy * cp], 36);
  // Before they take off, it runs towards them.
  const ring = RINGS.findLast(({ at }) => t >= (at === FLIES ? COILS : at)) ?? { at: -NEVER, x: 0, y: 0, bright: 0 };
  out.set([ring.x, ring.y, t - ring.at, ring.bright], 40);

  // The cat comes out of the rain together with its roof, and goes away with it in the haze.
  out.set([cat && seen ? seen * smooth(0, 5, (t < DRY ? -NEVER : TOP + 9.5 * (t - DRY)) + cat.y / HIGH) : 0, cat?.wrong ?? 0, view.middle, view.reach], 44);

  let at = (NUMBERS + all) * 4;
  HOUSES.forEach((house, i) => {
    const lit = i === HOME ? t - DRY - 2.4 : LANDS[i] ? t - LANDS[i] : -NEVER;
    out.set([leftOf(house), rightOf(house) - leftOf(house), house.roof, lit], at);
    at += 4;
  });
}
