import type { Figure } from '../figure';
import type { Stipple } from '../stipple';

// "If you gaze long into an abyss, the abyss also gazes into you." Page not found.

const IRIS = 0;
const PUPIL = 1;
const WHITE = 2;
const LID = 3;
const LASH = 4;

// Angles are stored as fractions of a turn, so that they fit the packed format.
function build(s: Stipple): void {
  const fibres = 110, along = Math.round(s.share(0.3) / fibres);
  for (let i = 0; i < fibres; i++) {
    for (let k = 0; k < along; k++) {
      s.dot(IRIS, [(i + s.between(-0.2, 0.2)) / fibres, (k + s.rand()) / along, 0], { a: s.rand() });
    }
  }
  const ring = s.share(0.035);
  for (let i = 0; i < ring; i++) s.dot(IRIS, [i / ring, i % 2 ? 1 : 0.975, 0], { a: 1 });
  const pupil = s.share(0.15);
  for (let i = 0; i < pupil; i++) s.dot(PUPIL, [(i * 0.381966) % 1, Math.sqrt((i + 0.5) / pupil), 0]);

  const lids: [height: number, reach: number, strength: number][] = [
    [1, 1, 1], [1.03, 1, 1], [1.06, 0.97, 0.9], [-1, 1, 0.85], [-1.03, 0.9, 0.5], [1.42, 0.84, 0.5], [1.5, 0.7, 0.28],
  ];
  for (const [height, reach, strength] of lids) {
    s.line(LID, 0.0088, t => [(t * 2 - 1) * reach, height, 0], { a: strength });
  }
  for (let i = 0; i < 46; i++) {
    const x = -0.9 + (1.8 * (i + s.between(-0.3, 0.3))) / 45, long = s.between(0.6, 1);
    const dots = s.share(0.0017);
    for (let k = 0; k < dots; k++) s.dot(LASH, [x, k / dots, 0], { a: long });
  }
  const white = s.left;
  for (let i = 0; i < white; i++) {
    const [u, v] = s.even(i);
    s.dot(WHITE, [u * 2 - 1, v * 2 - 1, 0], { a: s.rand() });
  }
}

const glsl = /* glsl */ `
// live: xy where it is looking, z how closed the lids are, w how wide the pupil is
float upper(float x) { return .50 * pow(max(1. - x * x, 0.), .82); }
float lower(float x) { return -.37 * pow(max(1. - x * x, 0.), .95); }
float lidAt(float x) { return mix(upper(x), lower(x) + .015, live.z); }

float open(vec2 q) {
  return smoothstep(-.012, .012, lidAt(q.x) - q.y) * smoothstep(-.012, .012, q.y - lower(q.x)) * step(abs(q.x), 1.);
}

Mark place(float t) {
  vec3 p = rest();
  vec2 gaze = live.xy;
  float wide = live.w;

  if (part() == ${LID}) {
    float y = p.y > 0. ? lidAt(p.x) + (p.y - 1.) * (.42 - .2 * live.z) * (1. - .5 * p.x * p.x) : lower(p.x);
    return Mark(vec3(p.x, y, .02), -1., a_rest.w * smoothstep(1., .93, abs(p.x)), 0.);
  }
  if (part() == ${LASH}) {
    float len = (.12 + .09 * p.x * p.x) * a_rest.w * p.y, a = p.x * (.55 + .75 * p.y);
    vec2 q = vec2(p.x, lidAt(p.x)) + vec2(sin(a), cos(a) * (1. - 1.7 * live.z)) * len;
    return Mark(vec3(q, .02), -1., 1. - .75 * p.y, 0.);
  }
  if (part() == ${WHITE}) {
    vec2 q = vec2(p.x, mix(lower(p.x), upper(p.x), p.y * .5 + .5));
    float r = length(q / vec2(1., .62)), lid = smoothstep(.17, .0, lidAt(q.x) - q.y);
    float iris = smoothstep(.355, .375, length(q - gaze));
    float lit = clamp(1. - r * .85 - lid * .55, 0., 1.);
    return Mark(vec3(q, 0.), lit, open(q) * iris * (.45 + .4 * a_rest.w), 0.);
  }

  float hole = .135 + .075 * wide;
  if (part() == ${PUPIL}) {
    float a = p.x * 6.28319 - t * .05, r = p.y * hole;
    vec2 q = gaze * 1.08 + vec2(cos(a), sin(a)) * r;
    float shine = smoothstep(.030, .038, length(q - gaze - vec2(-.055, .065)));
    return Mark(vec3(q, .01), 0., open(q) * shine, 0.);
  }
  float a = p.x * 6.28319, r = mix(hole + .012, .36, p.y);
  vec2 q = gaze + vec2(cos(a), sin(a) * .985) * r;
  float fibre = .55 + .45 * sin(a * 23. + 3. * sin(a * 5.)) * (1. - p.y * .4);
  float rim = smoothstep(.8, 1., p.y);
  return Mark(vec3(q, .005), -1., open(q) * clamp(max(fibre * (.5 + .5 * a_rest.w), rim), 0., 1.), 1.);
}
`;

const smoothing = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
let gx = 0, gy = 0, wide = 0;

export const abyss: Figure = {
  glsl,
  build,
  camera: { yaw: 0, pitch: 0, at: [0, 0.03, 0], fit: [1.16, 0.86] },
  beside: { shift: [0.3, 0.14] },
  live(m, out) {
    // Without a pointer to follow it looks around on its own.
    const x = m.pointer ? m.pointer.x : Math.sin(m.time * 0.37) * 1.1;
    const y = m.pointer ? m.pointer.y : Math.sin(m.time * 0.53 + 1) * 0.5;
    const l = Math.hypot(x, y), k = 0.3 / (l + 0.6);
    gx += (x * k - gx) * smoothing(m.dt, 7);
    gy += (y * k * 0.55 - gy) * smoothing(m.dt, 7);
    wide += ((m.pointer ? Math.max(0, 1 - l) : 0.35 + 0.25 * Math.sin(m.time * 0.4)) - wide) * smoothing(m.dt, 2);
    const blink = (m.time + 2) % 6.3;
    const shut = blink < 0.26 ? Math.sin((blink / 0.26) * Math.PI) : 0;
    out[0] = gx;
    out[1] = gy;
    out[2] = m.pressed ? 1 : shut;
    out[3] = wide;
  },
};
