import type { Anchor, Figure } from '../figure';
import type { Stipple, Vec3 } from '../stipple';

// Heraclitus' river. Every dot is water on its way past, so the picture is
// never the same twice. Now and then something old floats by.

const WATER = 0;
const BANK = 1;
const STONE = 2;
const REED = 3;
const WINDOW = 4;

const LANES = 58;
const FAR = -2.7;
const NEAR = 1.75;

/** Seconds for the window to float from the horizon to the reader. */
export const DRIFT = 34;
const WINDOW_LANE = 0.1;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Shape of the river seen from above. Kept in step with the shader below.
const middle = (z: number) => 0.62 * Math.sin(z * 1.32 + 0.5) - 0.12 * z;
const width = (z: number) => 0.5 + 0.09 * Math.sin(z * 2.3 + 1);

// Stones: across the river (-1..1), down the river (z), radius.
const STONES: Vec3[] = [
  [-0.42, 0.62, 0.115], [0.5, 0.1, 0.085], [-0.1, -0.72, 0.07], [0.62, 1.02, 0.07], [-0.66, -0.2, 0.055],
];

function build(s: Stipple): void {
  for (const [i, [w, z, r]] of STONES.entries()) {
    const dots = s.share(0.006 + r * 0.13);
    for (let k = 0; k < dots; k++) {
      const y = 1 - (k + 0.5) / dots, ring = Math.sqrt(1 - y * y), a = k * 2.399963;
      const n: Vec3 = [Math.cos(a) * ring, y, Math.sin(a) * ring];
      const lump = 1 + 0.14 * Math.sin(n[0] * 4 + i * 2) * Math.sin(n[2] * 5 + i);
      s.dot(STONE, [
        middle(z) + w * width(z) + n[0] * r * 1.25 * lump, n[1] * r * 0.85 * lump, z + n[2] * r * lump,
      ], { n, hide: 0.045 });
    }
  }

  // The window: four panes, eight by seven dots each.
  for (const [cx, cy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    for (let ix = 0; ix < 8; ix++) {
      for (let iy = 0; iy < 7; iy++) {
        const u = cx * mix(0.1, 0.96, ix / 7), v = cy * mix(0.12, 0.9, iy / 6);
        s.dot(WINDOW, [u, v, 0], { tone: 1, hide: 0.03 });
      }
    }
  }

  for (const side of [-1, 1]) {
    for (const out of [1.03, 1.055]) {
      s.line(BANK, 0.0105, t => {
        const z = mix(FAR, NEAR, t);
        const wander = 0.007 * Math.sin(z * 13 + side) + 0.005 * Math.sin(z * 29 + side * 2);
        return [middle(z) + side * width(z) * out + wander, 0.004, z];
      });
    }
    // Ground beyond the bank, thinning out.
    const ground = s.share(0.035);
    for (let i = 0; i < ground; i++) {
      const [u, v] = s.even(i);
      const z = mix(FAR, NEAR, u), d = -Math.log(1 - v * 0.97) * 0.17;
      s.dot(BANK, [middle(z) + side * (width(z) * 1.08 + d), 0.01 * Math.sin(z * 9 + d * 7), z], { a: Math.min(1, 0.12 + d) });
    }
    // Reeds, in clumps.
    for (let c = 0; c < 9; c++) {
      const z = mix(-1.9, 1.3, (c + s.rand()) / 9), x = middle(z) + side * (width(z) * 1.1 + s.between(0, 0.09));
      for (let blade = 0; blade < 6; blade++) {
        const bx = x + s.between(-0.045, 0.045), bz = z + s.between(-0.035, 0.035);
        const h = s.between(0.08, 0.2), lean = s.between(-0.05, 0.05);
        s.line(REED, 0.0105, t => [bx + lean * t * t, h * t, bz], { tone: 0.8, a: h });
      }
    }
  }

  // Water, in lanes. Evenly spaced within a lane, so each reads as one thread.
  const each = s.left / LANES;
  for (let lane = 0; lane < LANES; lane++) {
    const until = Math.round((lane + 1) * each) - Math.round(lane * each);
    const across = ((lane + 0.5) / LANES) * 2 - 1, pace = s.between(-1, 1), shift = s.rand();
    for (let i = 0; i < until; i++) s.dot(WATER, [across, (i + shift) / until, 0], { a: pace });
  }
}

const glsl = /* glsl */ `
const float FAR = ${FAR.toFixed(2)}, NEAR = ${NEAR.toFixed(2)}, DRIFT = ${DRIFT.toFixed(1)};
const vec3 STONES[${STONES.length}] = vec3[](${STONES.map(v => `vec3(${v.map(n => n.toFixed(3)).join(',')})`).join(', ')});

float middle(float z) { return .62 * sin(z * 1.32 + .5) - .12 * z; }
float width(float z) { return .5 + .09 * sin(z * 2.3 + 1.); }
float ripple(vec2 q, float t) {
  return sin(q.y * 9. - t * 1.5 + 2.2 * sin(q.x * 3.1 + t * .23)) * .6 + sin(q.y * 17. + q.x * 8. - t * 2.1) * .4;
}

Mark place(float t) {
  vec3 p = rest();

  if (part() == ${WATER}) {
    float w = p.x, slow = 1. - .42 * w * w;
    float l = fract(p.y + t * .030 * slow * (1. + .10 * a_rest.w));
    float z = mix(FAR, NEAR, l), x = middle(z) + w * width(z);
    float churn = 0.;
    for (int i = 0; i < ${STONES.length}; i++) {
      vec3 s = STONES[i];
      vec2 d = vec2(x - (middle(s.y) + s.x * width(s.y)), z - s.y);
      float r = s.z * 1.45, reach = dot(d, d) / (r * r);
      x += sign(d.x + 1e-4) * r * .95 * exp(-reach * .9);
      churn += exp(-reach * .55) + .7 * exp(-pow(d.x / r, 2.) * 2.) * smoothstep(0., .1, d.y) * smoothstep(.75, .1, d.y);
    }
    float wave = ripple(vec2(x, z), t);
    float w1 = smoothstep(.02, .32, l) * smoothstep(1., .90, l) * smoothstep(1.02, .93, abs(w));
    float glint = .24 + .58 * smoothstep(-.05, .95, wave) + .30 * churn;
    return Mark(vec3(x, .012 * wave, z), -1., clamp(w1 * glint, 0., 1.), 0.);
  }
  float ends = smoothstep(FAR + .1, FAR + 1.5, p.z) * smoothstep(NEAR, NEAR - .45, p.z);
  if (part() == ${BANK}) {
    float w = a_rest.w > 0. ? mix(.5, .04, smoothstep(.1, .95, a_rest.w)) : .8;
    return Mark(p, -1., w * ends, 0.);
  }
  if (part() == ${REED}) {
    float h = p.y / max(a_rest.w, .01);
    p.x += .03 * h * h * (sin(t * 1.1 + p.z * 4.) + .4 * sin(t * 2.7 + p.x * 9.));
    return Mark(p, -1., tone() * ends, 0.);
  }
  if (part() == ${STONE}) return Mark(p, shade(a_norm.xyz), ends, 0.);

  // The window rides the current, leaning back like a raft with a sail.
  float l = fract(t / DRIFT + .18), z = mix(FAR, NEAR, l), size = .105;
  float x = middle(z) + ${WINDOW_LANE.toFixed(2)} * width(z);
  float tilt = .16 * sin(t * .9), wave = .13 * sin(p.x * 2.6 - t * 2.2);
  vec2 q = turn(tilt) * vec2(p.x, p.y * .86 + wave);
  float show = smoothstep(.10, .22, l) * smoothstep(.96, .88, l);
  return Mark(vec3(x + q.x * size, .125 + .012 * sin(t * 1.7) + q.y * size, z - q.y * size * .35), -1., show, 1.);
}
`;

/**
 * Where the window is at time t, so that a real link can be laid over it.
 * `size` is its half-width; `shown` is false while it is too faint to click.
 */
export function windowAt(t: number): Anchor {
  const l = (t / DRIFT + 0.18) % 1, z = mix(FAR, NEAR, l);
  const seen = smooth(0.1, 0.22, l) * (1 - smooth(0.88, 0.96, l));
  return { p: [middle(z) + WINDOW_LANE * width(z), 0.125, z], size: 0.105, shown: seen > 0.4 };
}

export const river: Figure = {
  glsl,
  build,
  camera: { yaw: 0.0, pitch: 0.56, at: [0, 0, -0.15], fit: [1.12, 1.05] },
  beside: { yaw: -0.95, pitch: 0.5, shift: [0.58, -0.02] },
  anchor: windowAt,
};
