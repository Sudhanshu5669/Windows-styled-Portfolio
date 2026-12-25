import { during, ease } from '../../../film/space';
import { air, around, fly, type Key, type Scene } from './scene';

/** The opening in the wall, and the moon in the painting: their middle, and half of their size. */
const WINDOW = { at: [-0.115, 1.855, -3.2], w: 0.78, h: 1.155 } as const, MOON = [-0.705, 1.778, -1.18] as const;

/** Backwards through the window, between its bars, then through the room, and into the painting. */
const WAY: readonly Key[] = [
  { t: -1.1, eye: [0.08, 1.62, -3.15], target: [0.08, 1.62, -5] },
  { t: -0.55, eye: [-0.08, 1.7, -0.4], target: [-0.03, 1.5, -3] },
  { t: 0.1, eye: [-0.02, 1.55, 2.3], target: [0.05, 1.2, -1.5] },
  { t: 1.1, eye: [-0.06, 1.56, 2.35], target: [0, 1.25, -1.5], roll: 0.02 },
  { t: 1.75, eye: [-0.45, 1.68, 0.6], target: [-0.62, 1.7, -1.2] },
  { t: 2.4, eye: [-0.705, 1.778, -1.06], target: [-0.705, 1.778, -2] },
];

/** People making art: a painting, a vase and a dance. */
export const atelier: Scene = {
  long: 2.4,
  note: 'Somebody paints, and somebody dances.',
  needs: ['atelier', 'atelier.dancer'],
  early: 1.1,
  late: 1.3,
  show(take, t) {
    air(take, 1.8, 1.2, 3.6, 6.2, 0.6);
    take.camera.shift = [0.3, -0.25];
    fly(take.camera, WAY, t);
    take.add('atelier').finer = 4;
    for (const who of ['atelier.painter', 'atelier.potter']) {
      const thing = take.add(who);
      thing.finer = 4;
      thing.gap = 2;
      // White shirts would be nothing but paper.
      thing.front = 0.55;
    }
    const arm = take.add('atelier.arm');
    arm.at.move(-1.052, 1.312, -0.495).turn(0, 0.1 * Math.sin(t * 9)).turn(1, 0.16 * Math.sin(t * 6.3)).move(1.052, -1.312, 0.495);
    arm.gap = 2;
    arm.finer = 4;
    arm.front = 0.55;
    const vase = take.add('atelier.vase');
    vase.at.move(1.35, 0.62, -0.6).turn(1, t * 7).move(-1.35, -0.62, 0.6);
    vase.gap = 1.6;
    vase.finer = 4;
    // The dancer changes sides on every beat, with a little jump.
    const beat = Math.max(t + 0.4, 0) / 0.52, k = beat % 1, side = Math.floor(beat) % 2 ? -1 : 1, dancer = take.add('atelier.dancer');
    dancer.at.move(0.25, 0.09 * Math.sin(Math.PI * Math.min(k * 2, 1)), -1.8).scale(side, 1, 1).turn(1, 0.35 * (1 - ease(Math.min(k * 2.4, 1)))).move(-0.25, 0, 1.8);
    dancer.there = during(t, -0.62, -0.3);
    dancer.gap = 2.4;
    dancer.finer = 4;
    // There is a bright window behind the dancer, so somebody has put a lamp in front.
    dancer.baked = 0.4;
    dancer.front = 1.5;
    dancer.pale = 0.42;
    return { kind: 'none' };
  },
  picture(take) {
    const { x, y, zoom } = take.camera.project(...WINDOW.at);
    return { x, y, w: WINDOW.w * zoom * 1.04, h: WINDOW.h * zoom * 1.04, corner: 0, flat: false };
  },
  window: (take, t) => (t < 1.3 ? undefined : around(take, [...MOON], 0.139 * ease(during(t, 1.3, 1.6)) + 0.06 * ease(during(t, 2, 2.35)))),
};
