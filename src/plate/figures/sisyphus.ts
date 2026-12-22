import type { Figure } from '../figure';
import type { Stipple, Vec3 } from '../stipple';

// Sisyphus. He heaves the boulder up, it rolls back, he walks down after it.
// Camus was most interested in that walk down, so he is given time for it.
// Pressing on the drawing helps him push.

/** Seconds for one trip when nobody helps. */
export const TRIP = 30;

const GROUND = 0;
const BOULDER = 1;
const MAN = 2; // 2..7, one per limb
const SUN = 10;

const RADIUS = 0.27;
const SUN_AT = [0.84, 0.8] as const;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Height of the hill. Kept in step with `hill` in the shader below. */
const hill = (x: number) =>
  mix(-0.7, 0.3, smooth(-1.3, 1.1, x)) + 0.012 * Math.sin(x * 9) + 0.007 * Math.sin(x * 23 + 1);

const lump = ([x, y, z]: Vec3) =>
  1 + 0.032 * Math.sin(x * 5 + 1) * Math.sin(y * 4.2 + 2) + 0.02 * Math.sin(z * 9 + x * 7);

function build(s: Stipple): void {
  // The boulder: dots spread evenly over a sphere, dented and patched so that
  // you can see it turn.
  const stone = s.share(0.19);
  for (let i = 0; i < stone; i++) {
    const y = 1 - (2 * (i + s.rand())) / stone;
    const r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.399963 + s.between(-0.02, 0.02);
    const n: Vec3 = [Math.cos(a) * r, y, Math.sin(a) * r];
    const patch = Math.sin(n[0] * 6.3 + 2) * Math.sin(n[1] * 7.1) * Math.sin(n[2] * 5.7 + 1) > 0.2;
    const k = RADIUS * lump(n);
    s.dot(BOULDER, [n[0] * k, n[1] * k, n[2] * k], { n, tone: patch ? 0.42 : 0, hide: 0.044 });
  }
  // Cracks wander over the surface.
  for (let c = 0; c < 9; c++) {
    let a = c * 2.4, b = Math.asin(s.between(-0.8, 0.8));
    const turnA = s.between(-1, 1), turnB = s.between(-1, 1), path: Vec3[] = [];
    for (let i = 0; i < 14; i++) {
      const n: Vec3 = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)];
      const k = RADIUS * lump(n) * 1.012;
      path.push([n[0] * k, n[1] * k, n[2] * k]);
      a += 0.055 * turnA + s.between(-0.07, 0.07);
      b += 0.055 * turnB + s.between(-0.07, 0.07);
    }
    s.line(BOULDER, 0.0095, t => {
      const at = Math.min(path.length - 1.001, t * (path.length - 1)), i = Math.floor(at);
      const p = path[i], q = path[i + 1], f = at - i;
      return [mix(p[0], q[0], f), mix(p[1], q[1], f), mix(p[2], q[2], f)];
    }, { tone: 0.95 });
  }

  // The man, limb by limb. a: position along the limb, b: offset across it.
  const limbs: [part: number, share: number, side: number, rows: number][] = [
    [MAN, 0.012, 1, 0], // head
    [MAN + 1, 0.02, 1, 9], // body
    [MAN + 2, 0.012, 1, 5], // arms
    [MAN + 3, 0.012, -1, 5],
    [MAN + 4, 0.016, 1, 6], // legs
    [MAN + 5, 0.016, -1, 6],
  ];
  for (const [part, share, side, rows] of limbs) {
    const dots = s.share(share), each = Math.ceil(dots / (rows || 1));
    for (let i = 0; i < dots; i++) {
      // Limbs are packed like bricks so that they come out solid. The head is a disc.
      const row = Math.floor(i / each);
      const a = rows ? ((i % each) + (row % 2 ? 0.75 : 0.25)) / each : (i + 0.5) / dots;
      const b = rows ? (row / (rows - 1)) * 2 - 1 : ((i * 0.381966) % 1) * 2 - 1;
      s.dot(part, [0, 0, 0.05 + side * 0.02], { tone: 1, a, b });
    }
  }

  // A low sun over the summit, drawn as rings.
  for (let ring = 0; ring < 6; ring++) {
    const r = 0.12 + ring * 0.05;
    s.line(SUN, 0.011 + ring * 0.0065, t => {
      const a = t * Math.PI * 2;
      return [SUN_AT[0] + Math.cos(a) * r, SUN_AT[1] + Math.sin(a) * r, -0.5];
    }, { a: ring / 6 });
  }

  // Ground: a hard edge, then strata thinning out below it.
  const across = (t: number) => mix(-2.4, 2.4, t);
  s.line(GROUND, 0.0088, t => [across(t), hill(across(t)), 0]);
  s.line(GROUND, 0.0105, t => [across(t), hill(across(t)) - 0.014, 0], { tone: 0.8 });
  const earth = s.left;
  for (let i = 0; i < earth; i++) {
    const [u, v] = s.even(i);
    const x = across(u);
    const d = -Math.log(1 - v * 0.985) * 0.23; // most of them near the surface
    const wander = 0.03 * Math.sin(x * 2.7) + 0.012 * Math.sin(x * 7.1 + 2);
    const band = Math.max(0.03, Math.round((d + wander) / 0.034) * 0.034 - wander);
    s.dot(GROUND, [x, hill(x) - mix(d + 0.03, band, 0.86), 0], { a: Math.min(1, d + 0.03) });
  }
}

const glsl = /* glsl */ `
const float R = ${RADIUS.toFixed(3)};

float hill(float x) {
  return mix(-.7, .3, smoothstep(-1.3, 1.1, x)) + .012 * sin(x * 9.) + .007 * sin(x * 23. + 1.);
}

// Two bones from a to c, bending at the middle. Returns the point u along them,
// and leaves the direction there in dir.
vec2 dir;
vec2 bend(vec2 a, vec2 c, float bone, float way, float u) {
  vec2 d = c - a, e = d / max(length(d), 1e-4);
  float l = min(length(d), bone * 1.98);
  vec2 end = a + e * l;
  vec2 mid = a + e * l * .5 + vec2(-e.y, e.x) * way * sqrt(max(bone * bone - l * l * .25, 0.));
  dir = mix(mid - a, end - mid, smoothstep(.38, .62, u));
  return u < .5 ? mix(a, mid, u * 2.) : mix(mid, end, u * 2. - 1.);
}

// live: x boulder position, y man position, z how hard he is leaning, w which way he walks
Mark place(float t) {
  vec3 p = rest(), n = a_norm.xyz;
  int id = part();

  if (id == ${GROUND}) {
    float edge = smoothstep(2.3, 1.05, abs(p.x));
    float depth = a_rest.w;
    float w = depth > 0. ? mix(.60, .12, smoothstep(0., .6, depth)) : tone();
    float shadow = exp(-pow((p.x - live.x - .07) / .24, 2.)) * smoothstep(.16, .0, depth) * .45;
    return Mark(p, -1., min(edge * (w + shadow), 1.), 0.);
  }
  if (id == ${SUN}) {
    vec2 at = vec2(${SUN_AT.map(x => x.toFixed(2)).join(', ')});
    p.xy = at + turn(t * .02 * (1. - a_rest.w)) * (p.xy - at);
    return Mark(p, -1., (.62 - a_rest.w * .42) * (1. + .22 * sin(t * .7 - a_rest.w * 7.)), 0.);
  }

  float slope = (hill(live.x + .06) - hill(live.x - .06)) / .12;
  vec2 up = normalize(vec2(-slope, 1.));
  vec2 centre = vec2(live.x, hill(live.x)) + up * R * .97;

  if (id == ${BOULDER}) {
    mat2 roll = turn(-live.x * 1.15 / R);
    p.xy = roll * p.xy;
    n.xy = roll * n.xy;
    bool crack = tone() > .9;
    return Mark(vec3(centre, 0.) + p, crack ? -1. : shade(n), crack ? .85 : 1., 0.);
  }

  // The man. All of him hangs off one point on the hill.
  float x = live.y, lean = live.z, face = live.w;
  float stride = x / .2, u = a_rest.w, side = sign(p.z - .05);
  vec2 hip = vec2(x, hill(x) + .205 - .022 * lean - .007 * abs(sin(stride * 3.1416)));
  float angle = .05 + .72 * lean;
  vec2 spine = vec2(sin(angle) * face, cos(angle));
  vec2 neck = hip + spine * .165;

  vec2 q;
  float thick;
  if (id == ${MAN}) {
    float a = a_norm.w * 3.1416;
    vec2 nod = normalize(spine + vec2(.35 * face * lean, .25));
    return Mark(vec3(neck + nod * .053 + vec2(cos(a) * .029, sin(a) * .035) * sqrt(u), p.z), -1., 1., 1.);
  }
  if (id == ${MAN + 1}) {
    q = mix(hip - spine * .012, neck + spine * .01, u);
    dir = spine;
    thick = mix(.024, .040, smoothstep(.1, .85, u)) * smoothstep(1.08, .9, u);
  } else if (id == ${MAN + 2} || id == ${MAN + 3}) {
    vec2 swing = neck + vec2(sin(stride * 3.1416 + side * 1.57) * .075 * face, -.165);
    vec2 reach = normalize(neck - centre), push = centre + turn(side * .16) * reach * R * 1.03;
    q = bend(neck - spine * .018, mix(swing, push, smoothstep(.35, .85, lean)), .1, -face, u);
    thick = mix(.0145, .0095, u);
  } else {
    // Feet are planted by distance walked, so they never slide.
    float k = fract(stride * .5 + (side > 0. ? 0. : .5));
    float step_ = k < .5 ? mix(.1, -.1, k * 2.) : mix(-.1, .1, smoothstep(0., 1., k * 2. - 1.));
    float lift = k < .5 ? 0. : sin((k * 2. - 1.) * 3.1416) * .04;
    float fx = x + step_ - .05 * lean;
    q = bend(hip, vec2(fx, hill(fx) + .010 + lift), .112, face, u);
    thick = mix(.022, .0105, u);
  }
  q += normalize(vec2(-dir.y, dir.x)) * a_norm.w * thick;
  return Mark(vec3(q, p.z), -1., 1., 1.);
}
`;

const START = -0.6;
const SUMMIT = 0.82;
/** Distance from his neck to the boulder when he pushes: arms nearly straight. */
const REACH = 0.172;

/** Where he has to stand for his hands to be on the boulder at x. */
function behind(x: number): number {
  const slope = (hill(x + 0.06) - hill(x - 0.06)) / 0.12, l = Math.hypot(slope, 1);
  const cx = x - (slope / l) * RADIUS * 0.97, cy = hill(x) + (1 / l) * RADIUS * 0.97;
  let man = x - 0.58;
  for (let i = 0; i < 5; i++) {
    const neckX = man + Math.sin(0.77) * 0.165, neckY = hill(man) + 0.18 + Math.cos(0.77) * 0.165;
    man -= RADIUS + REACH - Math.hypot(neckX - cx, neckY - cy);
  }
  return man;
}

/** Where everyone is, `u` of the way through a trip. */
export function pose(u: number): [boulder: number, man: number, lean: number, face: number] {
  if (u < 0.6) {
    // Up, in heaves: a push, then a breath.
    const t = u / 0.6;
    const heave = t - (Math.sin(t * Math.PI * 2 * 11) / (Math.PI * 2 * 11)) * 0.85;
    const x = mix(START, SUMMIT, heave);
    return [x, behind(x), 1, 1];
  }
  if (u < 0.66) {
    // It balances for a moment.
    const t = (u - 0.6) / 0.06;
    return [SUMMIT + 0.012 * Math.sin(t * 9) * (1 - t), behind(SUMMIT), 1 - smooth(0.3, 1, t), 1];
  }
  const fall = Math.min(1, (u - 0.66) / 0.12);
  const boulder = mix(SUMMIT, START, fall * fall * (1.35 - 0.35 * fall));
  // It rolls past him. He watches it go, then follows.
  const walk = smooth(0.74, 0.985, u);
  return [
    boulder,
    mix(behind(SUMMIT), behind(START), walk),
    smooth(0.975, 1, u),
    u > 0.72 && u < 0.985 ? -1 : 1,
  ];
}

/** Trips up the hill since the page opened. Starts part-way so he is mid-climb. */
let progress = 0.12;
export const trips = () => Math.floor(progress + 0.4);

export const sisyphus: Figure = {
  glsl,
  build,
  camera: { yaw: -0.1, pitch: 0.03, at: [0, -0.02, 0], fit: [1.24, 0.98] },
  beside: { shift: [0.1, 0.14] },
  live(m, out) {
    const helping = m.pressed && progress % 1 < 0.6;
    progress += (m.dt / TRIP) * (helping ? 4 : 1);
    out.set(pose(progress % 1));
  },
};
