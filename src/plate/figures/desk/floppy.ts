import { mix, smooth } from '../../maths';
import type { DotOptions, Vec3 } from '../../stipple';
import { ADVANCE } from '../monitor/font';
import { DISK, LIT, PLAIN, SHADED } from './parts';
import { GAP, Piece, type Pen } from './pieces';
import type { Now, Thing } from './thing';

// Three and a half inches of the nineties. Every now and then its shutter slides open, and you can see the disk turn.

const WIDE = 0.37, HIGH = 0.39, DEEP = 0.017, CUT = 0.03, FRONT = DEEP / 2;
const w = WIDE / 2, h = HIGH / 2;
const LABEL = { wide: 0.29, high: 0.185, y: -0.088 };
/** The metal shutter, and the window in it. When it slides open, the window is over the slot that shows the disk. */
const SHUTTER = { wide: 0.185, high: 0.122, y: 0.128 }, WINDOW = { x: 0.052, wide: 0.042, high: 0.09 };
const SLOT = 0.026, CLOSED = 0.049;

const body = new Piece(), shutter = new Piece();

function draw(pen: Pen): void {
  const { row } = body;
  // Straight edges, and a corner that is cut off so that it only fits one way.
  const corners: [number, number][] = [[-w, h], [w - CUT, h], [w, h - CUT], [w, -h], [-w, -h], [-w, h]];
  for (let i = 1; i < corners.length; i++) {
    const [ax, ay] = corners[i - 1], [bx, by] = corners[i], long = Math.hypot(bx - ax, by - ay);
    const n: Vec3 = [(ay - by) / long, (bx - ax) / long, 0];
    pen.path(PLAIN, [[ax, ay, FRONT], [bx, by, FRONT]], { order: row, n, b: 1 });
    pen.path(PLAIN, [[ax, ay, -FRONT], [bx, by, -FRONT]], { order: row, n, b: -1 }, GAP * 1.6);
    pen.path(PLAIN, [[bx, by, FRONT], [bx, by, -FRONT]], { order: row, n, b: 0 });
    pen.path(SHADED, [[ax, ay, 0], [bx, by, 0]], { order: row, n, tone: 0.5 }, 0.0075);
  }
  pen.cover(row, WIDE, HIGH, 0.04, FRONT - 0.012);

  const front: DotOptions = { order: row, b: 1 };
  const frame = (x: number, y: number, wide: number, high: number, z: number, o: DotOptions) => {
    const l = x - wide / 2, r = x + wide / 2, b = y - high / 2, t = y + high / 2;
    pen.path(PLAIN, [[l, t, z], [r, t, z], [r, b, z], [l, b, z], [l, t, z]], o);
  };
  const rule = (part: number, half: number, y: number, o: DotOptions, gap?: number) => {
    pen.path(part, [[-half, y, FRONT], [half, y, FRONT]], o, gap);
  };

  // The plastic is dark, so the label and the shutter stand out.
  const { wide, high, y: middle } = LABEL, edge = 0.006;
  pen.fill(SHADED, WIDE, HIGH, FRONT, 0.012, { order: row, n: [0, 0, 1], tone: 0.75 }, (x, y) => {
    if (Math.abs(x) > w - edge || Math.abs(y) > h - edge || x + y > w + h - CUT - edge) return false;
    const label = Math.abs(x) < wide / 2 + edge && Math.abs(y - middle) < high / 2 + edge;
    return !label && !(Math.abs(x + 0.02) < 0.15 && Math.abs(y - SHUTTER.y) < SHUTTER.high / 2 + 0.003);
  });
  frame(0, middle, wide, high, FRONT, front);
  for (const y of [0.0795, 0.0752]) rule(LIT, wide / 2 - 0.008, middle + y, front);
  for (const y of [0.012, -0.036, -0.076]) rule(PLAIN, wide / 2 - 0.018, middle + y, { ...front, tone: 0.42 }, 0.0072);
  const write = (words: string, y: number, size: number) => {
    pen.text(PLAIN, words, (-(words.length * ADVANCE - 1) * size) / 2, middle + y, FRONT, size, front);
  };
  write('the 90s', 0.043, 0.0056);
  write('backup', -0.006, 0.0042);

  // The disk, as far as you ever get to see it, and the groove that the shutter slides in.
  for (let ring = 0; ring < 6; ring++) {
    const y = SHUTTER.y - WINDOW.high / 2 + 0.01 + ring * 0.0145;
    pen.line(DISK, t => [SLOT + (t - 0.5) * WINDOW.wide, y + 0.003 * Math.sin(t * Math.PI), FRONT], front);
  }
  const groove = SHUTTER.y - SHUTTER.high / 2 - 0.003;
  pen.path(PLAIN, [[-0.17, groove, FRONT], [0.13, groove, FRONT], [0.13, h, FRONT]], { ...front, tone: 0.6 }, GAP * 1.4);

  const top: DotOptions = { order: shutter.row, b: 1 }, up = 0.012;
  frame(0, 0, SHUTTER.wide, SHUTTER.high, up, top);
  frame(WINDOW.x, 0, WINDOW.wide, WINDOW.high, up, top);
  pen.path(PLAIN, [[-0.075, 0.045, up], [-0.075, -0.045, up]], { ...top, tone: 0.5 }, GAP * 1.5);
}

function pose({ seat, time, tug }: Now): void {
  const into = time % 7.5, open = smooth(3.2, 3.6, into) * (1 - smooth(5.9, 6.2, into));
  const x = mix(CLOSED, SLOT - WINDOW.x, open);
  // It swings to and fro, and the page can give it a spin.
  const yaw = 0.5 * Math.sin(time * 0.45) + tug * 2.4;
  body.put(0, 0, 0, 1, yaw, 0.1 * Math.sin(time * 0.33), -0.09 + 0.05 * Math.sin(time * 0.27)).inside(seat).look(1, x + WINDOW.x);
  shutter.put(x, SHUTTER.y, FRONT).inside(body).look(1);
}

export const floppy: Thing = { wide: [0.44, 0.44], draw, pose };
export const FLOPPY = { window: WINDOW.wide };
