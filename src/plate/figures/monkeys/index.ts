import type { Figure } from '../../figure';
import { MAX_PARTS } from '../../shaders';
import { FIT } from '../closing';
import { layMiddle, laySides } from './crowd';
import { glsl } from './shader';
import { THIN } from './space';
import { NUMBERS, STILL, tell } from './story';
import { packPages, packTypes } from './texts';

// Infinite monkeys at infinite typewriters.

/** How much faster it goes for somebody who presses on the drawing. */
const HURRY = 1.5;

const types = packTypes(), pages = packPages(), half = NUMBERS * 4 + types.length + pages.length;
/** What the shader has to know: first the numbers that change, and then all letters and pages. The engine keeps the frame before in the second half. */
const joints = new Float32Array(half * 2);
for (const from of [0, half]) {
  const whole = new Uint32Array(joints.buffer, from * 4, half);
  whole.set(types, NUMBERS * 4);
  whole.set(pages, NUMBERS * 4 + types.length);
}

let time = 0, clock = 0, hurry = 0, near = 0;
const pointer = { x: 0, y: 0 };

export const monkeys: Figure = {
  glsl,
  build: layMiddle,
  joints,
  camera: { yaw: 0, pitch: 0, at: [0, 0, 0], fit: FIT, lean: 0 },
  sides: { dots: 316000, build: laySides },
  aside: new Float32Array(MAX_PARTS),
  far: 450,
  thin: THIN,
  grain: 0.005,
  live(m) {
    // Every visit starts with the first monkey.
    if (m.since <= m.dt) time = 0;
    hurry += (Number(m.pressed) - hurry) * (1 - Math.exp(-m.dt * 4));
    const step = m.dt * (1 + HURRY * hurry);
    time = m.still ? STILL : time + step;
    clock += step;
    near += (Number(m.pointer !== null) - near) * (1 - Math.exp(-m.dt * 5));
    if (m.pointer) Object.assign(pointer, m.pointer);
    tell(joints, { time, clock, pointer, near });
  },
};
