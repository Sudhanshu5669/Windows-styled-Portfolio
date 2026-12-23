// The wind, and everything on Krishna that is loose.

import { LEE, Loose, Wind } from '../../wind';
import { feather, hair, LYING, PLEATS, pleats, POISE, pose, rig, SASH, sashes } from './dance';

/** In units per second. It's a breeze: about ten kilometres an hour. */
const BREEZE = 2.1;

const breeze = () => new Wind([LEE * BREEZE, 0.05 * BREEZE, -0.05 * BREEZE]);

const loose = [
  // The ends of his sash. The short one is heavier and flies lower, so that you can see both.
  new Loose(rig, sashes[0], { long: 0.6, half: SASH, held: 1, light: 36, rough: 1.2, room: [-0.2, -0.05] }),
  new Loose(rig, sashes[1], { long: 0.5, half: SASH, held: 1, light: 26, open: 0.8, rough: 1.4, room: [-0.2, -0.05] }),
  // The pleats are heavier still, and his legs keep some of the wind away. But their folds catch it
  // from any side.
  new Loose(rig, pleats, {
    long: 0.33, half: PLEATS, held: LYING, light: 14, skin: 0.6, open: 0.5, rough: 0.8, slack: 5e-3, room: [0.06, 0.3],
  }),
  // No two locks of his hair are the same.
  ...hair.map((lock, i) => new Loose(rig, lock, {
    long: 0.31 + 0.05 * Math.sin(i * 1.7), held: 2, light: 32 + 11 * Math.sin(i * 2.4), rough: 1.1, room: [-0.25, -0.045],
  })),
  // The quill of the feather springs back.
  new Loose(rig, feather, { long: 0.2, held: 1, light: 12, rough: 1, spring: 300 }),
];

let wind = breeze();

/** The next `dt` seconds of the dance and the wind. They end at this beat (see `pose`). */
export function move(dt: number, beat: number, time: number, calm: number, beside = false): void {
  pose(beat, time, calm, beside);
  wind.blow(loose, dt);
}

/**
 * Starts all over, with a wind that has been blowing for a while. It stops when everything is in a
 * nice curve, because this is all you see of it if you don't want things to move.
 */
export function settle(): void {
  wind = breeze();
  pose(POISE, 0, 0);
  for (const thing of loose) thing.lay(wind);
  for (let i = 0; i < 57; i++) move(1 / 60, POISE, 0, 0);
}
