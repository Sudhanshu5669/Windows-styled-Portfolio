// The spring behind the drawings on this site, in two dimensions and in JavaScript. The numbers are the ones in
// src/plate/shaders.ts, where the graphics card does this for every dot.

export const DOTS = 700;

export interface Dot {
  x: number; y: number;
  vx: number; vy: number;
  /** When it begins to look for its place, so that they don't all leave at once. */
  late: number;
}

const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

/** One step for one dot. `since` is how many seconds ago the picture changed. */
export function step(dot: Dot, [x, y]: readonly [number, number], since: number, dt: number): void {
  const settle = smooth((since - dot.late * 0.5) / 0.95);
  const pull = 2.5 + (90 - 2.5) * settle * settle, drag = 2.4 + (17 - 2.4) * settle;
  const drift = (1 - settle) * 3.2 * 0.25;
  dot.vx += (-pull * (dot.x - x) - drag * dot.vx + drift * Math.sin(dot.y * 3.9 + dot.late * 6)) * dt;
  dot.vy += (-pull * (dot.y - y) - drag * dot.vy + drift * Math.cos(dot.x * 3.2 + dot.late * 9)) * dt;
  dot.x += dot.vx * dt;
  dot.y += dot.vy * dt;
}

type Place = readonly [number, number];
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Pictures between -1 and 1. Every dot has its own place in each of them. */
export const PICTURES: { name: string; places: readonly Place[] }[] = [
  {
    name: 'Sunflower',
    places: Array.from({ length: DOTS }, (_, i): Place => {
      const r = 0.92 * Math.sqrt((i + 0.5) / DOTS);
      return [r * Math.cos(i * GOLDEN), r * Math.sin(i * GOLDEN)];
    }),
  },
  {
    name: 'Yin and yang',
    places: Array.from({ length: DOTS }, (_, i): Place => {
      const share = (i + 0.5) / DOTS, t = share * Math.PI;
      // A third of the dots for the circle, a third for the curve in it, and the rest for the two eyes.
      if (i % 3 === 0) return [0.9 * Math.cos(2 * t), 0.9 * Math.sin(2 * t)];
      if (i % 3 === 1) {
        const upper = share < 0.5, a = share * 2 * Math.PI;
        return upper ? [0.45 * Math.sin(a), -0.45 - 0.45 * Math.cos(a)] : [0.45 * Math.sin(a), 0.45 + 0.45 * Math.cos(a)];
      }
      const r = 0.14 * Math.sqrt(share), eye = i % 2 ? -0.45 : 0.45;
      return [r * Math.cos(i * GOLDEN), eye + r * Math.sin(i * GOLDEN)];
    }),
  },
  {
    name: 'Waves',
    places: Array.from({ length: DOTS }, (_, i): Place => {
      const row = i % 10, x = Math.floor(i / 10) / (DOTS / 10 - 1);
      return [2 * x - 1, -0.72 + row * 0.16 + 0.07 * Math.sin(x * 11 + row * 0.8)];
    }),
  },
];

/** The same dots every time, spread out a bit. */
export const scattered = (): Dot[] =>
  Array.from({ length: DOTS }, (_, i) => {
    const random = (n: number) => { const s = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return s - Math.floor(s); };
    return { x: random(1) * 3 - 1.5, y: random(2) * 2 - 1, vx: 0, vy: 0, late: random(3) };
  });
