import type { Stipple, Vec3 } from '../stipple';

// The five Platonic solids, worked out from their corners alone.

const PHI = (1 + Math.sqrt(5)) / 2;

const signs = (v: Vec3): Vec3[] => {
  const out: Vec3[] = [];
  for (let i = 0; i < 8; i++) {
    const s: Vec3 = [i & 1 ? -v[0] : v[0], i & 2 ? -v[1] : v[1], i & 4 ? -v[2] : v[2]];
    if (!out.some(o => o[0] === s[0] && o[1] === s[1] && o[2] === s[2])) out.push(s);
  }
  return out;
};
const turns = (v: Vec3): Vec3[] =>
  [v, [v[1], v[2], v[0]] as Vec3, [v[2], v[0], v[1]] as Vec3].flatMap(signs);

const CORNERS: Vec3[][] = [
  signs([1, 1, 1]), // cube
  turns([1, 0, 0]), // octahedron
  turns([0, 1, PHI]), // icosahedron
  [...signs([1, 1, 1]), ...turns([0, 1 / PHI, PHI])], // dodecahedron
  [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], // tetrahedron
];
export const SOLIDS = CORNERS.length;

export interface Solid {
  corners: Vec3[];
  edges: [Vec3, Vec3][];
  /** Unit normal of each face, and its distance from the centre. */
  faces: { n: Vec3; d: number }[];
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0],
];
const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** Solid number `i`, scaled so its corners sit `radius` from the centre. */
export function solid(i: number, radius: number): Solid {
  const corners = CORNERS[i % SOLIDS].map((v): Vec3 => {
    const k = radius / Math.hypot(v[0], v[1], v[2]);
    return [v[0] * k, v[1] * k, v[2] * k];
  });

  // Edges join nearest neighbours.
  let shortest = Infinity;
  const pairs: [Vec3, Vec3, number][] = [];
  for (let a = 0; a < corners.length; a++) {
    for (let b = a + 1; b < corners.length; b++) {
      const d = sub(corners[a], corners[b]);
      const l = Math.hypot(d[0], d[1], d[2]);
      shortest = Math.min(shortest, l);
      pairs.push([corners[a], corners[b], l]);
    }
  }
  const edges = pairs.filter(p => p[2] < shortest * 1.01).map(([a, b]): [Vec3, Vec3] => [a, b]);

  // A face is any plane through three corners with every other corner behind it.
  const faces: Solid['faces'] = [];
  for (let a = 0; a < corners.length; a++) {
    for (let b = a + 1; b < corners.length; b++) {
      for (let c = b + 1; c < corners.length; c++) {
        let n = cross(sub(corners[b], corners[a]), sub(corners[c], corners[a]));
        const l = Math.hypot(n[0], n[1], n[2]);
        if (l < 1e-9) continue;
        n = [n[0] / l, n[1] / l, n[2] / l];
        let d = dot(n, corners[a]);
        if (d < 0) { n = [-n[0], -n[1], -n[2]]; d = -d; }
        if (d < 1e-6 || corners.some(k => dot(n, k) > d + 1e-6)) continue;
        if (!faces.some(f => dot(f.n, n) > 0.9999)) faces.push({ n, d });
      }
    }
  }
  return { corners, edges, faces };
}

/** Scatters `dots` evenly over the faces of a solid. */
export function cover(
  s: Stipple,
  faces: Solid['faces'],
  radius: number,
  dots: number,
  put: (p: Vec3, n: Vec3) => void,
): void {
  const each = Math.floor(dots / faces.length);
  for (const { n, d } of faces) {
    // Fill the circle around the face and keep what lands inside.
    const reach = Math.sqrt(Math.max(0, radius * radius - d * d));
    const e1 = unit(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n)), e2 = cross(n, e1);
    for (let k = 0, i = 0; k < each; i++) {
      const [u, v] = s.even(i);
      const a = (u * 2 - 1) * reach, b = (v * 2 - 1) * reach;
      const p: Vec3 = [
        n[0] * d + e1[0] * a + e2[0] * b,
        n[1] * d + e1[1] * a + e2[1] * b,
        n[2] * d + e1[2] * a + e2[2] * b,
      ];
      if (faces.some(f => dot(f.n, p) > f.d + 1e-6)) continue;
      put(p, n);
      k++;
    }
  }
}
