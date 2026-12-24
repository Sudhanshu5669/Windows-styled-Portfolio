import { mix, smooth } from '../../maths';
import type { DotOptions, Vec3 } from '../../stipple';
import { burst, FACE, type Curve } from './marks';
import { EYE, HAND, LIMB, LIT, MOUTH, PLAIN } from './parts';
import { GAP, numbers, Piece, reserve, type Pen } from './pieces';

// One of the agents. Its icon is its body, with a face in the middle, and arms and legs that pop out of the sides.

/** The body: an icon with some depth. */
export const SIZE = 0.23, HALF = SIZE / 2;
const ROUND = 0.054, DEEP = 0.07, FRONT = DEEP / 2 + 0.001;
/** From the body down to the ground. */
export const LEG = 0.052;

/** Everything that one of them is made of. The shader finds the face right behind the body. */
export class Agent {
  readonly body = new Piece();
  readonly face = reserve(1);
  /** Left arm, right arm, left leg, right leg. Each has a start, a bend and an end. */
  readonly limbs = [0, 1, 2, 3].map(() => reserve(3));

  /** `large` is how much of the body the mark takes up, and `lit` ones have the accent colour. */
  constructor(private readonly mark: () => Curve[], private readonly large: number, private readonly lit: boolean) {}

  /** Draws it. `spot` is roughly where it will stand, and `long` is how much longer than usual its arms can get. */
  draw(pen: Pen, spot: Vec3, long = 1): void {
    const { body: { row }, limbs, mark, large, lit } = this, part = lit ? LIT : PLAIN;
    const at = ([x, y]: readonly [number, number, ...number[]]): Vec3 => [spot[0] + x, spot[1] + y, 0];
    pen.box(row, SIZE, SIZE, DEEP, ROUND, part);
    pen.cover(row, SIZE, SIZE, ROUND, DEEP / 2 - 0.014);
    pen.cover(row, SIZE, SIZE, ROUND, 0.004 - DEEP / 2, true);
    for (const curve of mark()) {
      pen.line(part, t => {
        const [x, y] = curve(t);
        return [x * large, y * large, FRONT];
      }, t => (Math.hypot(...curve(t)) < FACE ? null : { order: row, b: 1 }));
    }

    // Two eyes and a mouth. How far they are open is up to the shader.
    for (const side of [-1, 1]) {
      for (const [ring, dots] of [[0, 1], [0.36, 5], [0.7, 9], [1, 13]]) {
        for (let i = 0; i < dots; i++) {
          const angle = (i / dots) * 2 * Math.PI;
          const p: Vec3 = [0.0058 * ring * Math.sin(angle), 0.0098 * ring * Math.cos(angle), FRONT];
          pen.dot(EYE, p, { order: row, a: side, b: 1 }, at([side * 0.02, 0]));
        }
      }
    }
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < 4; j++) pen.dot(MOUTH, [i / 4 - 1, j / 3, FRONT], { order: row, b: 1 }, at([0, -0.02]));
    }

    const colour: DotOptions = { b: lit ? 1 : 0 };
    limbs.forEach((limb, i) => {
      const side = i % 2 ? 1 : -1, arm = i < 2, where = at([side * (arm ? HALF + 0.02 : 0.045), arm ? -0.05 : -HALF - 0.03]);
      for (const row of [-1, 0, 1]) {
        const dots = Math.round((arm ? 18 * long : 11) * pen.s.scale);
        // They stop at the wrist and at the ankle.
        for (let k = 0; k < dots; k++) pen.dot(LIMB, [((k + 0.5) / dots) * 0.86, row * 0.0036, 0], { ...colour, order: limb }, where);
      }
      // A hand is round and has a thumb. A foot is flat below, and longer towards the outside.
      const outline = (t: number): Vec3 => {
        const angle = t * 2 * Math.PI, x = Math.sin(angle), y = Math.cos(angle);
        if (arm) return [0.0145 * x * (1 + 0.12 * Math.cos(2 * angle)), 0.0145 * y, 0.004];
        return [side * 0.007 + 0.021 * x, Math.max(0.0125 * y, -0.006), 0.012];
      };
      pen.line(HAND, outline, { ...colour, order: limb }, GAP * 1.25);
      for (let k = 0; k < 5; k++) {
        const p: Vec3 = arm ? [0, 0, 0.003] : [side * 0.007 + (k - 2) * 0.007, 0.003, 0.011];
        if (!arm || k === 0) pen.dot(HAND, p, { ...colour, order: limb, tone: 0.02, hide: arm ? 0.027 : 0.018 }, where);
      }
    });
  }

  /** Where it looks (from -1 to 1), how far its eyes are open, and its mouth. */
  look(x: number, y: number, eyes: number, mouth: number): void {
    numbers.set([x, y, eyes, mouth], this.face * 4);
  }

  /** Tells the shader where an arm or a leg starts, bends and ends. It's gone until it has popped `out` a little. */
  move(limb: number, size: number, out: number, from: Vec3, bend: Vec3, to: Vec3, tilt = 0): void {
    numbers.set([...from, size, ...bend, smooth(0.02, 0.25, out), ...to, tilt], this.limbs[limb] * 4);
  }

  /**
   * An arm: how far from the body the hand is, how high, and how far out the elbow is then. `up` is 0 for an arm that hangs
   * down, and 1 for one that is raised. The body has to be in its place already.
   */
  arm(side: number, size: number, out: number, up: number, away: number, high: number, elbow: number): void {
    const { body } = this;
    // Everything starts out inside of the body.
    const pop = (inside: number, outside: number) => mix(inside, outside, out);
    this.move(
      side < 0 ? 0 : 1, size, out,
      body.find(side * (HALF - 0.002), -0.022, 0),
      body.find(side * pop(HALF * 0.9, HALF + elbow), pop(-0.022, mix(-0.04, -0.03, up)), 0.006),
      body.find(side * pop(HALF * 0.9, HALF + away), pop(-0.022, high), 0.012),
      side * mix(-0.4, 0.5, up),
    );
  }

  /** A leg, from the body to wherever the foot is. */
  leg(side: number, size: number, out: number, foot: Vec3): void {
    const hip = this.body.find(side * 0.043, -HALF + 0.004, 0);
    const knee: Vec3 = [(hip[0] + foot[0]) / 2 + side * 0.008 * size, (hip[1] + foot[1]) / 2, (hip[2] + foot[2]) / 2];
    this.move(side < 0 ? 2 : 3, size, out, hip, knee, foot);
  }
}

/** Claude, who is in more than one drawing. */
export const makeClaude = () => new Agent(burst, 0.093, true);
