import type { Figure } from '../figure';
import type { Stipple } from '../stipple';
import { cover, solid } from './solids';

// Plato's cave. A solid turns in the firelight and we get its shadow. The
// shadow is not drawn: every dot on the wall looks back towards the fire and
// checks whether the solid is in the way, so on paper the shadow is ink and on
// slate it is a hole in the light.

const BODY = 0;
const EDGE = 1;
const WALL = 2;
const PRISONER = 3;

const RADIUS = 0.44;
export const MAX_FACES = 20;

/** Half-width of a seated figure, 0 at the bottom of the frame to 1 at the crown. */
function outline(h: number): number {
  const shoulders = h < 0.5 ? Math.sqrt(Math.max(0, 1 - (h / 0.5) ** 3)) * 0.98 : 0;
  const neck = h > 0.4 && h < 0.66 ? 0.2 : 0;
  const head = Math.abs(h - 0.78) < 0.22 ? Math.sqrt(1 - ((h - 0.78) / 0.22) ** 2) * 0.32 : 0;
  return Math.max(shoulders, neck, head);
}

function build(s: Stipple, index: number): void {
  const { edges, faces } = solid(index, RADIUS);

  // Edges, lifted a hair off the faces so the faces cannot hide them.
  for (const [a, b] of edges) {
    for (const lift of [1.03, 1.055]) {
      s.line(EDGE, 0.0088, t => [
        (a[0] + (b[0] - a[0]) * t) * lift, (a[1] + (b[1] - a[1]) * t) * lift, (a[2] + (b[2] - a[2]) * t) * lift,
      ]);
    }
  }

  cover(s, faces, RADIUS, s.share(0.17), (p, n) => s.dot(BODY, p, { n, hide: 0.05 }));

  // Three prisoners, seen from behind, who have only ever watched the wall.
  const seats: [x: number, y: number, size: number][] = [[-0.92, -0.98, 0.2], [-0.4, -1.04, 0.22], [0.13, -0.99, 0.19]];
  for (const [x, y, size] of seats) {
    const dots = s.share(0.043);
    // One outline (head, neck, shoulders) that turns out to be round.
    for (let k = 0, i = 0; k < dots; i++) {
      const [u, h] = s.even(i), x0 = u * 2 - 1, half = outline(h);
      if (Math.abs(x0) >= half) continue;
      const across = x0 / half, round = Math.sqrt(1 - across * across);
      s.dot(PRISONER, [x + x0 * size, y + h * size * 1.75, 0.4 + round * half * size * 0.5], {
        n: [across, 0.15 + 0.5 * h * (1 - round), round], hide: 0.045,
      });
      k++;
    }
  }

  // The wall: jittered rings give an even, hand-placed texture.
  const wall = s.left;
  for (let i = 0; i < wall; i++) {
    const r = Math.sqrt((i + 0.5) / wall), a = i * 2.399963;
    s.dot(WALL, [
      -0.24 + Math.cos(a) * r * 1.5 + s.between(-0.005, 0.005),
      0.02 + Math.sin(a) * r * 1.18 + s.between(-0.005, 0.005),
      -0.85 + 0.03 * Math.sin(a * 3 + r * 9),
    ], { a: r });
  }
}

const glsl = /* glsl */ `
// live.x is 1 beside a title. The solid then hangs in the free corner next to it, and the
// fire is further away, so that the shadow falls on the same spot of a lower wall.
vec3 home(float t) {
  return mix(vec3(.42, .10, .22), vec3(.66, .36, .22), live.x) + vec3(0., .03 * sin(t * .7), 0.);
}
vec3 fire(float t) {
  return mix(vec3(2.05, .86, 2.0), vec3(2.69, 1.55, 2.0), live.x) + .05 * vec3(sin(t * 5.1) + sin(t * 8.7), sin(t * 6.3 + 1.) + .6 * sin(t * 11.), 0.);
}

mat3 spin(float t) {
  float a = t * .21, b = .42 + .22 * sin(t * .17);
  return mat3(cos(a), 0., -sin(a), 0., 1., 0., sin(a), 0., cos(a))
       * mat3(1., 0., 0., 0., cos(b), sin(b), 0., -sin(b), cos(b));
}

// How far a ray from o along d travels inside the solid. Negative: it misses.
float inside(vec3 o, vec3 d) {
  float enter = 0., leave = 1.;
  for (int i = 0; i < ${MAX_FACES}; i++) {
    vec4 f = u_data[i];
    float along = dot(f.xyz, d), room = f.w - dot(f.xyz, o);
    if (along > 1e-5) leave = min(leave, room / along);
    else if (along < -1e-5) enter = max(enter, room / along);
    else if (room < 0.) return -1.;
  }
  return leave - enter;
}

Mark place(float t) {
  vec3 p = rest(), n = a_norm.xyz, flame = fire(t);
  mat3 m = spin(t);
  vec3 at = home(t);

  if (part() == ${WALL}) {
    p.y = mix(p.y, p.y * .70 - .30, live.x);
    vec3 o = transpose(m) * (p - at), d = transpose(m) * (flame - p);
    float dark = smoothstep(-.012, .03, inside(o, d));
    float r = a_rest.w, flicker = 1. + .05 * sin(t * 7.3) * sin(t * 4.1);
    // Paper: bare where lit, dotted towards the rim. Slate: lit where lit.
    float rim = smoothstep(.30, .80, r) * smoothstep(1., .82, r);
    float ink = mix(.07 + .40 * rim, .92, dark);
    float pool = smoothstep(1., .12, r) * flicker;
    float chalk = mix(.10 + .70 * pool, .0, dark);
    return Mark(p, -1., mix(ink, chalk, u_dark), 0.);
  }
  if (part() == ${PRISONER}) {
    // Dark shapes with one edge caught by the fire. On slate the light wraps further
    // round, or there would be nothing to see but the edge.
    float lit = smoothstep(mix(.72, -.7, u_dark), 1., dot(n, normalize(vec3(.95, .25, .12))));
    p.y += .004 * sin(t * .9 + floor(p.x * 2.) * 2.) * (p.y + 1.);
    float fade = smoothstep(-1.02, -.86, p.y);
    p.y += .10 * live.x;
    return Mark(p, lit, fade, 0.);
  }

  vec3 q = at + m * p;
  if (part() == ${EDGE}) return Mark(q, -1., .92, 1.);
  vec3 face = m * n;
  float lit = clamp(dot(face, normalize(flame - q)) * .85 + .12, 0., 1.);
  return Mark(q, lit, smoothstep(-.12, .06, (u_cam * face).z), 1.);
}
`;

/** The cave with solid number `index` in front of the fire. */
export function cave(index: number): Figure {
  const faces = new Float32Array(MAX_FACES * 4);
  solid(index, RADIUS).faces.forEach(({ n, d }, i) => faces.set([...n, d], i * 4));
  // Unused slots are planes so far away that they never cut anything.
  for (let i = 0; i < MAX_FACES; i++) if (faces[i * 4 + 3] === 0) faces[i * 4 + 3] = 1e3;
  return {
    glsl,
    data: faces,
    build: s => build(s, index),
    camera: { yaw: 0.1, pitch: 0.05, at: [-0.1, -0.06, 0], fit: [1.2, 1.02] },
    beside: { shift: [0.6, 0.02] },
    live: (m, out) => { out[0] = m.beside ? 1 : 0; },
  };
}
