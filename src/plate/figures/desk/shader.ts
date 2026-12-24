import { DUST, LIMB } from './parts';
import { ROWS } from './pieces';

/** What every shader needs that draws things made of pieces: where a piece is, and the dots that have some sums of their own. */
export const PIECES = /* glsl */ `
layout(std140) uniform Numbers { vec4 u_numbers[${ROWS * 2}]; };
vec4 row(int i) { return u_numbers[past ? i + ${ROWS} : i]; }
float number(int first, int i) { vec4 four = row(first + i / 4); return four[i % 4]; }
/** Where a place on a piece is, and which way it faces. */
vec3 carry(int k, vec3 p) { vec4 q = vec4(p, 1.); return vec3(dot(row(k), q), dot(row(k + 1), q), dot(row(k + 2), q)); }
vec3 spin(int k, vec3 n) { return normalize(vec3(dot(row(k).xyz, n), dot(row(k + 1).xyz, n), dot(row(k + 2).xyz, n))); }

/** Dust floats in both margins. live: x how far the page has been scrolled, y half the width of the column of text, z half the width of the page. */
Mark dust(vec3 p, float a, float t) {
  float x = sign(p.x) * mix(live.y, live.z, abs(p.x));
  float y = mod(p.y + 1.15 + live.x * (.08 + .16 * a) + t * .006, 2.3) - 1.15;
  float glow = part() == ${DUST} ? .6 + .3 * sin(t * (.5 + a) + a * 40.) : 0.;
  return Mark(vec3(x, y, -.2), -1., glow, 0.);
}

/** An arm or a leg, or the hand or foot at the end of it. */
Mark limb(int k, vec3 p, float weight, float accent) {
  vec4 from = row(k), bend = row(k + 1), to = row(k + 2);
  vec3 q = to.xyz + vec3(turn(to.w) * p.xy, p.z) * from.w;
  if (part() == ${LIMB}) {
    q = mix(mix(from.xyz, bend.xyz, p.x), mix(bend.xyz, to.xyz, p.x), p.x);
    vec2 along = normalize(mix(bend.xy - from.xy, to.xy - bend.xy, p.x) + 1e-5);
    q.xy += vec2(-along.y, along.x) * p.y * from.w;
  }
  // Less than nothing when it's gone, or it would still hide what is behind it.
  return Mark(q, -1., bend.w > .02 ? weight * bend.w : -.02, accent);
}

/** Where the round corner of a box bends away from you: exactly where it faces neither towards you nor away from you. */
vec2 rim(int k, vec2 p, float round) {
  mat3 turned = transpose(mat3(row(k).xyz, row(k + 1).xyz, row(k + 2).xyz));
  vec3 eye = toEye(carry(k, vec3(0.))) * turned;
  vec2 away = normalize(vec2(-eye.y, eye.x) + 1e-5) * sign(round);
  return sign(away) * p + away * abs(round);
}

/** An eye of an agent, on its left or right side. */
vec2 eye(int k, vec2 p, float side) {
  vec4 face = row(k + 4);
  return vec2(side * .02 + face.x * .0075, .004 + face.y * .005 + p.y * face.z) + vec2(p.x, 0.);
}
/** Its mouth. Closed it's a smile, and open it's a smile with something to say. */
vec2 mouth(int k, vec2 p) {
  vec4 face = row(k + 4);
  float wide = .0088, dip = 1. - p.x * p.x;
  return vec2(p.x * wide + face.x * .0075, -.0125 + face.y * .005 - .0042 * dip - p.y * dip * .0145 * face.w);
}

/** What faces away from you is out of sight. An edge belongs to two faces, n and one end of the piece, and one of them is enough. */
float inSight(int k, vec3 q, vec3 n, float end) {
  bool side = dot(n, n) > .1;
  if (!side && abs(end) <= .5) return 1.;
  vec3 eye = toEye(q);
  float flank = side ? dot(spin(k, n), eye) : -1.;
  return smoothstep(0., .08, max(flank, abs(end) > .5 ? end * dot(spin(k, vec3(0., 0., 1.)), eye) : -1.));
}
`;
