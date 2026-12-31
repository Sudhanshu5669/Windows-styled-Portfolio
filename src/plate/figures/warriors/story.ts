// What happens when. It all follows from one clock, which starts again at the end.

/** The scenes, how many seconds each of them takes, and the sculptures it can't do without. */
export const SCENES = [
  { name: 'musashi', long: 11.5, needs: ['musashi', 'musashi.katana'] },
  { name: 'archer', long: 11, needs: ['archer', 'archer.pool', 'archer.wheel'] },
  { name: 'achilles', long: 8, needs: ['achilles', 'achilles.shield'] },
  { name: 'hanuman', long: 19.6, needs: ['hanuman', 'hanuman.gada'] },
  { name: 'lancelot', long: 10.5, needs: ['lancelot', 'lancelot.tree'] },
] as const;
export type Part = (typeof SCENES)[number]['name'];

/** When a scene begins, and how long all of them take together. */
export const begins = (part: Part) => SCENES.slice(0, SCENES.findIndex(({ name }) => name === part)).reduce((sum, { long }) => sum + long, 0);
export const ALL = SCENES.reduce((sum, { long }) => sum + long, 0);
/** When it looks its best, for whoever only sees one picture. */
export const BEST = 1.6;
/**
 * If the next sculptures are still on their way, everybody waits for them this many seconds before the end of a scene: long enough for
 * whatever turns into the next one. The water, the petals and the breath go on all the while.
 */
export const EARLY = 1.6;

export interface Now {
  /** Which scene is on, and how many seconds of it are over. */
  scene: number;
  t: number;
}

const now: Now = { scene: 0, t: 0 };

/** What is on. */
export function at(clock: number): Now {
  let t = clock, scene = 0;
  while (scene < SCENES.length - 1 && t >= SCENES[scene].long) t -= SCENES[scene++].long;
  return Object.assign(now, { scene, t });
}

/** How far the clock may go, with the sculptures that are here. */
export function latest(clock: number, has: (name: string) => boolean): number {
  const { scene, t } = at(clock), next = SCENES[(scene + 1) % SCENES.length];
  return next.needs.every(has) ? Infinity : clock - t + SCENES[scene].long - EARLY;
}
