import type { Figure } from '../../figure';
import { mix } from '../../maths';
import { LONG } from '../../rig';
import type { Stipple } from '../../stipple';
import { LEE, LOOPS, POISE, rig, RIVER, step, tail } from './dance';
import { drawKrishna } from './dancer';
import { CLOTH, DHOTI, FACE, HAIR, RAYS, SKIN, SPRAY, TONGUE, WATER } from './parts';
import { drawKaliya, MOUTH } from './serpent';
import { move, settle } from './wind';

// Krishna dancing on Kaliya. The serpent had poisoned the river Yamuna, so Krishna, who was
// still a boy, jumped in, climbed up and danced on every head that would not bow. Then he
// let him go.
//
// Every stamp brings one more head down. The more of them have bowed, the calmer Kaliya and
// the river are.

/** How many heads he has. We only draw some of them. */
export const HEADS = 101;

/** Beats per second, and how much faster it goes for somebody who presses on the drawing. */
const TEMPO = 0.9;
const HURRY = 1.4;

let beat = POISE;
let hurry = 0;

/** How many heads have bowed so far. */
export const bowed = (): number => Math.min(HEADS, step(beat).stamps);

function build(s: Stipple): void {
  settle();
  drawKrishna(s);
  drawKaliya(s);

  // Light behind him.
  const rays = 40;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * 2 * Math.PI, end = i % 2 ? 0.6 : 0.48;
    s.line(RAYS, 0.028, t => [Math.cos(a) * mix(0.24, end, t), 0.42 + Math.sin(a) * mix(0.24, end, t), -0.55], t => ({ tone: 0.67 - 0.55 * t, a: t }));
  }

  // Spray goes up on the side where he stamps.
  const spray = s.share(0.025);
  for (let i = 0; i < spray; i++) {
    const side = i % 2 ? 1 : -1;
    s.dot(SPRAY, [side * s.between(0.55, 1.05), RIVER, s.between(0, 0.5)], { a: s.between(-1, 1), b: s.rand() });
  }

  // Foam where his body goes into the water.
  for (const loop of LOOPS) {
    for (const [x, , z] of [loop[1], loop[3]]) {
      for (const r of [0.1, 0.135]) s.line(WATER, 0.015, t => [x + r * Math.cos(t * 2 * Math.PI), RIVER, z + 0.7 * r * Math.sin(t * 2 * Math.PI)], { tone: 0.5 });
    }
  }
  // The river: rows of dots, so that the waves show up as bending lines.
  const rows = 28, each = s.left / rows;
  for (let r = 0; r < rows; r++) {
    const z = mix(-1.4, 0.95, r / (rows - 1)), shift = s.rand();
    const count = Math.round((r + 1) * each) - Math.round(r * each);
    for (let i = 0; i < count; i++) s.dot(WATER, [mix(-1.75, 1.75, (i + shift) / count), RIVER, z]);
  }
}

const glsl = /* glsl */ `
${rig.glsl}
const float RIVER = ${RIVER.toFixed(2)}, LEE = ${LEE.toFixed(1)};

// Rings run out from the middle, and it is rough where Kaliya thrashes about.
float swell(vec2 q, float t) {
  float rough = smoothstep(2.4, .7, abs(q.x));
  return .014 * sin(length(q / vec2(1., .62)) * 11. - t * 2.2)
    + rough * (.020 * sin(q.x * 4.3 + q.y * 3. + t * 1.1) + .016 * sin(q.x * 7.1 - q.y * 4.7 - t * 1.7));
}

Mark place(float t) {
  vec3 p = rest();
  if (part() == ${WATER}) {
    float calm = mix(1., .4, live.z), high = swell(p.xz, t);
    p.y += high * calm;
    // It fades out before it ends, and leaves room for the necks.
    float room = smoothstep(1.75, .9, length(p.xz / vec2(1., .72))) * smoothstep(.7, 1., length((p.xz + vec2(0., .1)) / vec2(.8, .5)));
    return Mark(p, -1., tone() > 0. ? tone() : room * (.28 + .72 * smoothstep(-.008, .026, high)), 0.);
  }
  if (part() == ${SPRAY}) {
    // Beats since the foot on this side came down.
    float since = p.x < 0. ? live.x : live.y;
    p += since * vec3(.4 * a_rest.w, .5 + .9 * a_norm.w - 1.5 * since, 0.);
    return Mark(p, -1., smoothstep(0., .08, since) * smoothstep(RIVER - .02, RIVER + .06, p.y) * (.35 + .5 * a_norm.w), 0.);
  }
  if (part() == ${RAYS}) return Mark(p, -1., tone() * (.75 + .25 * sin(t * 1.3 - a_rest.w * 7.)), 0.);

  if (part() == ${TONGUE}) {
    // It flicks out now and then.
    float flick = smoothstep(.1, .8, sin(t * 2.3 + order() * 2.4)), mouth = ${(MOUTH / LONG).toFixed(4)};
    p.y = mouth + (p.y - mouth) * flick;
  }
  // The pointer stirs the serpent and the river, but Krishna doesn't budge. His limbs come first.
  if (int(order()) < ${tail.id}) loose = 0.;
  vec3 n;
  float u = p.y * LONG;
  p = part() == ${CLOTH} ? drape(p, n) : hang(p, n);
  if (part() == ${DHOTI}) {
    // It ripples on the side that is out of the wind, but his knee holds it.
    vec3 way;
    float side = LEE * (p.x - along(int(order()), u, way).x), free = smoothstep(.1, .5, u) * smoothstep(0., .45, abs(u - 1.));
    p.x += LEE * smoothstep(-.02, .06, side) * free * (.013 + .015 * sin(u * 6. - t * 9.));
  }
  float accent = a_rest.w, weight = smoothstep(RIVER - .02, RIVER + .02, p.y);
  if (part() == ${CLOTH}) {
    // It may have turned its back on us, which is darker.
    float back = step(dot(n, toEye(p)), 0.), lit = shade(n * (1. - 2. * back)) * mix(1., .45, back);
    return Mark(p, tone() > .5 ? -1. : mix(lit * .8, lit + .3, u_dark), max(tone(), step(tone(), .5)) * weight, accent);
  }
  // Only the side we see.
  if (dot(n, n) > .5) weight *= smoothstep(-.05, .15, dot(n, toEye(p)));
  // His hair gets thinner towards the ends. For that dot, a says how near they are.
  if (part() == ${HAIR}) return Mark(p, 0., weight * (1. - mix(.5, .25, u_dark) * accent), 0.);
  if (tone() > .5) return Mark(p, -1., tone() * weight, accent);
  if (part() == ${FACE}) return Mark(p, -1., .14 * weight, accent);
  if (part() == ${SKIN}) weight *= mix(1., .6, u_dark);
  float lit = shade(n);
  return Mark(p, mix(lit, lit * mix(.45, 1., u_dark) + .3 * u_dark, accent), weight, accent);
}
`;

export const krishna: Figure = {
  glsl,
  build,
  joints: rig.joints,
  camera: { yaw: 0, pitch: 0.15, at: [0, -0.02, 0], fit: [1.05, 1.02] },
  beside: { fit: [2.1, 1], shift: [1.06, 0.05] },
  live(m, out) {
    hurry += (Number(m.pressed) - hurry) * (1 - Math.exp(-m.dt * 4));
    beat += m.dt * TEMPO * (1 + HURRY * hurry);
    const { foot, since, sinceOther } = step(beat), calm = bowed() / HEADS;
    out[0] = foot < 0 ? since : sinceOther;
    out[1] = foot < 0 ? sinceOther : since;
    out[2] = calm;
    move(m.dt, beat, m.time, calm);
  },
};
