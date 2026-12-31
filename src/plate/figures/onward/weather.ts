// The weather: whatever flies through the air of a world, and what is far behind everything. The shader works out where every drop,
// every spark and every star is, for the dots that all drawings share and for the many more that the film brings along. They have
// their place in the world like everything else, so they pass in front of him as well as behind him.

import { EDGE } from '../../film/shaders';
import type { Camera } from '../../film/space';
import type { Stipple, Vec3 } from '../../stipple';

/** Rows of four numbers for the shader: first the camera and the front, and then the same number of them for the world ahead of the front and for the one behind it. Each of them has room for this many kinds of weather at once. */
export const SHARED = 6, KINDS = 6, ROWS = 3;
const OWN = KINDS * ROWS;
export const data = new Float32Array((SHARED + 2 * OWN) * 4);
/** Trails stay together, so this many dots always belong to the same kind. Their number in a trail has to divide it. */
const TOGETHER = 240;
/** The kinds, as the shader knows them. */
const FLURRY = 0, BURST = 1, STREAM = 2, STARS = 3, BEAMS = 4, SUN = 5, RINGS = 6;

const used = [0, 0];
const put = (row: number, ...numbers: readonly number[]) => data.set(numbers, row * 4);

/** What all kinds have in common. */
interface Weather {
  /** Which part of all dots they get, from 0 to 1. */
  much: number;
  /** How large the dots are, and how many of them have the accent colour. */
  large?: number;
  accent?: number;
  /** Of how many dots each trail is made. */
  dots?: number;
}

/** Something that flies through the air many times: drops, flakes, grains of sand, embers, bubbles. */
export interface Flurry extends Weather {
  /** Where they go in a second, in metres, if he stood still. The wind is always in his face, so x is below 0. */
  way: Vec3;
  /** How long their trails are, in seconds. On the page, their dots are never far apart. */
  trail?: number;
  /** How far they stray from their way, in metres. */
  stray?: number;
  /** Whether they come in gusts, from 0 (never) to 1 (there is nothing between two of them). */
  gusts?: number;
  /** How large the box of air is that they are in. Whoever leaves it comes in again on the other side. */
  box?: Vec3;
  /** How high the ground is, for whatever is blown along it. The box stands on it then. Otherwise it's around the place that the camera looks at. */
  bed?: number;
}

/** Something that is thrown into the air and falls down again: earth, water, dust, sparks. */
export interface Burst extends Weather {
  at: Vec3;
  /** How long ago that was, in seconds, or `true` for a fountain that never stops. */
  age: number | true;
  /** How fast it goes upwards and to all sides, in metres a second, and for how many seconds it can be seen. */
  up: number;
  wide: number;
  life: number;
  /** How strongly it's pulled down again, compared to the earth (below 0 it rises), how much of the wind it gets, and how long its trails are, in seconds. With 0 for those, each of them is a bubble. */
  falls?: number;
  blown?: number;
  trail?: number;
}

/** Fire that is breathed at somebody with a shield. It splits there, and goes by on all sides. */
export interface Stream extends Weather {
  from: Vec3;
  /** Where the middle of the shield is, and how wide it is. */
  to: Vec3;
  shield: number;
  /** How far it has come, in metres, and how wide it gets. */
  far: number;
  wide: number;
}

export const weather = {
  /** Every frame starts with clear skies. */
  clear(bottom: number, half: number, time: number): void {
    data.fill(0);
    used.fill(0);
    put(5, bottom, half, time % 4096, 0);
  },
  camera({ eye, look, lens, shift }: Camera): void {
    put(0, eye[0], eye[1], eye[2], lens);
    put(1, look[0], look[1], look[2], shift[0]);
    put(2, look[3], look[4], look[5], shift[1]);
    put(3, look[6], look[7], look[8], 0);
  },
  /** Where the front is on the page, and how far it leans. `dust` is how many of the dots without a place go along with it. */
  front(x: number, lean: number, dust: number): void {
    put(4, x, dust, lean, 0);
  },
  flurry(side: number, { way, trail = 0, dots = 1, much, large = 1, stray = 0, gusts = 0, accent = 0, box: [wide, high, deep] = [15, 8, 15], bed }: Flurry): void {
    // A box that stands on the ground has a height below 0, and that ground shares its place with the accent colour, in centimetres and always above 0. How far they stray is less than a metre, so there is room for the gusts too.
    kind(side, FLURRY, dots, [...way, trail], [wide, bed === undefined ? high : -high, deep, much], [large, Math.min(0.999, stray) + Math.round(gusts * 10), Math.min(0.999, accent) + (bed === undefined ? 0 : Math.round((bed + 50) * 100))]);
  },
  burst(side: number, { at, age, up, wide, life, falls = 1, blown = 0.3, trail = 0.05, dots = 6, much, large = 1, accent = 0 }: Burst): void {
    if (age !== true && (age < 0 || age > life)) return;
    // Two numbers share one place here: whole parts and what comes after the point.
    kind(side, BURST, dots, [...at, age === true ? -1 : age], [up, wide, life, much], [large, Math.min(0.999, trail) + Math.round(falls * 100), accent + Math.round(blown * 100)]);
  },
  stream(side: number, { from, to, shield, far, wide, dots = 5, much, large = 1, accent = 0.9 }: Stream): void {
    kind(side, STREAM, dots, [...from, far], [...to, much], [large, shield + Math.round(wide * 100), accent]);
  },
  /** Stars all over the sky. They go round a pole that far up, by so many radians. */
  stars(side: number, { turned = 0, much, large = 1, accent = 0 }: Weather & { turned?: number }): void {
    kind(side, STARS, 1, [turned, 0, 0, 0], [0, 0, 0, much], [large, 0, accent]);
  },
  /** Light that comes down in beams: from which place on the page, how strong it is there, and how far it reaches. */
  beams(side: number, { x, y, reach, much, large = 1, accent = 0 }: Weather & { x: number; y: number; reach: number }): void {
    kind(side, BEAMS, 1, [x, y, reach, 0], [0, 0, 0, much], [large, 0, accent]);
  },
  /** Rings on water that is so high, wherever a drop falls into it. */
  rings(side: number, { bed, wide = 15, deep = 13, r, dots = 24, much, large = 1, accent = 0 }: Weather & { bed: number; wide?: number; deep?: number; r: number }): void {
    kind(side, RINGS, dots, [bed, wide, deep, r], [0, 0, 0, much], [large, 0, accent]);
  },
  /** A sun or a moon in a certain direction, how large it is on the page, and how far the light around it goes. If it's only a lamp, `away` is how many metres. */
  sun(side: number, { way, r, glow = 0, away = 0, much, large = 1, accent = 0 }: Weather & { way: Vec3; r: number; glow?: number; away?: number }): void {
    kind(side, SUN, 1, [...way, r], [glow, away, 0, much], [large, 0, accent]);
  },
};

/** Gives one kind of weather to the world ahead of the front (0) or behind it (1). */
function kind(side: number, which: number, dots: number, ...rows: readonly (readonly number[])[]): void {
  const row = SHARED + side * OWN + used[side]++ * ROWS;
  if (used[side] > KINDS || TOGETHER % dots) throw new Error('This weather has too many kinds, or trails that fall apart.');
  rows.forEach((numbers, i) => put(row + i, ...numbers));
  data[(row + 2) * 4 + 3] = dots + 1000 * which;
}

/** The shader gives every dot its place, so it doesn't matter where they are at first. */
export function build(s: Stipple): void {
  for (let i = s.count; i > 0; i--) s.dot(0, [0, 0, 0]);
}

/** Works for the shared dots and for the many more that the film brings along: `sky(id, many)` is one of those. */
export const glsl = /* glsl */ `
#define DEEP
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

// Where a place in the world turns up on the page, and how far away it is.
vec3 seen(vec3 v) { return vec3(v.xy * u_data[0].w / max(-v.z, .02) + vec2(u_data[1].w, u_data[2].w), -v.z); }
vec3 shot(vec3 p) { return seen(mat3(u_data[1].xyz, u_data[2].xyz, u_data[3].xyz) * (p - u_data[0].xyz)); }
// The same for something so far away that only its direction matters.
vec3 behind(vec3 way) {
  vec3 at = seen(mat3(u_data[1].xyz, u_data[2].xyz, u_data[3].xyz) * way);
  return vec3(at.xy, at.z > .02 ? 1000. : -1.);
}
// Close to the camera a dot is larger, and right in front of it, it would be a blot.
float close(float far) { return clamp(6. / max(far, .1), .5, 1.9) * smoothstep(.5, 1.4, far); }

// Every dot belongs to a trail, even if it's the only one in there: how many there are, where it is among them, from 0 at the front to 1, and what luck has given to that trail.
float tail, back;
vec3 some, more;

// One dot of a drop, a flake or a grain, on its way through a box of air that goes along with the camera.
Mark flurry(vec4 way, vec4 box, vec4 how) {
  float t = u_data[5].z;
  vec3 ahead = -vec3(u_data[1].z, u_data[2].z, u_data[3].z), size = abs(box.xyz), middle = u_data[0].xyz + ahead * size.z * .5, moved = way.xyz * mix(.8, 1.25, more.x);
  if (box.y < 0.) middle.y = floor(how.z) * .01 - 50. + size.y * .5;
  vec3 q = fract(some + (moved * t - middle) / size), p = middle + (q - .5) * size;
  p += fract(how.y) * vec3(sin(t * mix(1., 2.2, more.y) + some.y * 40.), .7 * sin(t * mix(1.2, 2.6, more.z) + some.x * 50.), cos(t * mix(.8, 1.9, more.x) + some.z * 60.));
  // Close to the camera a trail would fall apart into single dots, so there it's shorter.
  float trail = way.w * min(1., .0075 * tail * max(shot(p).z, .1) / (u_data[0].w * length(moved) * way.w + 1e-4));
  vec3 at = shot(p - moved * trail * back), side = min(q, 1. - q);
  float weight = how.x * close(at.z) * mix(1., .3, back) * mix(.75, 1.2, more.y) * smoothstep(0., .06, min(side.x, min(box.y < 0. ? (1. - q.y) * 2. : side.y, side.z)));
  // Gusts go along with the wind, like curtains. Along the ground they are long and thin.
  vec2 gust = vec2(p.x - way.x * t, p.z) * (box.y < 0. ? vec2(.16, .95) : vec2(.24, .17)) + vec2(.3 * p.y, .35 * sin(p.x * .4 + t * .5));
  weight *= mix(1., 1.6 * smoothstep(.30, .72, noise(gust)), floor(how.y) * .1);
  return Mark(at, -1., at.z > .05 ? weight : 0., step(more.z, fract(how.z)));
}

// Something that was thrown up, and what it leaves behind it on its way.
Mark burst(vec4 from, vec4 way, vec4 how) {
  float life = way.z * mix(.5, 1., more.z), falls = floor(how.y) * .01, blown = floor(how.z) * .01;
  // They don't all leave at the same moment, or from the same spot. That would be a solid block at first.
  float age = from.w < 0. ? fract(some.x * 7.13 + u_data[5].z / life) * life : from.w, late = .12 * fract(some.y * 37.7), t = age - late - back * fract(how.y);
  float a = 2. * PI * some.x, out_ = way.y * sqrt(some.y), up = way.x * mix(.2, 1., pow(some.z, .8)) * (1. - .55 * some.y);
  // Most of it flies in clumps, some of them much further than others. The air slows it down: first of all whatever is fast.
  float gone = (1. - exp(-1.1 * t)) / 1.1 * mix(.5, 1.25, smoothstep(.2, .8, noise(vec2(a * 2.2, some.z * 5.) + from.xz)));
  vec3 p = from.xyz + vec3(cos(a) * out_, up, sin(a) * out_) * gone + (.07 * way.y + .05) * sqrt(some.y) * vec3(cos(a), 0., sin(a)) - vec3(blown * 4. * t * t, 4.9 * falls * t * t, 0.);
  vec3 at = shot(p);
  // Without a trail it's a bubble, and all of its dots are on the ring that can be seen of it.
  if (tail > 1. && fract(how.y) < .001) {
    float turned = 2. * PI * (back + some.z), wobble = 1. + .12 * sin(2. * turned + age * 9. + some.x * 6.);
    at.xy += mix(.006, .030, more.x * more.x) * (.7 + .5 * age / life) * wobble * u_data[0].w / max(at.z, .3) * vec2(cos(turned), sin(turned));
    back = .5 + .5 * sin(turned + .8);
  }
  float weight = how.x * close(at.z) * mix(1., .35, back) * mix(.6, 1.3, more.x) * smoothstep(1., .55, age / life) * smoothstep(0., .12, age - late);
  // Before it leaves the ground, and once it's back there, it's gone.
  bool flies = t >= 0. && p.y > from.y - .03;
  return Mark(at, -1., flies && at.z > .05 ? weight : 0., step(more.y, fract(how.z)));
}

// Fire on its way from a mouth to a shield, and around it.
Mark stream(vec4 from, vec4 to, vec4 how) {
  float t = u_data[5].z, shield = fract(how.y), wide = floor(how.y) * .01, long_ = length(to.xyz - from.xyz), all = long_ + 7.;
  float u = fract(some.x + t * mix(.9, 1.35, more.x) * 13. / all) * all - back * tail * .035;
  vec3 z = (to.xyz - from.xyz) / long_, x = normalize(cross(vec3(0., 1., 0.), z)), y = cross(z, x);
  float past = u - long_, a = 2. * PI * some.y + u * .7 + t * 2., r = mix(.22, wide, pow(clamp(u / long_, 0., 1.), .75)) * sqrt(some.z);
  // It billows, more and more, and nothing of it gets through the shield.
  r *= 1. + .45 * sin(u * 2.1 - t * 21. + a * 2.) * min(u * .3, 1.);
  float open = smoothstep(-1.1, .12, past);
  r = sqrt(r * r + shield * shield * 1.35 * open * exp(-max(past, 0.) * .16));
  // Behind it there is only one way to go: along the ground, and up.
  vec3 middle = past < 0. ? from.xyz + z * u : to.xyz + mix(z, normalize(vec3(z.x, .10, z.z)), smoothstep(0., 1.2, past)) * past;
  vec3 p = middle + (cos(a) * x + sin(a) * y) * r + vec3(0., .05 * past * past * step(0., past), 0.);
  p.y = max(p.y, .03 + .1 * more.z);
  vec3 at = shot(p);
  float tongue = .5 + .5 * sin(u * 3.3 - t * 34. + some.y * 5.), weight = how.x * close(at.z) * mix(.45, 1.25, tongue) * smoothstep(from.w, from.w - 1.5, u) * smoothstep(7., 1., past) * step(0., u);
  return Mark(at, -1., at.z > .05 ? weight : 0., step(more.y, how.z));
}

// Stars, all over the sky.
Mark stars(vec4 how, float turned) {
  float up = some.y * 2. - 1., a = 2. * PI * some.x + turned, flat_ = sqrt(1. - up * up), shine = pow(more.x, 7.);
  // There are more of them along one band.
  float band = step(more.z, .35 + .65 * smoothstep(.42, .0, abs(up * .7 + flat_ * cos(a + .6) * .7 + .08 * sin(a * 7.))));
  return Mark(behind(vec3(flat_ * cos(a), up, flat_ * sin(a))), -1., band * how.x * mix(.32, 1.7, shine), step(more.y, how.z));
}

// Light that falls into the water from above, in beams that never stand still.
Mark beams(vec4 from, vec4 how) {
  vec2 p = (some.xy * 2. - 1.) * vec2(u_data[5].y + .2, 1.2), v = p - from.xy;
  float r = length(v), a = atan(v.x, -v.y), t = u_data[5].z;
  float ray = smoothstep(.42, .85, noise(vec2(a * 9. + t * .10, t * .13 + 3.))) * .75 + smoothstep(.5, .9, noise(vec2(a * 23. - t * .16, 9. + t * .2))) * .45;
  return Mark(vec3(p, 1000.), -1., step(some.z, ray * smoothstep(from.z, .1, r) * smoothstep(1.35, .5, abs(a))) * how.x * mix(.95, .5, r / from.z), 0.);
}

// One dot of a ring on the water. Every time it has faded, the next drop falls somewhere else.
Mark rings(vec4 box, vec4 how, uint which) {
  float life = mix(.45, .95, some.z), beat = u_data[5].z / life + some.x * 7.3, age = fract(beat);
  vec3 drop = random(which * 31u + uint(floor(beat)) + 5u), ahead = -vec3(u_data[1].z, u_data[2].z, u_data[3].z);
  vec2 size = box.yz, middle = u_data[0].xz + ahead.xz * size.y * .5, p = middle + (fract(drop.xy - middle / size) - .5) * size;
  float r = box.w * mix(.35, 1.2, drop.z) * sqrt(age + .01), a = 2. * PI * (back + some.y);
  vec3 at = shot(vec3(p.x + r * cos(a), box.x, p.y + r * sin(a)));
  return Mark(at, -1., at.z > .05 ? how.x * close(at.z) * mix(1.1, .25, age) * smoothstep(1., .7, age) : 0., 0.);
}

// A sun or a moon, laid out like the seeds of a sunflower, and the light around it.
Mark sun(vec4 way, vec4 light, vec4 how) {
  vec3 at = behind(way.xyz);
  if (at.z > 0. && light.y > 0.) at.z = light.y;
  bool glows = light.x > 0. && some.x > .55;
  float r = glows ? 1. + light.x * some.y * some.y : sqrt(more.x), a = 2. * PI * some.z;
  float weight = glows ? mix(.8, .3, some.y) : mix(.8, 1.15, r * r);
  return Mark(vec3(at.xy + r * way.w * vec2(cos(a), sin(a)), at.z), -1., at.z > 0. ? how.x * weight : 0., step(glows ? some.y * .8 + .1 : more.y, how.z));
}

// How far behind the front a place on the page is, in units of the page. It's the same line that cuts through the sculptures (see FRONT in film/shaders.ts).
${EDGE}

// What a dot is in one of the two worlds. The loop only finds out which kind of weather it belongs to.
Mark part(int row, uint id) {
  float luck = fract(float(id / ${TOGETHER}u) * .61803399);
  int i = 0;
  for (; i < ${KINDS}; i++) {
    luck -= u_data[row + i * ${ROWS} + 1].w;
    if (luck < 0.) break;
  }
  if (i == ${KINDS}) return NOTHING;
  row += i * ${ROWS};
  vec4 a = u_data[row], b = u_data[row + 1], c = u_data[row + 2];
  int kind = int(c.w) / 1000;
  uint many = uint(int(c.w) - kind * 1000), which = id / many;
  tail = float(many);
  back = float(id % many) / tail;
  some = random(which + 17u);
  more = random(which + 500009u);
  if (kind == ${FLURRY}) return flurry(a, b, c);
  if (kind == ${BURST}) return burst(a, b, c);
  if (kind == ${STREAM}) return stream(a, b, c);
  if (kind == ${STARS}) return stars(c, a.x);
  if (kind == ${BEAMS}) return beams(a, c);
  if (kind == ${RINGS}) return rings(a, c, which);
  return sun(a, b, c);
}

// There are words above the picture, and the page ends below it, so it's soft at both ends.
Mark soft(Mark m, float some) {
  m.weight *= smoothstep(0., .09, -u_data[5].x - abs(m.p.y) - .16 * some);
  return m;
}
// Both worlds have their own weather, and the front is where one of them ends and the other one begins.
Mark world(uint id) {
  vec4 front = u_data[4];
  float t = u_data[5].z;
  // How many of them there are is only known here. With two calls, or a loop that always goes round twice, Windows writes all of the weather into it twice, and that takes seconds.
  int worlds = front.y == 0. ? 1 : 2;
  for (int side = 0; side < worlds; side++) {
    Mark m = part(${SHARED} + side * ${OWN}, id);
    if (worlds == 1 || (m.weight > 0. && line(m.p.xy, front.x, front.z, t) * float(side * 2 - 1) > 0.)) return m;
  }
  // The others are its dust. It flies along the front and whirls up behind it.
  vec3 some = random(id + 31337u), more = random(id + 7001u);
  if (some.x > front.y) return NOTHING;
  float age = fract(some.y + t * mix(.5, 1.1, more.x)), high = mix(-1.2, 1.2, fract(some.z + .3 * age)), way = pow(more.y, 2.2);
  vec2 at = vec2(front.x + front.z * high + .55 * way * (more.z < .3 ? -1. : 1.), high);
  at += .13 * vec2(sin(at.y * 7. + t * 6. + more.x * 3.), cos(at.x * 8. - t * 8. + more.z * 3.)) * (.3 + way);
  return Mark(vec3(at, 0.), -1., (1. - way) * sin(PI * age) * mix(.5, 1.3, more.z), 0.);
}
Mark sky(uint id, float many) {
  return soft(world(id), random(id + 90001u).x);
}
`;

/** For the dots that come from the other pages. */
export const place = /* glsl */ `
#define ONCE
Mark place(float t) {
  jump = u_since > 1.3;
  loose = 0.;
  Mark m = soft(world(uint(gl_VertexID)), 0.);
  // They have to stay somewhere, even if nobody can see them.
  m.p = vec3(clamp(m.p.xy, -40., 40.), 0.);
  return m;
}
`;
