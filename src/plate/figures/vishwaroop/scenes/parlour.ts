import { during, ease, Place } from '../../../film/space';
import { air, fly, type Key, type Scene } from './scene';

const SCREEN = { at: [0, 0.8, 0], w: 0.314, h: 0.224 } as const;
const PEOPLE = [
  { who: 'kid', neck: [-1.095, 0.855, -1.626], quick: 11 },
  { who: 'mum', neck: [-0.285, 1.042, -1.655], quick: 9.2 },
  { who: 'dad', neck: [0.293, 1.056, -1.496], quick: 8 },
  { who: 'gran', neck: [1.086, 1.02, -1.456], quick: 10 },
] as const;
/** The mouth we go into: its middle, and half of its size. */
const LAUGH = { who: 'mum', at: [-0.297, 1.103, -1.583], w: 0.0225, h: 0.0145 } as const;
/** How that head is turned at the moment. */
const laughing = new Place();

/** Away from the screen, around, and then closer to whoever laughs the loudest. */
const WAY: readonly Key[] = [
  { t: -1, eye: [0, 0.81, -0.27], target: [0, 0.8, 0] },
  { t: -0.15, eye: [0, 0.92, -1.02], target: [0, 0.82, 0] },
  { t: 0.02, eye: [0, 0.98, -0.85], target: [0.85, 0.85, -0.7] },
  { t: 0.2, eye: [0, 1.12, 0.1], target: [0.12, 0.95, -1.6] },
  { t: 0.9, eye: [0.1, 1.17, 0.5], target: [0.08, 0.97, -1.6] },
  { t: 1.6, eye: [0.04, 1.16, 0.25], target: [-0.02, 0.98, -1.6], roll: 0.03 },
  { t: 2.4, eye: [-0.292, 1.104, -1.538], target: [-0.297, 1.1, -2] },
];

export const parlour: Scene = {
  long: 2.4,
  note: 'And a family laughs at what’s on TV.',
  needs: ['parlour', 'television', 'parlour.gran.head'],
  early: 1,
  show(take, t) {
    air(take, 1.8, 1.2, 2, 3.6, 0.6);
    take.camera.shift = [0.2, -0.28];
    fly(take.camera, WAY, t);
    take.add('parlour').finer = 4;
    if (t < 0.15) take.add('television').finer = 4;
    for (const { who, neck: [x, y, z], quick } of PEOPLE) {
      const body = take.add(`parlour.${who}`), head = take.add(`parlour.${who}.head`), laugh = Math.sin(t * quick * 2.6);
      body.at.move(0, 0.006 * laugh, 0);
      head.at.move(x, y + 0.008 * laugh, z).turn(0, -0.05 + 0.07 * laugh).turn(2, 0.05 * Math.sin(t * quick * 0.7)).move(-x, -y, -z);
      if (who === LAUGH.who) laughing.copy(head.at);
      body.gap = head.gap = 1.8;
      body.finer = head.finer = 4;
      // On white paper, bright faces and hands would lose their features.
      head.front = 0.92;
      body.front = 0.95;
    }
    return { kind: 'none' };
  },
  picture(take) {
    const { x, y, zoom } = take.camera.project(...SCREEN.at);
    return { x, y, w: SCREEN.w * zoom, h: SCREEN.h * zoom, corner: 0.4 * SCREEN.h * zoom, flat: true };
  },
  window(take, t) {
    if (t < 1.45) return undefined;
    const { x, y, zoom } = take.camera.project(...laughing.point(...LAUGH.at)), size = zoom * (ease(during(t, 1.45, 1.75)) + 2.4 * ease(during(t, 2.1, 2.38)));
    return { x, y, w: LAUGH.w * size, h: LAUGH.h * size, corner: LAUGH.h * size };
  },
};
