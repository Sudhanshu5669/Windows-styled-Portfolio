// The marks of the three agents, in a square from -1 to 1. In the middle of each there is room for a face.

type Flat = readonly [x: number, y: number];
export type Curve = (t: number) => Flat;

/** Everything closer to the middle than this belongs to the face. */
export const FACE = 0.37;

const around = (radius: number, degrees: number): Flat => {
  const angle = (degrees * Math.PI) / 180;
  return [radius * Math.cos(angle), radius * Math.sin(angle)];
};
const turned = ([x, y]: Flat, degrees: number): Flat => {
  const [c, s] = around(1, degrees);
  return [x * c - y * s, x * s + y * c];
};
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** The way along some points, at the same pace everywhere. */
function track(points: readonly Flat[]): Curve {
  const walked = [0];
  for (let i = 1; i < points.length; i++) {
    walked.push(walked[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  return t => {
    const goal = t * walked[walked.length - 1];
    let i = 1;
    while (i < points.length - 1 && walked[i] < goal) i++;
    const u = (goal - walked[i - 1]) / (walked[i] - walked[i - 1] || 1), a = points[i - 1], b = points[i];
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  };
}

/** The same closed outline, moved out by the same distance everywhere. Its points go round to the right. */
function wider(points: readonly Flat[], by: number): Flat[] {
  const n = points.length;
  const heading = (a: Flat, b: Flat): Flat => {
    const x = b[0] - a[0], y = b[1] - a[1], long = Math.hypot(x, y) || 1;
    return [-y / long, x / long];
  };
  const moved = points.map((p, i): Flat => {
    const before = heading(points[(i + n - 1) % n], p), after = heading(p, points[(i + 1) % n]);
    const k = by / (1 + before[0] * after[0] + before[1] * after[1]);
    return [p[0] + (before[0] + after[0]) * k, p[1] + (before[1] + after[1]) * k];
  });
  return [...moved, moved[0]];
}

/** ChatGPT's knot: six loops, each like the last one but turned. Every line of it is two rows of dots. */
export function knot(): Curve[] {
  const half = 0.034;
  // The hole in one of the loops: a bow, and then the straight edges of the loops that cross it.
  const middle: Flat = [0.105, -0.495];
  const hole: Flat[] = [
    ...range(14).map((i): Flat => {
      const [x, y] = around(0.374, -i * 10);
      return [middle[0] + x, middle[1] + y];
    }),
    [0.275, -0.546], [0.308, -0.489], [0.308, 0.0725], [0.477, -0.025],
  ];
  return range(6).flatMap(i => {
    const bow = range(25).map((k): Flat => {
      const [x, y] = around(0.5 - half, (k / 24 - 0.5) * 122);
      return turned([0.5157 + x, y], 42 + 60 * i);
    });
    return [track(bow), track(wider(hole.map(p => turned(p, 60 * i)), half))];
  });
}

/** The rays of Claude's burst: which way they point, and how long they are. */
const RAYS = [
  [8, 1], [48, 1.03], [79, 0.99], [115, 1.1], [145, 1.02], [178, 1],
  [212, 0.95], [235, 0.99], [266, 1], [302, 0.99], [317, 1.03], [345, 1.02],
];

/** Every ray is three rows of dots, and the one in the middle is a little longer. */
export function burst(): Curve[] {
  return RAYS.flatMap(([degrees, long]) => [-1, 0, 1].map((row): Curve => t => {
    const from = 0.47 - Math.abs(row) * 0.01, to = long * 0.95 - Math.abs(row) * 0.05;
    return turned([from + (to - from) * t, row * (0.042 + 0.012 * t)], degrees);
  }));
}

/** Gemini's star: what is left of a square when you cut a quarter of a circle out of every corner. */
export function star(): Curve[] {
  const bow = (radius: number, quarter: number, most: number): Curve => t => {
    const [x, y] = around(radius, 180 + 45 + (t - 0.5) * most);
    return turned([1 + x, 1 + y], quarter * 90);
  };
  return range(4).flatMap(i => [
    bow(1.03, i, 86), bow(1.095, i, 70),
    (t): Flat => turned([0.45 + 0.5 * t, 0], i * 90),
  ]);
}
