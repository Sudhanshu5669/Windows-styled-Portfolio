import { clamp, mix, smooth } from '../../maths';
import { HIGH, HOME } from './city';
import { AGAIN, bodyAt, COILS, DRY, END, ENDS, FAILS, FLIES, LANDS, LEAPS, LEAVES, STARTS, THUD } from './course';

// Where the camera is, how fast time goes by, and which way the rain falls, second by second of the story.

/** How far up it goes with whoever flies, in rows. It's a whole number, so that the rain can go on as if nothing had happened. */
export const RISE = 28;
/** Where it starts, and when it starts again. The second time there is rain already. */
const AGAIN_AT = 1.3;

/** Looks something up that takes long to work out. `f` gets the time and says what it is then. */
function table(f: (t: number) => number, fine: number): (t: number) => number {
  const values = Float64Array.from({ length: Math.ceil(END * fine) + 2 }, (_, i) => f(i / fine));
  return t => {
    const at = clamp(t, 0, END) * fine, i = Math.floor(at);
    return mix(values[i], values[i + 1], at - i);
  };
}
/** Adds up a speed, and says how far it got. */
function sum(speed: (t: number) => number, fine: number): (t: number) => number {
  let total = 0;
  return table(t => (total += t > 0 ? speed(t - 0.5 / fine) / fine : 0), fine);
}

// --- Time ---

/** In the middle of the second jump time almost stops, and the camera goes around them. */
const SLOW = 0.085, FROM = LEAPS + 0.24, TO = LEAPS + 0.55;
/** How many seconds of the story go by in a second. */
export const pace = (t: number) => 1 - (1 - SLOW) * smooth(FROM, FROM + 0.05, t) * (1 - smooth(TO - 0.05, TO, t));

const real = sum(t => 1 / pace(t), 240), took = real(TO) - real(FROM);
/** How much of that is over, for somebody who watches it. */
const watched = (t: number) => clamp((real(t) - real(FROM)) / took, 0, 1);
const ease = (x: number) => { const t = clamp(x, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
/** How far around them the camera is, from 0 to 1 and back. */
export const orbit = (t: number) => (t < FROM || t > TO ? 0 : ease(watched(t) / 0.52) * (1 - ease((watched(t) - 0.54) / 0.46)));

/** It rains at an even speed. After they have taken off, the rain goes back up, hangs there for a moment, and falls again. */
const raining = sum(t => {
  const s = t - FLIES, up = mix(1, -2.6, smooth(0.05, 0.4, s)), still = mix(up, 0, smooth(1.5, 2.7, s));
  return mix(mix(still, 1.5, smooth(3.6, 4.4, s)), 1, smooth(4.8, 5.6, s));
}, 60);

/** Which round it is, and when in it. Every round goes on where the one before has ended. */
export function when(time: number): { round: number; t: number } {
  if (time < END) return { round: 0, t: Math.max(0, time) };
  const round = Math.floor((time - END) / (END - AGAIN_AT));
  return { round: round + 1, t: AGAIN_AT + time - END - round * (END - AGAIN_AT) };
}
/** What the rain's own clock says. */
export const rainAt = (round: number, t: number) => raining(t) + round * (raining(END) - raining(AGAIN_AT));

// --- The camera ---

/** Follows them from a little ahead, without any of their haste. */
const follows = (() => {
  const goal = (t: number) => {
    if (t < LEAPS) return STARTS;
    return bodyAt(t).x + 0.5 * smooth(LANDS[HOME + 1], LANDS[HOME + 1] + 0.8, t) * (1 - smooth(COILS - 1.6, COILS - 0.6, t));
  };
  const exact = table(t => (t > COILS ? ENDS : goal(t)), 60), WIDTH = 0.6, STEPS = 24;
  return table(t => {
    let all = 0, weight = 0;
    for (let i = -STEPS; i <= STEPS; i++) {
      const w = Math.exp(-4 * (i / STEPS) ** 2);
      all += w * exact(t + (i / STEPS) * WIDTH);
      weight += w;
    }
    return all / weight;
  }, 60);
})();

interface Shot {
  /** What it looks at. The third number is always the lane they run in. */
  x: number;
  y: number;
  /** How far around that it is, and how far above. */
  yaw: number;
  pitch: number;
  /** How far away it is, and how much closer everything looks. */
  far: number;
  zoom: number;
  /** How far up in the picture all of this is. */
  up: number;
}

/** What shakes it, and how much. */
const SHOCKS = [[THUD, 0.05], [LANDS[HOME + 1], 0.028], [FLIES, 0.07]] as const;

/** How far up it is by now, in the units of the drawing. */
export const risen = (t: number) => RISE * HIGH * smooth(FLIES + 0.14, FLIES + 2.1, t);

export function shot(t: number): Shot {
  const swing = orbit(t), { y } = bodyAt(t), since = t - FLIES, circle = ease((since - 1.1) / 3.3);
  // The first look at the city goes a little to the side, so that you can see that it is one.
  const aside = ease((t - DRY + 0.2) / 1.7) * (1 - ease((t - DRY - 1.9) / 2.4)), falls = smooth(FAILS + 0.5, THUD, t) * (1 - smooth(THUD + 0.15, AGAIN + 0.1, t));
  // Up there it's only about them.
  const hero = smooth(0.9, 2.6, since) * (1 - smooth(LEAVES - FLIES, LEAVES - FLIES + 1.5, since));
  let shake = 0;
  for (const [at, much] of SHOCKS) if (t > at) shake += much * Math.exp(-(t - at) * 7) * Math.sin((t - at) * 52);
  return {
    x: follows(t) + shake * 0.4,
    y: mix(0.5, y - 0.1, swing) + risen(t) - 0.42 * falls + shake,
    yaw: 0.4 * aside + 1.05 * swing + 2 * Math.PI * circle,
    pitch: 0.05 * aside + 0.2 * swing + 0.1 * Math.sin(Math.PI * circle),
    far: mix(mix(8, 5.6, swing), 6, hero),
    zoom: mix(1, 1.12, swing) * mix(1, 1.5, hero),
    up: mix(0.258, 0.08, swing),
  };
}
