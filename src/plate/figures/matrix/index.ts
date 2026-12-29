import type { Figure } from '../../figure';
import { clamp } from '../../maths';
import { MAX_PARTS } from '../../shaders';
import { FIT } from '../closing';
import { orbit, pace, when } from './camera';
import { HOME, HOUSES, LETTER, packColumns, WIDE } from './city';
import { LEAPS } from './course';
import { layMiddle, laySides } from './layout';
import { glsl, JOINTS } from './shader';
import { NUMBERS, tell } from './story';
import { packSymbols, packTexts } from './symbols';

// The Matrix: it rains symbols, and behind them there is a city. Everybody falls the first time.

/** How slowly time goes by for somebody who presses on the drawing, and how far around them that takes the camera. */
const HOLD = 0.06, AROUND = 0.75;
/** The moment to look at for whoever prefers it without motion: in the middle of the second jump, seen from the side. */
const STILL = LEAPS + 0.33;

/** Where the sign of each house begins, how many letters it has, what else is on the roof, and a number nobody needs. */
const signs = HOUSES.flatMap(({ wide, name }, i) => [i === HOME ? wide * WIDE - name.length * LETTER - 0.3 : (wide * WIDE - name.length * LETTER) / 2, name.length, 1 + ((i * 2 + 1) % 3), 0]);
const lists = [packSymbols(), packTexts(), packColumns()];
const changing = NUMBERS * 4 + JOINTS * 4 + HOUSES.length * 4, half = changing + signs.length + lists.reduce((sum, { length }) => sum + length, 0);
/** What the shader has to know: first what changes, and then the signs and all symbols. The engine keeps the frame before in the second half. */
const joints = new Float32Array(half * 2);
for (const from of [0, half]) {
  joints.set(signs, from + changing);
  let at = from + changing + signs.length;
  for (const list of lists) {
    new Uint32Array(joints.buffer).set(list, at);
    at += list.length;
  }
}

let time = 0, held = 0, turned = 0, near = 0, grabbed: number | null = null;
const pointer = { x: 0, y: 0 };

export const matrix: Figure = {
  glsl,
  build: layMiddle,
  joints,
  camera: { yaw: 0, pitch: 0, at: [0, 0, 0], fit: FIT, lean: 0 },
  sides: { dots: 154000, build: laySides },
  aside: new Float32Array(MAX_PARTS),
  accent: { light: [0, 0.56, 0.22], dark: [0.16, 1, 0.4] },
  thin: 0.02,
  live(m) {
    // Every visit starts with the rain.
    if (m.since <= m.dt) time = 0;
    if (m.pointer) Object.assign(pointer, m.pointer);
    if (!m.pressed) grabbed = null;
    else grabbed ??= pointer.x;
    // Whoever holds on to it stops the time, and can turn all of it around.
    const soft = 1 - Math.exp(-m.dt * 5), { t } = when(time);
    held += (Number(m.pressed) - held) * (1 - Math.exp(-m.dt * 8));
    const goal = grabbed === null ? 0 : clamp(AROUND * (1 - orbit(t)) + (pointer.x - grabbed) * 0.5, -1, 1 - orbit(t));
    turned += (goal - turned) * soft * 0.6;
    time = m.still ? STILL : time + m.dt * pace(t) * (1 + (HOLD - 1) * held);
    near += (Number(m.pointer !== null) - near) * soft;
    tell(joints, { time, held, turned, pointer, near, half: m.half, still: m.still });
  },
};
