import { climb, sky } from '../sky';
import { air, fly, type Key, type Scene } from './scene';

/** Along the river, through the aqueduct, and up again where the city begins. */
const WAY: readonly Key[] = [
  { t: -0.9, eye: [0, 5.5, 6], target: [0, 0.6, -5] },
  { t: 0, eye: [0, 1.5, 1.4], target: [0, 0.95, -8] },
  { t: 0.7, eye: [0, 1.1, -4.5], target: [0, 1, -12], roll: 0.05 },
  { t: 1.3, eye: [0, 0.93, -9], target: [0.1, 1.3, -17], roll: -0.05 },
  { t: 1.8, eye: [0.05, 1.25, -12.5], target: [0.9, 2.4, -22] },
  { t: 2.7, eye: [-1, 2.7, -15.8], target: [2.3, 4.6, -24.5] },
  { t: 4, eye: [-1.1, 2.8, -16.1], target: [2.4, 5.4, -24.5] },
];

/** Where the rocket stands, and when its engines come on. */
const PAD = [2.937, 0.4, -24.489] as const, IGNITION = 0.7;

/** Everything people have built, and the last thing of it takes off. */
export const valley: Scene = {
  long: 3.4,
  note: 'Everything anybody has ever built.',
  needs: ['valley', 'rocket'],
  show(take, t) {
    air(take, 1.8, 1.2, 6, 26, 0.75);
    take.camera.shift = [0.3, -0.25];
    fly(take.camera, WAY, t);
    const place = take.add('valley'), rocket = take.add('rocket'), burning = t - IGNITION;
    place.finer = 4;
    place.outline = 0.5;
    rocket.finer = 4;
    rocket.at.move(burning > 0 ? 0.015 * Math.sin(t * 60) : 0, climb(burning), 0);
    rocket.gap = 1.6;
    sky.launch(...PAD, burning);
    return { kind: 'launch' };
  },
};
