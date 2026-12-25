// What is behind it all: light that winds around Vishnu, and inside of him the stars. Nothing of this was sculpted. The shader
// works out where every dot is, for the dots that all drawings share and for the many more that the film brings along.

import { during, ease, type Camera } from '../../film/space';
import type { Stipple } from '../../stipple';
import { SONG } from './scenes/desk';
import { REACH, type Backdrop, type Window } from './scenes/scene';
import { SHADOW } from './scenes/space';

const PI = Math.PI;

/** The loops of light around him: how far each band is from the middle, how far it swings, how often, and which way it turns. */
const BANDS = [
  { r: 0.45, swing: 0.055, waves: 12, way: 1 },
  { r: 0.6, swing: 0.06, waves: 16, way: -1 },
  { r: 0.79, swing: 0.1, waves: 18, way: 1 },
  { r: 1.04, swing: 0.11, waves: 26, way: -1 },
  { r: 1.36, swing: 0.16, waves: 30, way: 1 },
  { r: 1.76, swing: 0.18, waves: 42, way: -1 },
  { r: 2.25, swing: 0.24, waves: 48, way: 1 },
];
/** Every band is a plait of this many strands. */
const STRANDS = 3;

export function build(s: Stipple): void {
  const all = BANDS.reduce((sum, { r }) => sum + r, 0), had = s.left;
  let sum = 0, i = 0;
  for (const [band, { r }] of BANDS.entries()) {
    sum += r;
    const many = Math.round((had * sum) / all) - i;
    for (let k = 0; k < many; k++, i++) {
      // Strand after strand, once around him each.
      const along = (k * STRANDS) / many, a = (along % 1) * 2 - 1;
      s.dot(0, [0.95 + r * Math.cos(a * PI), 0.45 + r * Math.sin(a * PI), 0], { store: [r, a, Math.floor(along) / STRANDS], order: band });
    }
  }
}

/** What the dots can be, and what the shader calls it. */
const KINDS = { halo: 0, stars: 1, galaxy: 2, hole: 3, launch: 4, none: 5 } as const;
export type Kind = keyof typeof KINDS;

/** How a black hole turns into a planet, with the sun behind it. As long as nothing happens to it, all of this is 0. */
export interface Dawn {
  /** How far above its disc we are: 0 is almost level with it, and 1 is right above it. */
  above: number;
  /** How much further out its disc is than it was, and how far it leans to the side. */
  out: number;
  lean: number;
  /** Where the sun will come up, as an angle, and how much of the light in the ring has gathered there. */
  sun: number;
  gathered: number;
  /** How much of its disc, of the ring and of its shadow has already turned into stars. */
  disc: number;
  ring: number;
  shadow: number;
}
const NIGHT: Dawn = { above: 0, out: 0, lean: 0, sun: 0, gathered: 0, disc: 0, ring: 0, shadow: 0 };
/** How far the stars have lined up as the tracks of a song, from 0 to 1, and up to where it has been played: how far right that is, on the desk with the screen. */
export interface Song {
  lined: number;
  played: number;
}

/** The numbers the shader reads. Some of the dots can already be something else while the rest still are what they were. */
export const data = new Float32Array(80);

function put(row: number, a: number, b: number, c: number, d: number): void {
  data[row * 4] = a;
  data[row * 4 + 1] = b;
  data[row * 4 + 2] = c;
  data[row * 4 + 3] = d;
}

/** The way of a rocket: how high it gets in so many seconds. It's slow at first. */
const CLIMB = { high: 16, long: 2.3, power: 2.4 };
/** Its engines are on for this long before it moves. */
const COUNTDOWN = 0.4;
/** How high it is, so long after its engines came on. */
export const climb = (t: number) => CLIMB.high * during(t - COUNTDOWN, 0, CLIMB.long) ** CLIMB.power;

export const sky = {
  camera({ eye, look, lens, shift }: Camera): void {
    put(0, eye[0], eye[1], eye[2], lens);
    put(1, look[0], look[1], look[2], shift[0]);
    put(2, look[3], look[4], look[5], shift[1]);
    put(3, look[6], look[7], look[8], 0);
  },
  /** Where the middle of the halo is, how strong it is, how far its light has turned, and how wide it is: 1 is for everybody. */
  halo(x: number, y: number, z: number, strength: number, swirl: number, wide: number): void {
    put(4, x, y, z, strength);
    put(5, swirl, wide, 0, 0);
  },
  /** A wave that runs outwards: how far it is, and how strong. */
  wave(far: number, strength: number): void {
    put(6, far, strength, 0, 0);
  },
  /** Where the engines of a rocket are before it takes off, and how long they have been on. */
  launch(x: number, y: number, z: number, t: number): void {
    put(16, x, y, z, t);
  },
  /** Where the picture ends below, for whatever has to end there too, and how many CSS pixels a unit of the page is. */
  page(bottom: number, unit: number): void {
    data.set([bottom, unit], 17 * 4);
  },
  /** How far we have flown. */
  flight(flown: number): void {
    put(9, flown, 0, 0, 0);
  },
  /** How many of the dots belong to the second one of two pictures, from 0 to 1. If that changes slowly, they go over one by one. */
  share(much: number): void {
    data[17 * 4 + 2] = much;
  },
  /**
   * What the dots are, how long that has been so, how large and how strong it is, how much the stars stretch, and where its
   * middle is. It can only be seen on one side of a window. There can be two of these at once, and they share the dots.
   * In a small window, everything around the middle of a galaxy is close together. So on paper it's dark in there until we come closer.
   */
  is(which: 0 | 1, { kind, t = 0, size = 1, strength = 1, speed = 0, dawn = NIGHT, song }: Backdrop, x: number, y: number, window?: Window, side = 0): void {
    put(7 + which, KINDS[kind], t, size, strength);
    put(10 + which, x, y, speed, side);
    put(12 + which, window?.x ?? 0, window?.y ?? 0, window?.w ?? 0, window?.h ?? 0);
    put(14 + which, window?.corner ?? 0, kind === 'galaxy' && window && side > 0 ? 1 - ease(during(window.w, 0.5, 2.4)) : 0, song?.lined ?? 0, song?.played ?? 0);
    if (kind !== 'hole') return;
    put(18, dawn.above, dawn.out, dawn.lean, dawn.disc);
    put(19, dawn.gathered, dawn.sun, dawn.ring, dawn.shadow);
  },
};

/** Works for the shared dots and for the ones of the film: `sky(id, many)` is one of `many`. */
export const glsl = /* glsl */ `
const float PI = 3.14159265, SHADOW = ${SHADOW.toFixed(2)};

vec3 random(uint n) {
  uvec3 v = uvec3(n, n ^ 0x9e3779b9u, n + 77u) * 1664525u + 1013904223u;
  v += v.yzx * v.zxy;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3(v) / 4294967295.;
}

// Every dot has three numbers of its own for what follows.
vec3 luck(uint id) { return random(id + 17u); }

// Two pictures can share the dots. Above 0, this one belongs to the second of them, and between -1 and 1 it's about to go over.
float side(vec3 luck) {
  float share = u_data[17].z;
  return (share - luck.x) / clamp(.5 * min(share, 1. - share), .001, .08);
}

// There are words below the picture, so it ends softly there.
float ends(vec3 luck, float y) { return smoothstep(0., .05, y - u_data[17].x - .26 * luck.z); }

// How high the rocket is, so long after its engines came on (see climb above).
float climb(float t) { return ${CLIMB.high.toFixed(1)} * pow(clamp((t - ${COUNTDOWN.toFixed(2)}) / ${CLIMB.long.toFixed(1)}, 0., 1.), ${CLIMB.power.toFixed(1)}); }

// Where a place in the world turns up on the page, and how far away it is.
vec3 shot(vec3 p) {
  vec3 v = mat3(u_data[1].xyz, u_data[2].xyz, u_data[3].xyz) * (p - u_data[0].xyz);
  return vec3(v.xy * u_data[0].w / max(-v.z, .02) + vec2(u_data[1].w, u_data[2].w), -v.z);
}

// A place in the halo. Around him alone it's round. Around everybody else it starts further out, and is as wide as the screen.
vec3 around(float r, float a) {
  return shot(u_data[4].xyz + vec3(vec2(cos(a), sin(a)) * mix(vec2(r), vec2(2.4, 1.3) + r * vec2(2.1, 1.05), u_data[5].y), 0.));
}
float wave(float r) { return exp(-pow((r - u_data[6].x) / .16, 2.)) * u_data[6].y; }

// Rays, made of dots that are all equally far from each other and of different sizes: ring number n has 6 n of them.
Mark rays(uint id, float many) {
  float i = float(id), ring = ceil((sqrt(9. + 12. * (i + 1.)) - 3.) / 6.), rings = sqrt(many / 3.);
  float r = ring / rings * 2.6, a = (i - 3. * ring * (ring - 1.)) / (6. * ring) * 2. * PI;
  vec3 at = around(r, a);
  float t = u_data[5].x, bent = 2.4 * log(r + .3), wide = u_data[5].y;
  float one = .5 + .5 * cos(a * 16. + bent * 2. - t), two = .5 + .5 * cos(a * 16. - bent * 3. + t * .7), rings2 = .5 + .5 * cos(r * 26. - t * 3.);
  float much = one * one * mix(.35, 1., two) * mix(1., rings2, .25 + .5 * wide);
  much = much * mix(exp(-r * 1.5) * 1.7, .8 * exp(-r * .5), wide) + wave(r);
  return Mark(vec3(at.xy, 0.), -1., at.z > .05 ? sqrt(clamp(much, 0., 1.)) * u_data[4].w * smoothstep(2.6, 1.9, r) * step(i, many) : 0., step(wave(r), .5) * step(.3, one));
}

// Stars fly past. A few dots share each of them, so that it can turn into a line.
Mark star(uint id, float stretch) {
  uint which = id / 6u;
  vec3 some = random(which + 11u), more = random(which + 5u);
  float tail = float(id % 6u) / 5.;
  float far = fract(some.z - u_data[9].x) + .03 + tail * stretch * .12, near = 1. / far;
  vec2 way = (some.xy * 2. - 1.) * vec2(1.3, .66);
  way += .03 * normalize(way + 1e-4);
  float bright = more.x * more.x, weight = mix(.3, 1.25, bright) * smoothstep(1.05, .6, far) * mix(.75, 1.5, smoothstep(.5, .05, far)) * mix(1., .4, tail);
  // Without speed, all dots of a star would be in the same place.
  weight *= tail > 0. ? smoothstep(.02, .2, stretch) : 1.;
  return Mark(vec3(way * near, 0.), -1., weight, step(.84, more.y));
}

// The stars line up as the tracks of a song, exactly where the screen on the desk has them, and a line runs across. Whatever it has
// passed is gone, because by then the screen is there.
Mark note(uint id, Mark m, vec2 middle, float lined, float played) {
  // Only the first dot of every star can be seen when they stand still.
  if (id % 6u > 0u) return m;
  vec3 some = random(id + 120u), more = random(id + 240u);
  float track = floor(some.x * ${SONG.tracks.toFixed(1)}), bar = floor(some.y * ${SONG.bars.toFixed(1)}), late = some.y;
  vec3 at = vec3(${SONG.at.map(n => n.toFixed(3)).join(', ')}) + vec3((bar + (some.z - .5) * .74) * ${SONG.bar.toFixed(5)}, track * ${SONG.track.toFixed(3)}, 0.);
  at.y += (more.x - .5) * (.009 + .073 * abs(sin(bar * .091 + track * 4.) * cos(bar * .174 + track)) * (.32 + .68 * fract(sin(bar * 12.99 + track * 78.23) * 43758.55)));
  bool line = more.z < .06;
  if (line) {
    at.xy = vec2(played + (some.z - .5) * .005, ${(SONG.at[1] + 1.5 * SONG.track).toFixed(3)} + (more.x - .5) * .6);
    late = 1.;
  }
  vec3 to = shot(at);
  // They come one after the other, the first bars first and the line last, and all of them swing in from the side.
  float go = clamp(lined * 1.8 - .55 * late - .25 * more.y, 0., 1.);
  go = go * go * (3. - 2. * go);
  vec2 way = m.p.xy + middle - to.xy;
  way *= min(1., 6. / (length(way) + 1e-3)) * (1. - go);
  m.p.xy = to.xy - middle + turn((more.y < .5 ? 1.1 : -1.1) * go * (1. - go)) * way;
  // Where the picture ends in a very wide window, the line ends too.
  float there = line ? smoothstep(${REACH.toFixed(1)}, ${(REACH - 0.9).toFixed(1)}, abs(to.x)) : smoothstep(played - .01, played + .01, at.x);
  m.weight = mix(m.weight, 1.05 * there, go);
  m.accent = mix(m.accent, float(track == 1. && !line), step(more.x, go));
  return m;
}

// Two arms that wind around a bright middle, with clusters of young stars in them. We fly right into it.
Mark galaxy(uint id, float t, float size) {
  vec3 some = random(id + 40u), more = random(id + 900000u), group = random(id / 24u + 5000u);
  uint kind = id % 16u;
  bool core = kind < 4u, dust = kind > 13u;
  float r = core ? .26 * pow(some.x, 1.7) : .07 + .95 * pow(some.x, 1.15);
  float spread = (some.y + more.y - 1.) * (dust ? 1.8 : .5), a;
  if (kind > 9u && !dust) {
    // A cluster.
    r = .1 + .9 * group.x;
    spread = (group.y - .5) * .42 + (some.y + more.y - 1.) * .05 / r;
    r += (some.x + more.x - 1.) * .035;
  }
  float arm = step(.5, group.z) * PI - 2.5 * log(r);
  a = (core ? some.y * 2. * PI : arm + spread) + .45 * t / (r + .28);
  vec3 p = vec3(r * cos(a), (some.z + more.z - 1.) * (core ? .1 * (1. - r) : .015 + .02 * r), r * sin(a)) * 2.6;
  p.yz = turn(-1.08 + .1 * t) * p.yz;
  p.xy = turn(-.3) * p.xy;
  float far = max(3.1 / max(size, .001) - p.z, .02);
  float weight = mix(.35, 1.1, more.x * more.x) * mix(1.25, .6, r) * (dust ? .45 : 1.) * smoothstep(.02, .3, far) * min(1.6, sqrt(3.1 / far));
  return Mark(vec3(p.xy * 3.1 / far, 0.), -1., weight, core ? step(.3, more.z) : kind > 9u && !dust ? step(.72, group.z * 2. - floor(group.z * 2.)) : step(.96, more.y));
}

// Gravity bends light, so whatever is behind the hole looks further away from it than it is. Some of it even comes around the other
// side. Everything is measured in the size of the hole's shadow. Later we rise above the disc and fly through it (see Dawn).
Mark hole(uint id, float many, float t, float size) {
  vec3 some = random(id + 7u), more = random(id + 500000u);
  // How far above the disc we are, how much further out it is, and how far it leans. How much of the ring has gathered, and where.
  vec4 disc = u_data[18], ring = u_data[19];
  uint kind = id % 20u;
  vec2 q;
  float weight, accent = 0.;
  if (kind < 5u) {
    // On paper it's the darkest thing there is.
    float n = (float(id / 20u * 5u + kind) + .5) / (many * .25);
    q = .985 * sqrt(n) * vec2(cos(float(id / 20u * 5u + kind) * 2.39996), sin(float(id / 20u * 5u + kind) * 2.39996));
    weight = n < 1. ? 1.7 * (1. - u_dark) : 0.;
  } else if (kind == 5u) {
    // Light that went all the way around it. Before the sun comes up, it gathers there.
    float way = 2. * fract(some.y - ring.y / (2. * PI) + .5) - 1., near = pow(abs(way), 1. + 2. * ring.x), a = ring.y + PI * sign(way) * near;
    q = mix(1.03 + .05 * some.x * some.x, 1.004 + (.01 + .035 * exp(-near * near * 14.)) * some.x * some.x, ring.x) * vec2(cos(a), sin(a));
    weight = 1.2;
    accent = 1.;
  } else if (kind > 17u && ring.x > 0.) {
    // The sun, right behind the edge: a glow, and rays that get thinner towards their ends. In the middle it's white in both themes, so
    // on paper there is nothing. Its light spreads from there, one dot after the other.
    float way = some.y * 2. * PI, far = .1 * sqrt(-2. * log(max(some.x, 1e-4))), side = 0.;
    if (kind == 19u) {
      float n = floor(some.y * 18.), out_ = pow(more.x, 1.3);
      way = n / 18. * 2. * PI + ring.y;
      far = (mod(n, 2.) < .5 ? .95 : .5) * out_;
      side = .022 * (1. - out_) * (some.z * 2. - 1.);
    }
    q = 1.01 * vec2(cos(ring.y), sin(ring.y)) + far * vec2(cos(way), sin(way)) + side * vec2(-sin(way), cos(way));
    float start = .35 * far + .5 * more.y;
    weight = smoothstep(start, start + .1, ring.x) * mix(1.3, .5, min(far * 2., 1.)) * smoothstep(1., 1.02, length(q)) * mix(smoothstep(.115, .13, far), 1., u_dark);
    accent = step(.12 * u_dark, far);
  } else {
    float groove = floor(pow(some.x, 1.5) * 46.), away = (groove + .75 * some.y * some.y) / 46., r = mix(1.16, 6.2, away);
    float a = more.x * 2. * PI + 3.4 * t * pow(r, -1.5), above = mix(.1, .97, disc.x);
    r *= 1. + disc.y;
    float back = -r * sin(a) * sqrt(1. - above * above);
    vec2 flat_ = vec2(r * cos(a), -r * sin(a) * above);
    float d = length(flat_) + 1e-4, bend = sqrt(d * d + 3.1 * max(back, 0.)), under = step(17.5, float(kind));
    q = flat_ / d * (under > .5 ? d - bend : d + bend) * .5;
    if (back < 0.) q = flat_;
    weight = under > .5 && back < 0. ? 0. : 1.;
    weight *= back > 0. ? smoothstep(.99, 1.06, length(q)) : 1.;
    // What comes towards us is brighter than what goes away.
    weight *= mix(mix(1.45, .5, smoothstep(-.8, .8, cos(a))), .95, disc.x) * mix(1.15, .42, pow(away, .6)) * mix(.6, 1.1, some.z);
    accent = step(away + .12 * more.y, .3);
    q = turn(.17 + disc.z) * q;
  }
  return Mark(vec3(q * size * SHADOW, 0.), -1., weight * min(1.5, sqrt(size)), accent);
}

// A puff of smoke: where it is and how large. The first ones roll away over the ground to both sides, because the rocket still stands
// there. The others stay where it was when it made them, and swell.
const uint PUFFS = 16u, LOW = 6u;
vec4 puff(uint i, float t) {
  float n = float(i), born = i < LOW ? .06 + n * .09 : ${COUNTDOWN.toFixed(2)} + .62 + (n - float(LOW)) * .125, age = t - born;
  if (age <= 0.) return vec4(0.);
  vec3 some = random(i + 300u);
  float slow = 1. - exp(-age * 2.2), size = (.3 + .78 * slow) * mix(.85, 1.2, some.x);
  vec3 way = i < LOW ? vec3((i % 2u == 0u ? -1. : 1.) * (.5 + .52 * n) * slow, -.1 + (.25 + .4 * some.y) * slow, (some.z - .3) * slow) : vec3((some.y - .5) * .7 * slow + .1 * age, climb(born) - .6 + .4 * slow, (some.z - .5) * .6 * slow);
  return vec4(u_data[16].xyz + way, size);
}
// A rocket takes off.
Mark launch(uint id, vec3 luck) {
  float t = u_data[16].w;
  if (t <= 0.) return Mark(vec3(0.), -1., 0., 0.);
  vec3 some = random(id + 70u), more = random(id + 31000u), engine = u_data[16].xyz + vec3(0., climb(t), 0.), at;
  float weight, accent;
  if (id / 2u % 16u == 0u) {
    // Fire comes out of three engines, streams down, and frays.
    float down = fract(some.x - t * 4.5), side = float(id / 32u % 3u) - 1., thick = mix(.1, .36, down) * sqrt(1. - down * down), out_ = pow(more.y, .7);
    at = shot(engine + vec3(side * mix(.42, .14, down) + thick * sin(more.x * 6.2832) * out_, -.1 - down * 2.9, thick * cos(more.x * 6.2832) * out_));
    weight = mix(1.5, .45, out_) * smoothstep(1., .4, down) * smoothstep(0., .2, t) * mix(.6, 1.15, some.y);
    accent = 1.;
  } else {
    // Every puff is a ball with bumps. Of all of them together we only see the outside, and only the side that is turned to us.
    uint i = id / 32u % PUFFS;
    vec4 mine = puff(i, t);
    if (mine.w <= 0.) return Mark(vec3(0.), -1., 0., 0.);
    float up = some.x * 2. - 1., a = some.y * 6.2832, close = 1.;
    vec3 n = vec3(sqrt(1. - up * up) * vec2(cos(a), sin(a)), up).xzy, p = mine.xyz + n * mine.w * (1. + .1 * sin(n.x * 7. + float(i)) * sin(n.y * 8. + float(i) * 1.7) * sin(n.z * 7.)), eye = normalize(u_data[0].xyz - p);
    float facing = dot(n, eye);
    if (facing < 0.) return Mark(vec3(0.), -1., 0., 0.);
    for (uint j = 0u; j < PUFFS; j++) {
      vec4 other = puff(j, t);
      if (j == i || other.w <= 0.) continue;
      vec3 to = other.xyz - p;
      float near = dot(to, eye), apart = dot(to, to), r = other.w * .96;
      if (apart < r * r || near > 0. && apart - near * near < r * r) return Mark(vec3(0.), -1., 0., 0.);
      close = min(close, (sqrt(apart) - r) / mine.w);
    }
    at = shot(p);
    // The sun comes from the left, the fire lights the smoke from below, and it's darker wherever two puffs meet.
    float lit = clamp(dot(n, normalize(vec3(-.7, .6, .4))) * .7 + .35, 0., 1.) * (1. - .7 * exp(-close * 5.)), fire = exp(-length((p - engine - vec3(0., -1.4, 0.)) * vec3(1., .5, 1.)) * 1.3);
    weight = mix(max(mix(1.35, .3, lit), smoothstep(.5, .1, facing)), mix(.15, 1.4, lit), u_dark) + mix(.1, .4, u_dark) * fire;
    accent = step(more.x, fire * 1.5);
  }
  return Mark(vec3(at.xy, 0.), -1., at.z > .05 ? weight * ends(luck, at.y) : 0., accent);
}

Mark sky(uint id, float many) {
  vec3 mine = luck(id);
  float belongs = side(mine);
  int which = belongs > 0. ? 1 : 0;
  vec4 now = u_data[7 + which], at = u_data[10 + which], window = u_data[12 + which];
  Mark m;
  if (now.x < .5) m = rays(id, many);
  else if (now.x > 4.5) return Mark(vec3(0.), -1., 0., 0.);
  else if (now.x > 3.5) m = launch(id, mine);
  else {
    bool black = now.x > 2.5;
    uint part = id % 20u;
    float turned = 1.;
    // One after the other, the dots of a hole turn into stars.
    if (now.x > 1.5 && id % 9u != 4u) {
      turned = black ? clamp((part < 5u ? u_data[19].w : part == 5u || part > 17u ? u_data[19].z : u_data[18].w) * 1.5 - .5 * mine.y, 0., 1.) * 2. - 1. : -1.;
    }
    if (turned > 0.) {
      m = star(id, at.z);
      if (u_data[14 + which].z > 0.) m = note(id, m, at.xy, u_data[14 + which].z, u_data[14 + which].w);
      // Nobody can see any through the hole.
      if (black) m.weight *= smoothstep(1., 1.03, length(m.p.xy) / (now.z * SHADOW));
    } else if (black) m = hole(id, many, now.y, now.z);
    else m = galaxy(id, now.y, now.z);
    m.weight *= abs(turned);
    m.p.xy += at.xy;
    // Otherwise a piece of the ring would show up again below the words.
    if (black && turned < 0. && part == 5u) m.weight *= ends(mine, m.p.y);
    float crowded = u_data[14 + which].y * (1. - u_dark);
    if (crowded > 0. && id % 16u > 3u) {
      vec3 some = random(id + 3u);
      float dark = smoothstep(0., .3, crowded * 1.3 - some.z);
      // As many of them as it takes, or it would be a black spot without any dots in it. The rest has to wait.
      float enough = 4. * window.z * window.w * u_data[17].y * u_data[17].y * .8 / (2.5 * .75 * many * max(u_data[17].z, .01));
      if (random(id + 60u).x > enough) m.weight *= 1. - dark;
      else {
        m.p.xy = mix(m.p.xy, window.xy + window.zw * (some.xy * 2. - 1.), dark);
        m.weight = mix(m.weight, 1.1, dark);
        m.accent *= 1. - dark;
      }
    }
  }
  m.weight *= now.w * min(abs(belongs), 1.);
  if (at.w != 0.) {
    float corner = u_data[14 + which].x;
    vec2 q = abs(m.p.xy - window.xy) - window.zw + corner;
    m.weight *= smoothstep(0., .02, -(length(max(q, 0.)) + min(max(q.x, q.y), 0.) - corner) * at.w);
  }
  return m;
}
`;

/** The loops, for the dots that come from the other pages. */
export const place = /* glsl */ `
const vec4 BANDS[${BANDS.length}] = vec4[](${BANDS.map(({ r, swing, waves, way }) => `vec4(${[r, swing, waves, way].map(v => v.toFixed(3)).join(', ')})`).join(', ')});

#define ONCE
Mark place(float t) {
  jump = u_since > 1.3;
  loose = 0.;
  uint id = uint(gl_VertexID);
  if (u_data[side(luck(id)) > 0. ? 8 : 7].x > .5) {
    Mark m = sky(id, 16000.);
    // They have to stay somewhere, even if nobody can see them.
    m.p.xy = clamp(m.p.xy, -40., 40.);
    return m;
  }
  vec4 band = BANDS[int(order())];
  float a = rest().y * PI + band.w * u_data[5].x * .11, swing = cos(band.z * a + rest().z * 2. * PI + band.w * u_data[5].x * .9), wide = u_data[5].y;
  float r = band.x + band.y * swing * (1. + .5 * wide);
  vec3 at = around(r, a);
  float weight = mix(1.35, .5, smoothstep(.4, 2.3, band.x)) * mix(.55, 1.1, .5 + .5 * swing) + wave(r);
  return Mark(vec3(at.xy, 0.), -1., at.z > .05 ? weight * u_data[4].w : 0., step(.5, fract(order() * .5 + .5)));
}
`;
