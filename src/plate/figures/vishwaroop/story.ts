// What happens when. It all follows from one clock, which starts again at the end.

import { SCENES } from './scenes';

/** Until we are inside: the parts of the story, and how many seconds each of them takes. */
const PARTS = [
  { name: 'calm', long: 3.6, note: 'Arjun asks to see who he really is.' },
  { name: 'heads', long: 1.5, note: 'First comes every face there is.' },
  { name: 'arms', long: 1.9, note: 'Then every arm, with something in every hand.' },
  { name: 'awe', long: 1.3, note: 'Arjun can’t find where it begins, or where it ends.' },
  { name: 'fall', long: 1.7, note: 'And then he opens his mouth.' },
] as const;
/** And the way back out. */
const RISE = { name: 'rise', long: 3.2, note: 'And back out, to somebody he can talk to.' } as const;

export type Part = (typeof PARTS)[number]['name'] | 'inside' | 'rise';

export interface Now {
  part: Part;
  /** Seconds since this part began, and how long it is. */
  t: number;
  long: number;
  /** Which of the scenes is on, if we are inside. */
  scene: number;
  note: string;
}

const now: Now = { part: 'calm', t: 0, long: 1, scene: 0, note: '' };

/** When each part of the story begins. */
export const begins = (name: (typeof PARTS)[number]['name']) => PARTS.slice(0, PARTS.findIndex(part => part.name === name)).reduce((sum, { long }) => sum + long, 0);
/** When we are in his mouth. */
export const INSIDE = begins('fall') + PARTS[4].long;
/** When it looks its best, for whoever only sees one picture. */
export const BEST = begins('awe') + 0.5;

/** How long a round takes that shows these scenes. */
export const lasts = (scenes: readonly number[]) => INSIDE + scenes.reduce((sum, i) => sum + SCENES[i].long, 0) + RISE.long;

/** What is on. `scenes` are the ones this round has. */
export function at(clock: number, scenes: readonly number[]): Now {
  let t = clock;
  for (const { name, long, note } of PARTS) {
    if (t < long) return Object.assign(now, { part: name, t, long, note });
    t -= long;
  }
  for (const scene of scenes) {
    const { long, note } = SCENES[scene];
    if (t < long) return Object.assign(now, { part: 'inside', t, long, scene, note });
    t -= long;
  }
  return Object.assign(now, { part: RISE.name, t: Math.min(t, RISE.long), long: RISE.long, note: RISE.note });
}
