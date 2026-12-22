import type { Figure } from '../figure';
import type { Stipple, Vec3 } from '../stipple';

// The ship of Theseus. Every BEAT seconds one plank comes loose, drifts off and
// is replaced by a new one, which stays in the accent colour until it weathers.
//
// Theseus was meant to swap his black sail for a white one on the way home and
// forgot. Here the theme switch does it: ink on paper, chalk on slate.

const ROWS = 7;
const PER_ROW = 6;
export const PLANKS = ROWS * PER_ROW;
/** Seconds between one plank and the next. */
export const BEAT = 2.6;

const HULL = 0;
const FIXED = 1;
const SAIL = 2;
const SEA = 3;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const norm = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0],
];
/** Normal of the surface p(u, v), turned to face +z. */
function facing(p: (u: number, v: number) => Vec3, u: number, v: number): Vec3 {
  const e = 0.004;
  const a = p(u + e, v), b = p(u - e, v), c = p(u, v + e), d = p(u, v - e);
  const n = norm(cross([a[0] - b[0], a[1] - b[1], a[2] - b[2]], [c[0] - d[0], c[1] - d[1], c[2] - d[2]]));
  return n[2] < 0 ? [-n[0], -n[1], -n[2]] : n;
}

// Bow at x = -1, so the ship sails towards the text. The stern sweeps up higher.
const sheer = (x: number) => 0.1 + 0.25 * Math.abs(x) ** 3 + (x > 0 ? 0.3 * x ** 5 : 0.07 * x ** 4);
const keel = (x: number) => -0.22 + 0.36 * Math.abs(x) ** 4.2 + (x > 0 ? 0.36 * x ** 9 : 0);
const beam = (x: number) => 0.29 * Math.max(0, 1 - Math.abs(x) ** 2.7) ** 0.78;

/** u runs bow to stern, v keel to rail, side is +1 (towards us) or -1. */
function hull(u: number, v: number, side: number): Vec3 {
  const x = Math.min(1, Math.max(0, u)) * 2 - 1, h = Math.min(1, Math.max(0, v));
  return [x, mix(keel(x), sheer(x), h), side * beam(x) * Math.sin((h * Math.PI) / 2) ** 0.62];
}

const MAST_X = 0.03;
const MAST_TOP = 1.27;
const YARD_Y = 1.13;
const YARD_TURN = -0.16; // the yard is braced round so the sail faces us
const SAIL_HALF = 0.64;
const SAIL_DROP = 0.74;

/** a runs along the yard (-1..1), b from the yard down to the foot (0..1). */
function sail(a: number, b: number): Vec3 {
  const along = a * SAIL_HALF * mix(1, 0.92, b);
  const belly = 0.24 * Math.sin(Math.PI * mix(0.05, 0.84, b)) * (1 - 0.75 * a * a);
  return [
    MAST_X + along * Math.cos(YARD_TURN) - belly * 0.55,
    YARD_Y - 0.02 - b * SAIL_DROP + 0.055 * a * a * b,
    -along * Math.sin(YARD_TURN) + belly * 0.8,
  ];
}

const straight = (a: Vec3, b: Vec3, sag = 0) => (t: number): Vec3 => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t) - sag * 4 * t * (1 - t),
  mix(a[2], b[2], t),
];

/** Planks are replaced in a scrambled order, but the same one every visit. */
function turnOrder(s: Stipple): number[] {
  const order = Array.from({ length: PLANKS }, (_, i) => i);
  for (let i = PLANKS - 1; i > 0; i--) {
    const j = Math.floor(s.rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

function build(s: Stipple): void {
  const order = turnOrder(s);
  /** Which plank covers this spot, or null in the joint between two. */
  const plankAt = (u: number, row: number): number | null => {
    const cell = u * PER_ROW + (row % 2 ? 0.5 : 0);
    if (Math.abs(cell - Math.round(cell)) < 0.022) return null;
    return order[row * PER_ROW + (Math.floor(cell) % PER_ROW)];
  };

  // Each plank gets a dark lower edge, like the lap of a real strake...
  for (let row = 0; row < ROWS; row++) {
    const v = (row + 0.06) / ROWS;
    s.line(HULL, 0.0105, t => hull(mix(0.004, 0.996, t), v, 1), t => {
      const plank = plankAt(mix(0.004, 0.996, t), row);
      return plank === null ? null : { n: facing((a, b) => hull(a, b, 1), t, v), tone: 0.66, order: plank };
    });
  }
  // ...and an even scatter over the rest of it.
  const planking = s.share(0.2);
  for (let i = 0, k = 0; i < planking; k++) {
    const [u, v] = s.even(k);
    const row = Math.min(ROWS - 1, Math.floor(v * ROWS)), plank = plankAt(u, row);
    if (plank === null || v * ROWS - row < 0.12) continue;
    s.dot(HULL, hull(u, v, 1), {
      n: facing((a, b) => hull(a, b, 1), u, v), tone: 0.08, hide: 0.05, order: plank,
    });
    i++;
  }

  // Looking over the near rail into the far side: always in shadow.
  const inner = s.share(0.055);
  for (let i = 0; i < inner; i++) {
    const [u, v] = s.even(i);
    const h = mix(0.45, 0.98, v);
    s.dot(FIXED, hull(mix(0.03, 0.97, u), h, -1), { n: [0.2, -0.75, 0.6], tone: 0.34, hide: 0.05 });
  }

  // Rails, stem and stern: the outline that makes it read as a ship.
  for (const side of [1, -1]) {
    for (const lift of side > 0 ? [0.008, 0.021] : [0.012]) {
      s.line(FIXED, 0.0088, t => {
        const [x, y, z] = hull(t, 1, side);
        return [x, y + lift, z + 0.01];
      });
    }
  }
  s.line(FIXED, 0.0088, t => hull(t, 0, 1));
  const stem = (t: number): Vec3 => [-1 - 0.05 * Math.sin(Math.PI * t * 0.8) - 0.03 * t, mix(keel(-1), sheer(-1) + 0.13, t), 0.01];
  s.line(FIXED, 0.0088, stem);
  s.line(FIXED, 0.0088, t => { const [x, y, z] = stem(t); return [x + 0.014, y, z]; });
  // The plumes that curl over the stern of every ship on a Greek vase.
  for (const r of [0.07, 0.115, 0.16, 0.205]) {
    s.line(FIXED, 0.0092, t => {
      const a = t * (2.5 - r * 2.2);
      return [1.012 - r + Math.cos(a) * r, sheer(1) + Math.sin(a) * r * 1.35, 0.01];
    });
  }
  // They also had eyes, to see where they were going.
  const eye = (r: number) => (t: number): Vec3 => {
    const a = t * Math.PI * 2;
    const [, , z] = hull(0.085, 0.66, 1);
    return [-0.83 + Math.cos(a) * r * 1.25, 0.075 + Math.sin(a) * r, z + 0.035];
  };
  s.line(FIXED, 0.0085, eye(0.042));
  s.line(FIXED, 0.0085, eye(0.016));

  // Mast, yard and rigging.
  for (const dx of [-0.009, 0.009]) {
    s.line(FIXED, 0.0088, straight([MAST_X + dx, 0.0, 0], [MAST_X + dx, MAST_TOP, 0]));
  }
  const tip = (k: number): Vec3 => {
    const l = k * SAIL_HALF * 1.07;
    return [MAST_X + l * Math.cos(YARD_TURN), YARD_Y, -l * Math.sin(YARD_TURN) + 0.02];
  };
  for (const dy of [0, 0.014]) {
    s.line(FIXED, 0.0088, t => { const [x, y, z] = straight(tip(-1), tip(1))(t); return [x, y + dy, z]; });
  }
  const top: Vec3 = [MAST_X, MAST_TOP - 0.02, 0];
  const ropes: [Vec3, Vec3, number][] = [
    [top, [-0.99, sheer(-0.99) + 0.03, 0], 0.03],
    [top, [0.95, sheer(0.95), 0], 0.03],
    [tip(-1), top, 0],
    [tip(1), top, 0],
    [tip(1), [0.88, sheer(0.88), 0.03], 0.05],
    [sail(1, 1), [0.8, sheer(0.8), 0.06], 0.02],
    [sail(-1, 1), [-0.55, sheer(-0.55), beam(-0.55)], 0.01],
  ];
  for (const [a, b, sag] of ropes) s.line(FIXED, 0.0165, straight(a, b, sag), { tone: 0.6 });

  // Steering oar over the near quarter.
  for (const d of [0, 0.012]) {
    s.line(FIXED, 0.0088, straight([0.66 + d, 0.36, 0.22], [0.86 + d, -0.16, 0.36]));
  }

  // Sail: cloth, then the grid of seams and brails seen on painted vases.
  const cloth = s.share(0.155);
  for (let i = 0; i < cloth; i++) {
    const [u, b] = s.even(i);
    const a = u * 2 - 1;
    s.dot(SAIL, sail(a, b), { n: facing(sail, a, b), tone: 0.36, hide: 0.052, a: b, b: a });
  }
  const over = (a: number, b: number): Vec3 => {
    const [x, y, z] = sail(a, b);
    return [x, y, z + 0.02];
  };
  const seams = 8;
  for (let i = 0; i <= seams; i++) {
    const a = -1 + (2 * i) / seams, edge = i === 0 || i === seams;
    s.line(SAIL, edge ? 0.0088 : 0.0125, t => over(a, t), t => ({ tone: edge ? 1 : 0.82, a: t, b: a }));
  }
  for (let i = 1; i <= 5; i++) {
    const b = i / 5;
    s.line(SAIL, b === 1 ? 0.0088 : 0.0125, t => over(t * 2 - 1, b), t => ({ tone: b === 1 ? 1 : 0.82, a: b, b: t * 2 - 1 }));
  }

  // The sea: rows of dots, so the swell shows up as bending lines.
  const rows = 40, each = s.left / rows;
  for (let r = 0; r < rows; r++) {
    const z = mix(-1.45, 1.5, (r / (rows - 1)) ** 0.92), shift = s.rand();
    const until = Math.round((r + 1) * each) - Math.round(r * each);
    for (let i = 0; i < until; i++) {
      s.dot(SEA, [mix(-2.2, 2.2, (i + shift) / until), -0.075, z], { a: s.rand() });
    }
  }
}

const glsl = /* glsl */ `
const float PLANKS = ${PLANKS.toFixed(1)}, BEAT = ${BEAT.toFixed(2)};

float swell(vec2 q, float t) {
  return .024 * sin(q.x * 3.1 + t * .9 + q.y * .8) + .015 * sin(q.x * 5.7 - q.y * 2.9 + t * 1.3) + .011 * sin(q.y * 5.1 + q.x * 1.3 + t * 1.6);
}

vec3 afloat(vec3 p, float t) {
  p.xy = turn(.028 * sin(t * .53)) * p.xy;
  p.yz = turn(.045 * sin(t * .41 + 1.)) * p.yz;
  p.y += .018 * sin(t * .8);
  return p;
}

Mark place(float t) {
  vec3 p = rest(), n = a_norm.xyz;

  if (part() == ${SEA}) {
    // The water slides past, so the ship appears to sail.
    p.x = mod(p.x + 2.2 + t * .06, 4.4) - 2.2;
    vec2 q = p.xz;
    p.y += swell(q, t);
    float slope = (swell(q + vec2(.03, 0.), t) - swell(q - vec2(.03, 0.), t)) / .06;
    float inside = smoothstep(1.04, .90, length(vec2(p.x / 1.0, p.z / .29)));
    float edge = smoothstep(1., .30, length(vec2(p.x / 2.15, (p.z - .1) / 1.42)));
    float lee = exp(-pow((length(vec2(p.x / 1.04, (p.z - .10) / .40)) - 1.) * 5., 2.));
    float w = edge * (.22 + 1.9 * smoothstep(-.02, .13, slope) * .36 + .55 * lee) * (1. - inside);
    return Mark(p, -1., clamp(w, 0., 1.), 0.);
  }

  if (part() == ${SAIL}) {
    float b = a_rest.w, flap = sin(t * 1.5 - b * 3.4 + a_norm.w * 2.2) * .5 + sin(t * 2.3 + b * 5.) * .22;
    p += vec3(-.3, 0., .9) * flap * .034 * b;
    bool line = tone() > .75;
    return Mark(afloat(p, t), line ? -1. : shade(n), line ? tone() : 1., 0.);
  }

  if (part() == ${FIXED}) {
    bool line = tone() > .5;
    return Mark(afloat(p, t), line ? -1. : 0., line ? tone() : .85, 0.);
  }

  // A plank. since: beats since its turn last came round. Negative: still original.
  float since = t / BEAT - order(), accent = 0., weight = 1.;
  if (since >= 0.) {
    since = mod(since, PLANKS);
    if (since < .42) {          // the old one works loose and drops away
      float e = since / .42;
      p += n * .34 * e * e + vec3(.05, -.42 * e, .1) * e * e;
      weight = 1. - smoothstep(.35, 1., e);
    } else {                    // a new one is brought in
      float e = clamp((since - .42) / .58, 0., 1.), back = pow(1. - e, 3.);
      p += (n * .42 + vec3(-.1, .5, .1)) * back;
      weight = smoothstep(.0, .35, e);
      accent = 1. - smoothstep(3., 11., since);
    }
  }
  vec3 q = afloat(p, t);
  weight *= smoothstep(-.12, -.075, q.y); // below the waterline
  float lit = shade(n);
  return Mark(q, mix(lit, lit * mix(.45, 1., u_dark) + .3 * u_dark, accent), weight, accent);
}
`;

export const ship: Figure = {
  glsl,
  build,
  camera: { yaw: 0.42, pitch: 0.17, at: [0.03, 0.4, 0], fit: [1.17, 0.95] },
  beside: { fit: [1, 0.86], shift: [0.95, 0.04] },
};
