// What nobody sculpted: a disc that is the sun, the moon or a pendant, the water below it, embers, smoke, and the light a blade
// leaves behind. The shader works out where every dot is, for the dots that all drawings share and for the many more
// that the film brings along.

import type { Camera } from '../../film/space';
import type { Stipple, Vec3 } from '../../stipple';

/** The numbers the shader reads. */
export const data = new Float32Array(80);

function put(row: number, a: number, b: number, c: number, d: number): void {
  data[row * 4] = a;
  data[row * 4 + 1] = b;
  data[row * 4 + 2] = c;
  data[row * 4 + 3] = d;
}

/** There can be this many rings on the water at once. */
export const RINGS = 4;


export const sky = {
  /** Every frame starts with nothing. `bottom` is where the box ends, and `half` half of how wide the picture is. */
  clear(bottom: number, half: number): void {
    data.fill(0);
    data.set([bottom, half], 17 * 4);
  },
  camera({ eye, look, lens, shift }: Camera): void {
    put(0, eye[0], eye[1], eye[2], lens);
    put(1, look[0], look[1], look[2], shift[0]);
    put(2, look[3], look[4], look[5], shift[1]);
    put(3, look[6], look[7], look[8], data[15]);
  },
  /** The time for everything that never stops, such as the water. */
  time(t: number): void {
    data[15] = t;
  },
  /** Where the disc is on the page and how large. `gold` is how much of it has the accent colour, `moon` how much it looks like one, `glow` how much light there is around it, and `mist` how high the stripes of mist in front of it go. */
  disc(x: number, y: number, r: number, strength: number, { gold = 1, moon = 0, glow = 0, mist = 0 } = {}): void {
    put(4, x, y, r, strength);
    put(5, gold, moon, glow, mist);
  },
  /** Water at this height. The rings on it have their middle at x and z. `glitter` is how much light there is on it. */
  water(x: number, y: number, z: number, glitter: number): void {
    put(6, x, y, z, glitter);
  },
  ring(which: number, r: number, strength: number, gold = 0): void {
    data[7 * 4 + which] = r;
    data[8 * 4 + which] = strength;
    data[9 * 4 + which] = gold;
  },
  /** Embers fly up in a box of air: for how long already, how many there are (from 0 to 1), where the box is and how long its sides are. */
  embers(t: number, many: number, [x, y, z]: Vec3, box: number): void {
    put(10, x, y, z, box);
    put(11, t, many, 0, 0);
  },
  /** Two glowing eyes: where the middle between them is on the page, how far each one is from it, how strong they are, and how far open. */
  eyes(x: number, y: number, apart: number, strength: number, open = 1): void {
    put(12, x, y, apart, strength);
    put(19, open, 0, 0, 0);
  },
  /** Smoke: how thick, for how long already, how much of it glows from below, and how high up on the page it goes. */
  smoke(strength: number, t: number, glow = 0, high = 1.2): void {
    put(13, strength, t, glow, high);
  },
  /** The light behind a blade: around which place, between which two directions, from which angle to which, and how far away from the middle it begins and ends. */
  arc([x, y, z]: Vec3, [a, b, c]: Vec3, [d, e, f]: Vec3, from: number, to: number, near: number, far: number, strength: number): void {
    put(14, x, y, z, strength);
    put(15, a, b, c, from);
    put(16, d, e, f, to);
    data.set([near, far], 17 * 4 + 2);
  },
  /** Dust where a foot came down so many seconds ago. */
  dust(x: number, y: number, z: number, t: number): void {
    put(18, x, y, z, t);
  },
};

/** The shader gives every dot its place, so it doesn't matter where they are at first. */
export function build(s: Stipple): void {
  for (let i = s.count; i > 0; i--) s.dot(0, [0, 0, 0]);
}

/** Works for the shared dots and for the many more that the film brings along: `sky(id, many)` is one of those. */
export const glsl = /* glsl */ `
const float PI = 3.14159265;
const Mark NOTHING = Mark(vec3(0.), -1., 0., 0.);

vec3 random(uint n) {
  uvec3 v = uvec3(n, n ^ 0x9e3779b9u, n + 77u) * 1664525u + 1013904223u;
  v += v.yzx * v.zxy;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3(v) / 4294967295.;
}
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3. - 2. * f);
  uvec2 at = uvec2(ivec2(i) + 4096);
  uint n = at.x + at.y * 8192u;
  return mix(mix(random(n).x, random(n + 1u).x, f.x), mix(random(n + 8192u).x, random(n + 8193u).x, f.x), f.y);
}
float clouds(vec2 p) { return .55 * noise(p) + .3 * noise(p * 2.1 + 7.) + .15 * noise(p * 4.3 + 31.); }

// Where a place in the world turns up on the page, and how far away it is.
vec3 shot(vec3 p) {
  vec3 v = mat3(u_data[1].xyz, u_data[2].xyz, u_data[3].xyz) * (p - u_data[0].xyz);
  return vec3(v.xy * u_data[0].w / max(-v.z, .02) + vec2(u_data[1].w, u_data[2].w), -v.z);
}

// The dark seas of the moon, from the Ocean of Storms to the Sea of Crises: where each one is, how large, and how much taller than wide.
const vec4 SEAS[11] = vec4[](
  vec4(-.28, .50, .34, .82), vec4(.22, .42, .21, .95), vec4(.40, .13, .25, .85), vec4(.71, .28, .12, 1.3), vec4(.63, -.07, .15, 1.5), vec4(.45, -.25, .10, 1.),
  vec4(-.62, .18, .30, 1.7), vec4(-.22, -.33, .25, .85), vec4(-.55, -.39, .13, 1.), vec4(-.08, .77, .30, .22), vec4(-.38, .02, .22, .8)
);
float seas(vec2 q) {
  float deep = 0., rough = .55 * noise(q * 5.) + .30 * noise(q * 13.) + .14 * noise(q * 31.) - .5;
  for (int i = 0; i < 11; i++) deep = max(deep, (i == 9 ? .45 : 1.) * smoothstep(1.2, .55, length((q - SEAS[i].xy) / vec2(1., SEAS[i].w)) / SEAS[i].z + rough));
  return deep * (.62 + .36 * noise(q * 9. + 5.));
}
// A young crater throws bright rays over everything around it.
float rays(vec2 q) {
  vec2 v = q - vec2(-.12, -.68);
  float r = length(v), a = atan(v.y, v.x);
  return smoothstep(.05, .035, abs(r - .045)) * .5 + pow(.5 + .5 * sin(a * 9. + 3. * noise(vec2(a * 2., 3.))), 4.) * smoothstep(1.1, .05, r) * .7;
}

// The sun, the moon or a pendant. Its dots are laid out like the seeds of a sunflower, so that they are the same distance from each other everywhere.
Mark disc(float n, float many, vec3 some, vec3 more) {
  vec4 at = u_data[4], how = u_data[5];
  float r = sqrt((n + .5) / many), a = n * 2.39996;
  vec2 q = r * vec2(cos(a), sin(a)) + how.y * (some.xy - .5) * 1.3 / sqrt(many);
  // The sun is brighter at its edge. The seas of the moon are dark, on both kinds of paper.
  float sun = mix(.74, 1., smoothstep(.55, 1., r)), deep = seas(q), bright = rays(q), ground = .22 * noise(q * 11.) + .12 * noise(q * 27.);
  float moon = mix(mix(.40, .92, deep) + ground - .25 * bright + .35 * smoothstep(.9, 1., r), mix(1.02, .42, deep) - ground + .25 * bright, u_dark);
  float weight = mix(sun, moon, how.y);
  if (how.w > 0.) {
    // Stripes of mist lie in front of its lower part, and get wider towards the water.
    float low = (q.y + 1.) * .5 / how.w, band = fract(low * 4. + .1 * sin(q.x * 2.6 + u_data[3].w * .15)), gap = mix(.96, .10, clamp(low, 0., 1.));
    if (low < 1.) weight *= smoothstep(gap - .05, gap + .05, band) * smoothstep(1.02, .95, band);
  }
  return Mark(vec3(at.xy + at.z * q, 0.), -1., at.w * weight, step(more.x, how.x));
}
// The light around it, which gets weaker further out.
Mark halo(vec3 some, vec3 more) {
  vec4 at = u_data[4], how = u_data[5];
  float far = 1.01 + 1.2 * some.x * some.x, a = some.y * 2. * PI, low = (far * sin(a) + 1.) * .5;
  return Mark(vec3(at.xy + at.z * far * vec2(cos(a), sin(a)), 0.), -1., at.w * how.z * mix(.95, .25, some.x) * (how.w > 0. ? smoothstep(how.w * .5, how.w + .1, low) : 1.), step(some.z, how.x));
}

// Rings on the water, where something has fallen into it.
Mark ring(uint id, vec3 some) {
  int which = int(id / 20u % ${RINGS}u);
  float r = u_data[7][which], much = u_data[8][which], a = some.x * 2. * PI;
  if (much <= 0.) return NOTHING;
  vec3 at = shot(u_data[6].xyz + vec3(cos(a), 0., sin(a)) * (r + (.012 + .02 * r) * (some.y + some.z - 1.)));
  return Mark(vec3(at.xy, 0.), -1., at.z > .05 ? much * (.75 + .25 * sin(a * 3. + float(which) * 2.)) : 0., step(some.z, u_data[9][which]));
}
// Light on the water, in short strokes that come and go. Below the sun there is a path of it.
Mark glitter(uint n, vec3 mine) {
  vec4 water = u_data[6];
  uint which = n / 9u;
  vec3 some = random(which + 30011u), more = random(which + 50021u);
  // Without looking up or down, the horizon would be in the middle.
  float up = u_data[2].z, horizon = u_data[2].w + u_data[0].w * up / max(sqrt(1. - up * up), .05), down = .02 + 1.55 * pow(some.y, 1.35), near = min(down, 1.);
  bool path = which % 5u > 1u;
  float x = path ? u_data[4].x + u_data[4].z * mix(.9, 1.25, near) * (some.x + more.x - 1.) : u_data[17].y * (some.x * 2. - 1.), t = u_data[3].w;
  // They get longer the closer they are, and thin out towards their ends.
  float along = mine.x * 2. - 1., long_ = mix(.022, .13, near) * mix(.6, 1.4, more.y), on = sin(t * mix(.5, 1.1, more.z) + more.x * 40.);
  vec2 p = vec2(x + along * long_ + .05 * sin(t * .4 + some.z * 30.), horizon - down + (mine.y - .5) * mix(.004, .016, near) * (1. - along * along));
  float weight = smoothstep(.0, .55, on) * (1. - .55 * along * along) * mix(.85, 1.1, near) * (path ? 1. : .6);
  return Mark(vec3(p, 0.), -1., weight * water.w * smoothstep(.97, .8, abs(up)), path ? step(some.z, u_data[5].x * .95) : 0.);
}

// Embers flicker on their way up. Each of them is three dots, so it has a short tail.
Mark ember(uint n) {
  vec4 box = u_data[10];
  uint which = n / 3u, tail = n % 3u;
  vec3 some = random(which + 70001u), more = random(which + 90001u);
  if (more.z > u_data[11].y) return NOTHING;
  float t = u_data[11].x - float(tail) * .035, a = t * (1.1 + more.y) + more.z * 40.;
  vec3 q = fract(some + vec3(.12, .55, .05) * t * mix(.65, 1.35, more.x) / box.w), side = min(q, 1. - q);
  vec3 at = shot(box.xyz + (q - .5) * box.w + .09 * vec3(sin(a), .25 * sin(a * 2. + 1.), cos(a * .8 + more.x * 6.)));
  float weight = smoothstep(0., .07, min(side.x, min(side.y, side.z))) * mix(1.3, .3, float(tail) / 2.) * (.55 + .45 * sin(t * 9. + more.y * 40.));
  // Close to the camera they would be blots.
  weight *= smoothstep(.25, .8, at.z) * min(1.25, sqrt(6. / max(at.z, 1.)));
  return Mark(vec3(at.xy, 0.), -1., at.z > .05 ? weight : 0., 1.);
}

Mark smoke(vec3 some, vec3 more) {
  vec4 how = u_data[13];
  vec2 p = vec2(some.x * 2. - 1., some.y * 2. - 1.) * vec2(u_data[17].y, 1.3);
  float t = how.y, thick = clouds(p * vec2(.75, 1.15) + vec2(1.4 * clouds(p * .6 + t * .05), -t * .32)), low = smoothstep(how.w, -1.2, p.y);
  float weight = smoothstep(.36, .72, thick) * mix(.35, 1., low) * mix(.8, .95, u_dark) * how.x;
  return Mark(vec3(p, 0.), -1., weight * mix(.55, 1.1, more.x), step(more.y, how.z * low * smoothstep(.4, .7, thick)));
}

// What a blade leaves in the air: brightest where it is now, and at its tip.
Mark arc(vec3 some, vec3 more) {
  vec4 c = u_data[14], u = u_data[15], v = u_data[16];
  float k = 1. - some.x * some.x, a = mix(u.w, v.w, k), out_ = 1. - more.x * more.x * mix(1., .35, k), r = mix(u_data[17].z, u_data[17].w, out_);
  vec3 at = shot(c.xyz + (u.xyz * cos(a) + v.xyz * sin(a)) * r);
  return Mark(vec3(at.xy, 0.), -1., at.z > .05 ? c.w * mix(.25, 1.35, k * k) * mix(.4, 1.1, out_) : 0., step(some.z, .3 + .5 * out_));
}

// Dust rolls away from a foot, and hangs in the air for a moment.
Mark dust(vec3 some, vec3 more) {
  vec4 at = u_data[18];
  if (at.w > 1.4) return NOTHING;
  float slow = 1. - exp(-at.w * 4.), a = some.x * 2. * PI, out_ = (.07 + .36 * slow) * sqrt(some.y);
  vec3 p = shot(at.xyz + vec3(cos(a) * out_, .015 + (.03 + .15 * slow) * more.x * more.y * (1.3 - some.y), sin(a) * out_ * .8));
  // From far away, all of it is in one small spot.
  float thin = min(1., 2.3 / max(p.z, .1));
  return Mark(vec3(p.xy, 0.), -1., p.z > .05 ? thin * mix(1.1, .62, u_dark) * mix(1., .45, some.y) * smoothstep(1.4, .1, at.w) * smoothstep(0., .05, at.w) : 0., 0.);
}

// Two eyes in the dark, with a bright ring around each pupil. They can close.
Mark eyes(uint id, vec3 some, vec3 more) {
  vec4 at = u_data[12];
  float open = u_data[19].x, side = id % 2u == 0u ? -1. : 1., weight, gold = 1.;
  vec2 p;
  if (id / 2u % 4u == 0u) {
    // The light around them.
    float a = some.x * 2. * PI, r = sqrt(-2. * log(max(some.y, 1e-4)));
    p = r * vec2(.34 * cos(a), .2 * sin(a));
    weight = mix(.75, .3, min(r * .5, 1.)) * mix(.3, 1., open);
  } else {
    // Of three random numbers, the one in the middle is more often near .5, just as an eye is higher there.
    float x = max(min(some.x, some.y), min(max(some.x, some.y), some.z)) * 2. - 1., lid = 1. - x * x, up = more.x;
    p = vec2(x * .5, mix(-.17, mix(-.15, .25, open), up) * lid + .05 * x * side);
    float r = length(p - vec2(0., .035)), iris = smoothstep(.195, .17, r), pupil = smoothstep(.09, .07, r) * step(.3, open);
    weight = mix(mix(.45, .36, u_dark), 1.25, max(iris, 1. - open));
    // The upper lid throws a shadow. Pupils are black on both kinds of paper.
    weight = mix(weight, mix(1.2, .3, u_dark), smoothstep(.86, .97, up) * open);
    weight = mix(weight, 1. - u_dark, pupil);
    gold = 1. - max(pupil, smoothstep(.86, .97, up) * open);
  }
  return Mark(vec3(at.xy + at.z * (p + vec2(side, 0.)), 0.), -1., at.w * weight, step(more.z, gold));
}

// There are words above the picture, and the page ends below it, so it's soft at both ends.
Mark soft(Mark m, float some) {
  m.weight *= smoothstep(0., .09, -u_data[17].x - abs(m.p.y) - .16 * some);
  return m;
}
// What a dot is part of. Whatever is not in the picture gives its dots to the smoke. The last one is true for those that came with the film.
Mark part(uint id, float many, bool ours) {
  uint kind = id % 20u, turn_ = id / 20u;
  vec3 some = random(id + 17u), more = random(id + 500009u);
  Mark m;
  if (kind < 9u && u_data[4].w > 0. && ours) m = disc(float(turn_ * 9u + kind), many * .45, some, more);
  else if (kind < 9u && u_data[4].w > 0.) m = halo(some, more);
  else if (kind < 11u && u_data[8] != vec4(0.)) m = ring(id, some);
  else if (kind < 14u && u_data[6].w > 0.) m = glitter(turn_ * 5u + kind - 9u, some);
  else if (kind > 13u && kind < 17u && u_data[11].y > 0.) m = ember(turn_ * 3u + kind - 14u);
  else if (kind == 17u && u_data[14].w > 0.) m = arc(some, more);
  else if (kind == 18u && u_data[12].w > 0.) m = eyes(turn_, some, more);
  else if (kind > 7u && kind < 14u && u_data[18].w > 0.) m = dust(some, more);
  else if (u_data[13].x > 0.) m = smoke(some, more);
  else return NOTHING;
  return soft(m, some.z);
}
// More than half of those that came with the film are only for smoke. There can be a lot of it.
Mark sky(uint id, float many) {
  float first = many * .45;
  if (float(id) < first) return part(id, first, true);
  if (u_data[13].x <= 0.) return NOTHING;
  vec3 some = random(id + 17u);
  return soft(smoke(some, random(id + 500009u)), some.z);
}
`;

/** For the dots that come from the other pages. */
export const place = /* glsl */ `
#define ONCE
Mark place(float t) {
  jump = u_since > 1.3;
  loose = 0.;
  Mark m = part(uint(gl_VertexID), 16000., false);
  // They have to stay somewhere, even if nobody can see them.
  m.p.xy = clamp(m.p.xy, -40., 40.);
  return m;
}
`;
