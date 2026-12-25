// The first thing in his mouth is everything.

import { during, ease, land } from '../../../film/space';
import { mix } from '../../../maths';
import { round, type Scene } from './scene';

/** How large the galaxy is when we get to it. */
export const GALAXY = 0.62;
/** Where the middle of the sky is on the page. */
export const MIDDLE = [0.2, -0.28] as const;

export const galaxy: Scene = {
  long: 1.9,
  note: 'There are galaxies in there.',
  show(_, t) {
    const into = during(t, 1.2, 1.9);
    return { kind: 'galaxy', t: 1.7 + t, size: GALAXY * (1 + 0.9 * land(during(t, 0, 1.3))) * 26 ** ease(into), speed: Math.max(1 - land(during(t, 0, 0.7)), into, 0.05) };
  },
  window: (_, t) => (t < 1.25 ? undefined : round(...MIDDLE, 0.02 + 5.5 * during(t, 1.25, 1.9) ** 3)),
};

/** The shadow of the hole, compared to the whole of it. */
export const SHADOW = 0.42;
/** How large the hole is while we look at it. */
const sizeOf = (t: number) => mix(0.3, 1, ease(during(t, -0.65, 0.5))) + 0.16 * Math.max(t, 0);
/** How large its shadow is then. */
export const shadow = (t: number) => SHADOW * sizeOf(t);
/** And how much larger it gets when we fall into it. */
const falling = (t: number) => 12 * during(t, 1.35, 2.1) ** 3.4;

export const hole: Scene = {
  long: 2.1,
  note: 'And holes that not even light gets out of.',
  show: (_, t) => ({ kind: 'hole', t, size: sizeOf(t) + falling(t), speed: Math.max(0.6 * (1 - land(during(t, -0.6, 0.3))), during(t, 1.4, 2.1), 0.05) }),
  // Usually it turns into the earth. As long as that is still on its way, we fall into the hole, and something else is in there.
  window: (_, t) => (t < 1.1 ? undefined : round(...MIDDLE, SHADOW * (sizeOf(t) + falling(t)) * ease(during(t, 1.1, 1.6)))),
};
