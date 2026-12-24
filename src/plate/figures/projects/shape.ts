import type { Moment } from '../../figure';
import type { Pen } from '../desk/pieces';
import type { Now } from '../desk/thing';

/** What the shape of a project gets to know on every frame. */
export interface Held extends Now {
  /** How much of the accent colour it has, from 0 to 1. */
  lit: number;
  /** From 0 to 1 as well, and 1 while somebody points at its project. Then it really gets going. */
  busy: number;
  /** How far it may turn. In the cave that isn't much, or you couldn't tell what its shadow is. */
  sway: number;
  /** For visitors who prefer reduced motion: there is only going to be this one picture. */
  still: boolean;
  /** See figure.ts. */
  project: Moment['project'];
}

/** What stands for a project. Everything it's made of has its rows in one stretch (see pieces.ts). */
export interface Shape {
  /** The first of its rows, and the one after its last. */
  rows: readonly [from: number, to: number];
  /** How much room it needs from side to side. */
  wide: number;
  /** How large it is when it's held up to the fire in the cave. */
  close: number;
  draw(pen: Pen): void;
  pose(now: Held): void;
  /** GLSL for its own kinds of dots. See shader.ts for what it can use. */
  glsl: string;
  /** GLSL for its shadow in the cave: makes `dark` larger where something is in the way of the light. See cave.ts. */
  shadow: string;
  /** Up to 80 numbers for that, which it can change on every frame (read as `u_data`). */
  data?: Float32Array;
}

/** Something that overshoots a little on its way, and then settles. */
export class Spring {
  private speed = 0;

  constructor(public value: number, private readonly stiff = 130, private readonly drag = 13) {}

  /** `atOnce` is for pictures that don't move. */
  pull(goal: number, dt: number, atOnce = false): number {
    if (atOnce) this.value = goal;
    // In small steps, or it would never settle when a frame takes long.
    for (let left = dt; left > 0; left -= 1 / 120) {
      const step = Math.min(left, 1 / 120);
      this.speed += ((goal - this.value) * this.stiff - this.speed * this.drag) * step;
      this.value += this.speed * step;
    }
    return this.value;
  }
}
