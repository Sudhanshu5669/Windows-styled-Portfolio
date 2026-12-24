import type { Figure } from '../src/plate/figure';
import { RANGE, Stipple, STRIDE } from '../src/plate/stipple';

/** Every dot of a drawing that is made of pieces (see desk/pieces.ts), the way the graphics card gets it. */
export function dotsOf(figure: Figure, count = 16000) {
  const s = new Stipple(count, 7);
  figure.build(s);
  const view = new DataView(s.finish());
  return Array.from({ length: count }, (_, i) => {
    const at = i * STRIDE, place = (n: number) => (view.getInt16(at + n, true) / 32767) * RANGE;
    return { x: place(0), y: place(2), z: place(4), a: place(6) / RANGE, part: view.getUint8(at + 12), row: view.getUint8(at + 15) };
  });
}

/** Windows that are wide enough for margins, from a small laptop to a large screen. */
export const WINDOWS = [[1120, 800], [1280, 720], [1280, 800], [1440, 900], [1920, 1080], [2560, 1300]];

/** What the engine tells a figure about where its places turn up, for a camera that is turned like this. */
export const seenFrom = (yaw = 0, pitch = 0, at: readonly number[] = [0, 0, 0]) => (px: number, py: number, pz: number) => {
  const [x, y, z] = [px - at[0], py - at[1], pz - at[2]], [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  const zoom = 4.2 / (4.2 - (cp * (cy * z - sy * x) + sp * y));
  return { x: (cy * x + sy * z) * zoom, y: (cp * y - sp * (cy * z - sy * x)) * zoom, zoom };
};

/** How far to the side a place is that you see on the page. The eye is 4.2 away from it. */
export const seenAt = ([x, , z]: readonly number[]) => Math.abs(x) * (4.2 / (4.2 - z));
