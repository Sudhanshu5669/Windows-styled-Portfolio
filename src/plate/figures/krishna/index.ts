import type { Figure } from '../../figure';
import { mix } from '../../maths';
import { MAX_PARTS } from '../../shaders';
import { LONG, type Curve } from '../../rig';
import type { Stipple, Vec3 } from '../../stipple';
import { LEE } from '../../wind';
import { ASIDE, hoods, HOODS, loops, LOOPS, PITCH, POISE, rig, RIVER, step, tail } from './dance';
import { drawKrishna } from './dancer';
import { CLOTH, DHOTI, FACE, HAIR, RAYS, SKIN, SPRAY, TONGUE, WATER } from './parts';
import { drawKaliya, drawSides, MOUTH } from './serpent';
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
/** How far Kaliya's skin has slid along, in diamonds. */
let slid = 0;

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
  const spray = s.share(0.018);
  for (let i = 0; i < spray; i++) {
    const side = i % 2 ? 1 : -1;
    s.dot(SPRAY, [side * s.between(0.55, 1.05), RIVER, s.between(0, 0.5)], { a: s.between(-1, 1), b: s.rand() });
  }

  drawRiver(s, [0]);
}

function buildSides(s: Stipple): void {
  drawSides(s);
  LOOPS.forEach(({ x, thick }, i) => {
    s.aside = x;
    drawFoam(s, loops[i], thick);
  });
  HOODS.forEach(({ x, size }, i) => {
    s.aside = ASIDE[i];
    // The loop in front hides where the other necks begin.
    if (Math.abs(x) > 1.8) drawFoam(s, hoods[i], 0.05 * size);
  });
  drawRiver(s, [-1, 1, -2, 2, -3, 3]);
}

/** The line along which a limb goes into the water, on the side we see. */
function drawFoam(s: Stipple, limb: Curve, thick: number): void {
  const ends = limb.last - limb.first, neck = limb.id < loops[0].id;
  for (const [from, to] of neck ? [[0, 2]] : [[0, ends / 2], [ends, ends / 2]]) {
    // The middle of the limb, on its way up: where it is, and how much of its way is sideways and upwards.
    const steps = 40, way = Array.from({ length: steps + 1 }, (_, i) => {
      const u = mix(from, to, i / steps), e = (to - from) / steps;
      const [x, y, z] = rig.find(limb, 0, u, 0), a = rig.find(limb, 0, u - e, 0), b = rig.find(limb, 0, u + e, 0);
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [x, y, z, (b[0] - a[0]) / long, (b[1] - a[1]) / long];
    });
    /** Where the water is at an angle of `a` round the limb: 0 is on top of it and half a turn is underneath. */
    const at = (a: number): Vec3 | null => {
      const above = way.map(([, y, , along]) => y + thick * Math.cos(a) * Math.abs(along) - RIVER), i = above.findIndex(y => y > 0);
      if (i < 1) return null;
      const k = above[i] / (above[i] - above[i - 1]), [x, , z, along, up] = way[i].map((n, j) => mix(n, way[i - 1][j], k));
      return [x - (thick + 0.03) * Math.cos(a) * up * Math.sign(along), RIVER, z + (thick + 0.03) * Math.sin(a)];
    };
    let last = Math.PI;
    while (!at(last)) last -= 0.02;
    s.line(WATER, 0.0125, t => at(t * last)!, { tone: 0.7, order: limb.id });
  }
}

/** The river comes in pieces this wide, because every part of the drawing is seen from straight ahead. */
const PIECE = 2.1, PIECES = 3;
const MIDDLE = loops[loops.length - 1].id + 1 + PIECES;

/** Rows of dots, so that the waves show up as bending lines. In the middle, some of them would be under Kaliya. */
function drawRiver(s: Stipple, pieces: number[]): void {
  const rows = pieces.flatMap(piece => (
    Array.from({ length: 18 }, (_, r) => ({ piece, z: mix(-1.15, 0.95, r / 17) })).filter(({ z }) => piece || Math.abs(z + 0.1) > 0.4)
  ));
  const each = s.left / rows.length;
  rows.forEach(({ piece, z }, r) => {
    const count = Math.round((r + 1) * each) - Math.round(r * each), shift = s.rand();
    s.aside = piece * PIECE;
    for (let i = 0; i < count; i++) s.dot(WATER, [mix(-PIECE / 2, PIECE / 2, (i + shift) / count), RIVER, z], { order: MIDDLE + piece });
  });
  s.aside = 0;
}

/** How far to the side everything is, by its limb or its piece of the river. */
const aside = new Float32Array(MAX_PARTS);
hoods.forEach(({ id }, i) => { aside[id] = ASIDE[i]; });
LOOPS.forEach(({ x }, i) => { aside[loops[i].id] = x; });
for (let piece = -PIECES; piece <= PIECES; piece++) aside[MIDDLE + piece] = piece * PIECE;

const glsl = /* glsl */ `
${rig.glsl}
const float RIVER = ${RIVER.toFixed(2)}, LEE = ${LEE.toFixed(1)};
const float PITCH[${PITCH.length}] = float[](${PITCH.map(pitch => (pitch / LONG).toFixed(6)).join()});

// Rings run out from the middle, and it is rough where Kaliya thrashes about.
float swell(vec2 q, float t) {
  float rough = smoothstep(2.4, .7, abs(q.x));
  return .014 * sin(length(q / vec2(1., .62)) * 11. - t * 2.2)
    + rough * (.020 * sin(q.x * 4.3 + q.y * 3. + t * 1.1) + .016 * sin(q.x * 7.1 - q.y * 4.7 - t * 1.7));
}

Mark place(float t) {
  vec3 p = rest();
  if (part() == ${WATER}) {
    float calm = mix(1., .4, live.z), high = swell(p.xz + aside(), t);
    // It fades into the distance, and leaves room for the necks.
    float room = smoothstep(-1.25, -.6, p.z) * smoothstep(.7, 1., length((p.xz + aside() + vec2(0., .1)) / vec2(1.7, .5)));
    bool foam = tone() > 0.;
    // Next to a title there is only the middle piece, so it fades away at both ends.
    if (!u_wide) room *= smoothstep(1.05, .6, abs(p.x));
    // Far rows would look shorter than near ones, and then the pieces wouldn't join.
    if (!foam) p.x *= (u_dist - (u_cam * (vec3(0., p.yz) - u_at)).z) / u_dist;
    p.y += high * calm;
    return Mark(p, -1., foam ? tone() : room * (.28 + .72 * smoothstep(-.008, .026, high)), 0.);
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
  // Kaliya's skin slides along his body, as far as one diamond. By then it looks the same again.
  int coil = int(order()) - ${loops[0].id};
  if (coil >= 0 && a_norm.w == 0.) p.y -= live.w * PITCH[coil];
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
  camera: { yaw: 0, pitch: 0.15, at: [0, -0.02, 0], fit: [1.05, 1.15], shift: [0, -0.13], lean: 0.5 },
  beside: { fit: [2.1, 1], shift: [1.06, 0.05] },
  sides: { dots: 48000, build: buildSides },
  aside,
  live(m, out) {
    hurry += (Number(m.pressed) - hurry) * (1 - Math.exp(-m.dt * 4));
    beat += m.dt * TEMPO * (1 + HURRY * hurry);
    const { foot, since, sinceOther } = step(beat), calm = bowed() / HEADS;
    out[0] = foot < 0 ? since : sinceOther;
    out[1] = foot < 0 ? sinceOther : since;
    out[2] = calm;
    slid += m.dt * (0.55 + 1.1 * hurry) * (1 - 0.6 * calm);
    out[3] = m.beside ? 0 : slid % 1;
    move(m.dt, beat, m.time, calm, m.beside);
  },
};
