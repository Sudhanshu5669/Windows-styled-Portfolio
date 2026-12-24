import { EYE, HAND, LIMB, LIT, MOUTH, RIM, SHADED } from '../desk/parts';
import { reserve } from '../desk/pieces';
import { PIECES } from '../desk/shader';
import { SHAPES } from './shapes';

/** How much of the accent colour every shape has right now, and then how far the ones without it step back. */
export const LIGHTS = reserve(Math.ceil((SHAPES.length + 1) / 4));

/**
 * `Mark shape(float t)` draws any dot that belongs to a shape. Whoever uses it has to say how bright it is somewhere:
 * `float light(vec3 at, vec3 way)`, for a surface that faces `way`. `grain` is the same as in the figure.
 */
export const shapesShader = (grain: number) => /* glsl */ `
const float GRAIN = ${grain};
${PIECES}
float light(vec3 at, vec3 way);

/** How much accent colour the shape has that this row belongs to. */
float litAt(int k) {
${SHAPES.map(({ rows: [from, to] }, i) => `  if (k >= ${from} && k < ${to}) return number(${LIGHTS}, ${i});`).join('\n')}
  return 0.;
}

Mark shape(float t) {
  vec3 p = rest(), n = a_norm.xyz;
  int kind = part(), k = int(a_info.w), piece = k;
  float a = a_rest.w, b = a_norm.w, weight = tone(), accent = 0., seen = 1., bright = -1., lit = litAt(k);
  float strong = 1. - .36 * number(${LIGHTS}, ${SHAPES.length}) * (1. - lit);
  if (kind == ${LIMB} || kind == ${HAND}) return limb(k, p, weight * strong, b * lit);
  if (kind == ${LIT} || (kind == ${SHADED} && a > .5)) accent = 1.;

  if (kind == ${RIM}) {
    p.xy = rim(k, p.xy, a);
    accent = b;
    b = 0.;
  } else if (kind == ${EYE}) {
    p.xy = eye(k, p.xy, a);
  } else if (kind == ${MOUTH}) {
    p.xy = mouth(k, p.xy);
  }
${SHAPES.map(({ glsl }) => glsl).join('\n')}

  float show = row(piece + 3).x;
  vec3 q = carry(piece, p);
  seen *= inSight(piece, q, n, b);
  // Less than nothing when it's gone, or it would still hide what is behind it.
  weight = seen * show > .004 ? weight * seen * show * strong : -.02;
  return Mark(q, kind == ${SHADED} ? light(q, spin(piece, n)) : bright, weight, accent * lit);
}
`;
