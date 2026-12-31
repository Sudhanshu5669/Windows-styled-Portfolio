// How a foot walks: it comes down on its heel, stays where it is while the body goes on, rolls over its ball, and swings ahead.

import { clamp, mix } from '../maths';
import { during, ease, land } from './space';

export interface Steps {
  /** Seconds for two steps, how far a foot goes from front to back, and which part of that time it's on the ground. */
  cycle: number;
  reach: number;
  ground: number;
  /** How far below the ankle and in front of it the heel is, and the place that stays where it is while the heel comes up: the ball of the foot, or the joint of its toes. Then how far the foot has to turn to lie flat. */
  heel: readonly [low: number, ahead: number];
  ball: readonly [low: number, ahead: number];
  flat: number;
  /** How far the toes point up when the heel comes down, how far the heel comes up in the end, how much further it comes up in the air, and how high the foot swings. */
  strike: number;
  push: number;
  kick: number;
  lift: number;
}

export interface Foot {
  /** Where the ankle is: above the ground, and ahead of the middle of the step. */
  y: number;
  z: number;
  /** How far the foot points down, and how far its toes do. */
  pitch: number;
  toes: number;
}

export interface Gait {
  /** So many metres it goes in a second. */
  pace: number;
  /** How high an ankle is when its foot is flat on the ground. */
  ankle: number;
  /** Where one foot is in its step: `q` goes from 0, when its heel comes down, to 1. On the ground it goes back as fast as the body goes ahead. */
  step(q: number): Foot;
}

export function gait({ cycle, reach, ground, heel, ball, flat, strike, push, kick, lift }: Steps): Gait {
  const pace = reach / (ground * cycle), ankle = heel[0] * Math.cos(flat) + heel[1] * Math.sin(flat);
  /** Where the ankle is while the foot rolls over its heel or over its ball. When the foot lies flat, both of them say the same. */
  const roll = (pitch: number) => {
    const [low, far] = pitch < flat ? heel : ball, c = Math.cos(pitch) - Math.cos(flat), s = Math.sin(pitch) - Math.sin(flat);
    return { y: ankle + low * c + far * s, z: low * s - far * c };
  };
  return {
    pace,
    ankle,
    step(q) {
      const k = q / ground, swing = clamp((q - ground) / (1 - ground), 0, 1), up = Math.sin(Math.PI * swing);
      const pitch = flat + (q < ground ? -strike * (1 - land(during(k, 0, 0.2))) + push * ease(during(k, 0.6, 1)) : mix(push + kick * up, -strike, ease(swing)));
      // In the air it still goes back at first, and just before it comes down again, too.
      const slope = -pace * (1 - ground) * cycle, s = swing, z = q < ground ? reach * (0.5 - k) : reach * (s * s * (3 - 2 * s) - 0.5) + slope * s * (1 - s) * (1 - 2 * s), at = roll(pitch);
      // The toes stay flat on the ground while the heel comes up. After that they hang down a little.
      return { y: at.y + lift * up, z: z + at.z, pitch, toes: Math.min(pitch, flat + 0.25 * up) };
    },
  };
}
