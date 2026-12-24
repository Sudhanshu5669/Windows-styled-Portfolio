import type { Figure } from '../../figure';
import { clamp } from '../../maths';
import type { Stipple } from '../../stipple';
import { DUST, SPARE } from '../desk/parts';
import { Frame, numbers, Pen } from '../desk/pieces';
import { ARRIVED } from '../desk/thing';
import { LIGHTS, shapesShader } from './shader';
import { isHeld, SHAPES } from './shapes';

// What stands in the margins of the projects page: every project as a shape. Point at a project, and its shape lights up
// and gets going.

/** Which margin (-1 left, 1 right) and how high, from -1 at the bottom to 1 at the top. In the order of names.ts. */
const SEATS: readonly (readonly [side: number, height: number])[] = [[-1, 0.4], [1, 0.57], [1, -0.11], [-1, -0.42], [1, -0.66]];
/** Below this a margin is narrow. All of this is in halves of the window's height. */
const NARROW = 0.72;
/** What they leave free next to the text, and at the edge of the window, where all dots fade out. */
const INSIDE = 0.02, OUTSIDE = 0.08;
const GRAIN = 0.0021;
const seats = SEATS.map(() => new Frame()), lights = SEATS.map(() => 0);

function build(s: Stipple): void {
  SHAPES.forEach((shape, i) => shape.draw(new Pen(s, SEATS[i][0] * 1.2, SEATS[i][1])));

  // A little dust, and everyone who is not needed. They wait there, invisible.
  const dust = Math.min(s.left, 56);
  for (let i = 0; s.left; i++) {
    s.dot(i < dust ? DUST : SPARE, [(i % 2 ? 1 : -1) * s.between(0.02, 1), s.between(-1, 1), 0], { a: s.rand() });
  }
}

const glsl = /* glsl */ `
${shapesShader(GRAIN)}
float light(vec3 at, vec3 way) { return shade(way); }

Mark place(float t) {
  // The pointer may push them around a little, but not so far that you can't tell what they are.
  loose = .1;
  if (part() == ${DUST} || part() == ${SPARE}) return dust(rest(), a_rest.w, t);
  return shape(t);
}
`;

let passed = 0;

export const projects: Figure = {
  glsl,
  build,
  joints: numbers,
  everywhere: true,
  grain: GRAIN,
  thin: 0.012,
  room: 24,
  camera: { yaw: 0, pitch: 0, at: [0, 0, 0], fit: [0.01, 1] },
  live({ time, since, dt, scrolled, column, half, pointer, still, project }, out) {
    out[0] = scrolled;
    out[1] = column;
    out[2] = half;
    // The page tugs at them on its way past, and then they float back.
    passed += (scrolled - passed) * (1 - Math.exp(-dt * 3));
    const tug = Math.tanh((scrolled - passed) * 0.8), margin = Math.max(half - column, 0);
    lights.forEach((light, i) => { lights[i] += ((isHeld(i) ? 1 : 0) - light) * (1 - Math.exp(-dt * 8)); });
    numbers[LIGHTS * 4 + SHAPES.length] = Math.max(...lights);
    SHAPES.forEach((shape, i) => {
      const [side, height] = SEATS[i];
      numbers[LIGHTS * 4 + i] = lights[i];
      const size = clamp((margin - INSIDE - OUTSIDE) / shape.wide, 0.05, 1.2) * (0.94 + 0.06 * lights[i]);
      const x = side * (column + (margin + INSIDE - OUTSIDE) / 2), y = height + 0.16 * tug + 0.008 * Math.sin(time * 0.6 + i * 1.7);
      // They are off to the side, so they turn towards you a little.
      seats[i].put(x, y, 0, size, -side * 0.22);
      shape.pose({
        seat: seats[i], size, time, since, tug, scrolled, pointer, still, project, narrow: margin < NARROW, lit: lights[i], busy: lights[i], sway: 1,
        // Nothing gets going before all of its dots are there.
        dt: since < ARRIVED ? 0 : dt,
      });
    });
  },
};
