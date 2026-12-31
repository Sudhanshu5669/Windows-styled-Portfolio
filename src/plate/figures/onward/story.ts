// What happens when. It all follows from one clock, which starts again at the end.

import { CYCLE } from './walk';

/**
 * The worlds he walks through, one after the other. All of them last for a whole number of double steps, so he always enters one with the
 * same foot, and the ground knows where he will tread. `needs` are the sculptures that it can't do without.
 */
export const WORLDS = [
  { name: 'storm', steps: 4, needs: ['scarf', 'storm.walker', 'storm.ground'] },
  { name: 'mud', steps: 4, needs: ['mud.walker', 'mud.ground'] },
  { name: 'ice', steps: 4, needs: ['ice.walker', 'ice.ground'] },
  { name: 'deep', steps: 4, needs: ['deep.walker', 'deep.ground'] },
  { name: 'space', steps: 4, needs: ['space.walker', 'space.ground'] },
  { name: 'sand', steps: 4, needs: ['sand.walker', 'sand.ground'] },
  { name: 'stone', steps: 4, needs: ['stone.walker', 'stone.ground'] },
  { name: 'hell', steps: 5, needs: ['hell.walker', 'hell.ground'] },
  { name: 'rain', steps: 4, needs: ['rain.walker', 'rain.ground'] },
] as const;
export type World = (typeof WORLDS)[number]['name'];

export const lasts = (world: number) => WORLDS[world].steps * CYCLE;
/** When he enters a world: that's the moment when the front is in the middle of the picture. */
export const begins = (world: number) => WORLDS.slice(0, world).reduce((sum, { steps }) => sum + steps * CYCLE, 0);
export const ALL = begins(WORLDS.length);
/** For whoever only sees one picture: lightning has just struck. */
export const BEST = 2.85;

/** The front that brings the next world needs this many seconds from the edge of the picture to its middle, and as many to the other edge. */
export const FRONT = 0.85;

export interface Now {
  /** Which world he is in, and for how many seconds. */
  world: number;
  t: number;
  /** The other world that can be seen while a front goes by, and how long he has been in that one: below 0 if it's yet to come. Without one, this is -1. */
  other: number;
  s: number;
  /** How many seconds ago the front was in the middle of the picture: below 0 if it's still on its way there, and nothing if there is none. */
  front: number | undefined;
}

const now: Now = { world: 0, t: 0, other: -1, s: 0, front: undefined };
/** The first one comes after the last one again. */
export const around = (world: number) => (world + WORLDS.length) % WORLDS.length;

/**
 * What is on. The very first time, there is nothing yet when the storm comes in, and that takes a moment: the clock is below 0 then.
 * With `again`, every front brings the same world that it takes away.
 */
export function at(clock: number, first = false, again = false): Now {
  let t = clock, world = 0;
  while (world < WORLDS.length - 1 && t >= lasts(world)) t -= lasts(world++);
  const left = lasts(world) - t, alone = clock < 0 || (first && clock < FRONT);
  if (alone) return Object.assign(now, { world, t, other: -1, s: 0, front: t });
  const last = again ? world : around(world - 1);
  if (t < FRONT) return Object.assign(now, { world, t, other: last, s: lasts(last) + t, front: t });
  if (left < FRONT) return Object.assign(now, { world, t, other: again ? world : around(world + 1), s: -left, front: -left });
  return Object.assign(now, { world, t, other: -1, s: 0, front: undefined });
}
