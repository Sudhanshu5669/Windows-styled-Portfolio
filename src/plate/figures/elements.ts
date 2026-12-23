import type { Figure } from '../figure';
import type { Stipple, Vec3 } from '../stipple';
import { cover, solid } from './solids';

// The five solids. Plato thought everything is made of them: earth, air, water
// and fire, and one for the heavens. When the text needs the middle of the
// projects page, the dots of the drawing go and stand in the margins as these.

const FACE = 0;
const EDGE = 1;
const DUST = 2;
const SPARE = 3;

/** The size they are stored at. */
const RADIUS = 0.2;

/** Which margin (-1 left, 1 right) and how high, from -1 at the bottom to 1 at the top. */
const SEATS: [side: number, height: number][] = [
  [-1, 0.42], // cube
  [1, 0.6], // octahedron
  [1, -0.04], // icosahedron
  [-1, -0.38], // dodecahedron
  [1, -0.64], // tetrahedron
];

/** Which one the visitor is pointing at. */
let held = -1;
export const hold = (index: number) => { held = index; };

function build(s: Stipple): void {
  SEATS.forEach(([side, height], order) => {
    const { edges, faces } = solid(order, RADIUS);
    // Stored roughly where they will stand, so the dots do not have to cross on the way.
    const put = (p: Vec3): Vec3 => [p[0] + side * 2, p[1] + height, p[2]];
    for (const [a, b] of edges) {
      s.line(EDGE, 0.0092, t => put([
        (a[0] + (b[0] - a[0]) * t) * 1.03, (a[1] + (b[1] - a[1]) * t) * 1.03, (a[2] + (b[2] - a[2]) * t) * 1.03,
      ]), { order });
    }
    cover(s, faces, RADIUS, s.share(0.065), (p, n) => s.dot(FACE, put(p), { n, hide: 0.022, order }));
  });

  // A little dust, and everyone who is not needed. They wait there, invisible.
  const dust = s.share(0.02);
  while (s.left) {
    const side = s.left % 2 ? 1 : -1;
    s.dot(s.left > dust ? SPARE : DUST, [side * s.between(0.02, 1), s.between(-1, 1), 0], { a: s.rand() });
  }
}

const glsl = /* glsl */ `
mat3 spin(float a, float b) {
  return mat3(cos(a), 0., -sin(a), 0., 1., 0., sin(a), 0., cos(a))
       * mat3(1., 0., 0., 0., cos(b), sin(b), 0., -sin(b), cos(b));
}

// live: x how far the page has been scrolled, y half the width of the column of text,
// z half the width of the page. u_data: xy where a solid is, z its size, w 1 if it is held up.
Mark place(float t) {
  vec3 p = rest();

  if (part() == ${DUST} || part() == ${SPARE}) {
    float x = sign(p.x) * mix(live.y, live.z, abs(p.x));
    float y = mod(p.y + 1.15 + live.x * (.08 + .16 * a_rest.w) + t * .006, 2.3) - 1.15;
    float glow = part() == ${DUST} ? .34 + .22 * sin(t * (.5 + a_rest.w) + a_rest.w * 40.) : 0.;
    return Mark(vec3(x, y, 0.), -1., glow, 0.);
  }

  // Scrolling turns them, like wheels.
  float k = order();
  vec4 now = u_data[int(k)];
  vec3 stored = vec3(sign(p.x) * 2., SEATS[int(k)], 0.);
  mat3 m = spin(t * .15 + k * 1.3 + live.x * .4, .42 + .22 * sin(t * .13 + k));
  vec3 q = vec3(now.xy, 0.) + m * (p - stored) * now.z / ${RADIUS.toFixed(2)};
  if (part() == ${EDGE}) return Mark(q, -1., mix(.62, 1., now.w), now.w);
  vec3 face = m * a_norm.xyz;
  return Mark(q, shade(face), .8 * smoothstep(-.12, .06, (u_cam * face).z), now.w);
}
`;

const data = new Float32Array(SEATS.length * 4);
let passed = 0;

export const elements: Figure = {
  glsl: `const float SEATS[${SEATS.length}] = float[](${SEATS.map(([, height]) => height.toFixed(2)).join(', ')});\n${glsl}`,
  build,
  data,
  everywhere: true,
  camera: { yaw: 0, pitch: 0, at: [0, 0, 0], fit: [0.01, 1] },
  live({ time, dt, scrolled, column, half }, out) {
    out[0] = scrolled;
    out[1] = column;
    out[2] = half;
    // The page tugs at them on its way past, and then they float back.
    passed += (scrolled - passed) * (1 - Math.exp(-dt * 3));
    const tug = 0.2 * Math.tanh((scrolled - passed) * 0.8);
    const margin = Math.max(half - column, 0);
    SEATS.forEach(([side, height], i) => {
      const lit = i === held ? 1 : 0;
      data[i * 4] = side * (column + margin * (0.5 + 0.1 * Math.sin(i * 2.4)));
      data[i * 4 + 1] = height + tug + 0.012 * Math.sin(time * 0.6 + i * 1.7);
      data[i * 4 + 2] = Math.min(0.23, margin * 0.31) * (1 + 0.15 * lit);
      data[i * 4 + 3] = lit;
    });
  },
};
