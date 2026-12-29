import { clamp, mix, smooth } from '../../maths';
import { FIRST_GAP, HOME, HOUSES, LAST, leftOf, rightOf, topOf, WIDE } from './city';
import { blend, mirror, POSES, run, STRIDE, through, type Pose } from './runner';

// Where they are and what they do, second by second. First they stand on a roof, look down, and jump. Everybody falls the first time.
// The second time they make it, and from there they go on over all the other roofs, faster and faster. In the end they don't need them anymore.

/** How tall they are, in the units of the drawing. */
export const TALL = 0.6;
export const GRAVITY = 6;
/** A full stride of a sprint. */
const LONG = STRIDE * TALL;

interface Body {
  pose: Pose;
  /** Where their feet are, or would be. */
  x: number;
  y: number;
  /** See `Stance` in runner.ts. */
  facing?: number;
  tipped?: number;
}

interface Span {
  from: number;
  to: number;
  /** `t` is seconds since it began. */
  at(t: number): Body;
}

const spans: Span[] = [];
let clock = 0;
/** What comes next, and for how long. */
function then(long: number, at: (t: number) => Body): number {
  spans.push({ from: clock, to: clock + long, at });
  return (clock += long) - long;
}

const ease = (t: number) => smooth(0, 1, t);
const { stand, peer, ready, leap, soar, land, crouch, fall, flail, reach, coil, fly, hang, look } = POSES;
/** Nobody stands completely still. */
const breathe = (p: Pose, t: number): Pose => p.map((x, i) => x + (i === 0 ? 0.003 * Math.sin(t * 2.1) : i === 2 || i === 3 ? 1.6 * Math.sin(t * 2.1 + i) : i === 6 || i === 10 ? 1.5 * Math.sin(t * 1.3 + i) : 0));

/** Feet push off when a step is this far. */
const OFF = 0.22;

/** From a standstill to a jump: this many strides, that get longer and longer. The last one ends with the right foot, as it pushes off. */
const sprint = (from: number, to: number, strides: number, speed: number) => {
  // They speed up evenly for most of the way, and then they are as fast as they will be when they jump.
  const far = to - from, time = (far / speed) * 1.42, rising = 2 * (time - far / speed);
  return { time, at: (t: number): Body => {
    const gone = t < rising ? (speed * t * t) / rising / 2 : (speed * rising) / 2 + speed * (t - rising), share = clamp(gone / far, 0, 1);
    const size = clamp((far / (strides * 0.72 * LONG)) * share ** 0.28, 0.3, 1.15);
    return { pose: blend(ready, run(OFF - strides * (1 - share ** 0.72), size), smooth(0.02, 0.2, t)), x: from + gone, y: 0 };
  } };
};

// --- Before ---

/** Where they stand in the beginning, and where they start to run. */
const BRINK = -0.17, BACK = -1.72;
/** The rain runs dry about now. */
export const DRY = 4.2;

then(6.7, t => ({ pose: breathe(blend(stand, peer, 0.25 * smooth(0.4, 1.2, t)), t), x: BRINK, y: 0 }));
then(1.1, t => ({ pose: breathe(blend(blend(stand, peer, 0.25), peer, ease(t / 0.35) * (1 - 0.7 * smooth(0.85, 1.1, t))), t + 6.7), x: BRINK, y: 0 }));
// They turn round, jog back a few steps, and turn again.
then(1.15, t => {
  const gone = smooth(0, 1, t / 1.15), away = Math.PI * (smooth(0, 0.3, t) - smooth(0.85, 1.15, t)), size = 0.62;
  const jog = run(0.3 + ((BRINK - BACK) * gone) / (LONG * size), size), still = blend(stand, peer, 0.3);
  return { pose: blend(still, jog, smooth(0.04, 0.24, t) * (1 - smooth(0.92, 1.12, t))), x: mix(BRINK, BACK, gone), y: 0, facing: away };
});
then(0.55, t => ({ pose: blend(blend(stand, peer, 0.3), ready, ease(t / 0.42)), x: BACK, y: 0 }));

// --- The first time ---

const first = sprint(BACK, -0.06, 2, 2.5);
then(first.time, first.at);
const edge = FIRST_GAP * WIDE;
const JUMP = 0.8, GRIP: readonly [number, number] = [edge - 0.085, -0.715];
export const FAILS = then(JUMP, t => ({
  pose: through([[0, run(OFF)], [0.12, mirror(leap)], [0.36, mirror(soar)], [0.62, reach], [0.76, blend(reach, hang, 0.8)], [JUMP, hang]], t),
  x: mix(-0.06, GRIP[0], 1 - (1 - t / JUMP) ** 1.04), y: (GRIP[1] * t) / JUMP + 0.5 * GRAVITY * t * (JUMP - t),
}));
/** They hang there for a moment. */
then(0.95, t => {
  const swing = Math.exp(-2.4 * t) * Math.sin(t * 9), slip = smooth(0.72, 0.95, t);
  return { pose: hang.map((x, i) => x + (i === 14 ? 34 * swing : i === 18 ? 26 * swing : i === 15 || i === 19 ? 14 * Math.max(0, -swing) : i === 3 ? -8 * smooth(0.2, 0.5, t) : i === 1 ? 5 * swing : 0)), x: GRIP[0], y: GRIP[1] - 0.012 * slip };
});
then(1.15, t => {
  const wild = 0.5 + 0.5 * Math.sin(t * 13);
  return { pose: blend(hang, blend(fall, flail, wild), smooth(0, 0.22, t)), x: GRIP[0] - 0.42 * t, y: GRIP[1] - 0.012 - 0.5 * 5 * t * t, tipped: -0.9 * smooth(0, 0.9, t) };
});
/** Down there it goes thud. */
export const THUD = clock - 0.1;

// --- The second time ---

/** Nothing happens for a moment. Then it rains in one place, and there they are again. */
export const AGAIN = then(1.9, () => ({ pose: stand, x: BACK, y: 0 })) + 0.55;
export const WHOLE = clock;
then(0.75, t => ({ pose: breathe(blend(stand, look, ease(t / 0.3) * (1 - smooth(0.55, 0.75, t))), t), x: BACK, y: 0 }));
then(0.55, t => ({ pose: blend(stand, ready, ease(t / 0.4)), x: BACK, y: 0 }));
const second = sprint(BACK, -0.06, 2, 2.95);
then(second.time, second.at);
const FLIGHT = 0.82, SETS = edge + 0.42;
export const LEAPS = then(FLIGHT, t => ({
  pose: through([[0, run(OFF)], [0.12, mirror(leap)], [0.33, mirror(soar)], [0.52, mirror(blend(soar, land, 0.25))], [0.71, land], [FLIGHT, blend(land, crouch, 0.35)]], t),
  x: mix(-0.06, SETS, t / FLIGHT), y: 0.5 * GRAVITY * t * (FLIGHT - t),
}));
export const LANDS: number[] = [];
LANDS[HOME + 1] = clock;
then(0.95, t => ({ pose: blend(blend(land, crouch, 0.35 + 0.65 * ease(t / 0.1)), ready, smooth(0.55, 0.95, t)), x: SETS + 0.16 * (1 - Math.exp(-t * 9)), y: 0 }));

// --- Over all the roofs ---

/** Someone who has just landed is this far from the edge, and someone who jumps is this close to it. */
const INSIDE = 0.3, CLOSE = 0.05;
/** Where they stop. It's a whole number of columns from where the camera started, so that the rain can go on as if nothing had happened. */
export const STARTS = 0.6, ENDS = STARTS + Math.floor((leftOf(HOUSES[LAST]) + 1.1 - STARTS) / WIDE) * WIDE;

let strides = 0;
for (let i = HOME + 1; i <= LAST; i++) {
  const house = HOUSES[i], y = topOf(house), speed = mix(2.75, 3.5, (i - HOME - 1) / Math.max(1, LAST - HOME - 1));
  if (i === LAST) break;
  const to = rightOf(house) - CLOSE;
  if (i === HOME + 1) {
    const go = sprint(SETS + 0.16, to, 1.5, speed);
    then(go.time, go.at);
    strides = OFF;
  } else {
    // Three steps from where they came down to where they push off, on the other foot.
    const from = leftOf(house) + INSIDE, begin = strides, count = 1.5 + OFF, long = (to - from) / speed, size = clamp((to - from) / (count * LONG), 0.7, 1.12);
    then(long, t => ({ pose: run(begin + (count * t) / long, size, 0.085 * Math.exp(-t * 11) * smooth(-0.03, 0.03, t)), x: from + speed * t, y }));
    strides = begin + count;
  }
  const next = HOUSES[i + 1], on = leftOf(next) + INSIDE, high = topOf(next), long = (on - to) / speed, off = strides, turned = Math.abs(((off - OFF) % 1) - 0.5) < 0.25;
  const side = (p: Pose) => (turned ? p : mirror(p)), size = 1, lands = Math.round((off - OFF) * 2) / 2 + 0.5;
  then(long, t => ({
    pose: through([[0, run(off, size)], [0.22 * long, side(leap)], [0.52 * long, side(soar)], [0.82 * long, blend(side(land), run(lands, size), 0.45)], [long, run(lands, size, 0.03)]], t),
    x: mix(to, on, t / long), y: mix(y, high, t / long) + 0.5 * GRAVITY * t * (long - t),
  }));
  LANDS[i + 1] = clock;
  strides = lands;
}

// --- And then ---

const end = HOUSES[LAST], floor = topOf(end), arrives = leftOf(end) + INSIDE;
{
  // They slow down with a few steps that get shorter.
  const begin = strides, far = ENDS - arrives, time = (2 * far) / 3.2;
  then(time, t => {
    const share = 1 - (1 - t / time) ** 2;
    return { pose: blend(run(begin + 1.5 * (1 - (1 - share) ** 0.7), clamp(0.95 * (1 - share) ** 0.3, 0.3, 1), 0.08 * Math.exp(-t * 10)), stand, smooth(0.6, 1, t / time)), x: arrives + far * share, y: floor };
  });
}
then(0.55, t => ({ pose: breathe(blend(stand, blend(stand, fly, 0.12), ease(t / 0.4)), t), x: ENDS, y: floor }));
export const COILS = then(0.95, t => ({ pose: blend(blend(stand, fly, 0.12), coil, ease(t / 0.42)), x: ENDS, y: floor }));
/** Off they go. From here on the camera comes along, so this is how far up they are from where they would stand in the picture. */
export const FLIES = clock;
/** Up there everything hangs in the air, until a wave of light sets it off again. Then they leave for good. */
export const WAVE = FLIES + 3.5, LEAVES = FLIES + 4.2;
const AIRBORNE = 5.8;
then(AIRBORNE, t => ({
  pose: through([[0, coil], [0.1, blend(coil, fly, 0.75)], [0.24, fly], [AIRBORNE, fly]], t).map((x, i) => x + (t > 0.24 && i > 13 && i !== 16 && i !== 20 ? 3 * Math.sin(t * 5 + i) : 0)),
  x: ENDS, y: floor * (1 - smooth(0.5, 1.5, t)) + 0.6 * (1 - (1 - clamp(t / 0.36, 0, 1)) ** 2) * (1 - smooth(0.6, 2.2, t)) + 3 * smooth(4.2, 5, t) ** 1.6,
  facing: 0.6 * smooth(0.8, 1.6, t),
}));
/** All of it, in seconds. */
export const END = clock;

/** What they are doing at any moment of all this. */
export function bodyAt(time: number): Body {
  let from = 0, to = spans.length - 1;
  while (from < to) {
    const middle = (from + to + 1) >> 1;
    if (spans[middle].from <= time) from = middle;
    else to = middle - 1;
  }
  const { from: began, to: over, at } = spans[from];
  return at(clamp(time, began, over) - began);
}

/** How high the ground is under them. */
export function groundAt(x: number, y: number): number {
  const house = HOUSES.find(house => x > leftOf(house) - 0.02 && x < rightOf(house) + 0.02);
  return house && y > topOf(house) - 0.06 ? topOf(house) : -99;
}
