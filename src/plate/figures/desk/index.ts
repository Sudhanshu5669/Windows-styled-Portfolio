import type { Figure } from '../../figure';
import { clamp } from '../../maths';
import type { Stipple } from '../../stipple';
import { agents } from './agents';
import { book, BOOK } from './book';
import { floppy, FLOPPY } from './floppy';
import { keyboard, KEYBOARD } from './keyboard';
import { network, NETWORK } from './network';
import * as part from './parts';
import { Frame, numbers, Pen, ROWS } from './pieces';
import type { Thing } from './thing';

// Things from my desk. When the text needs the middle of the page, the dots of the drawing go and stand in the margins
// as these.
//
// Each has a file of its own. They share this one, which says where they are and has the shader for all of them.

/** Which margin (-1 left, 1 right) and how high, from -1 at the bottom to 1 at the top. */
const SEATS: { thing: Thing; side: number; height: number }[] = [
  { thing: agents, side: -1, height: 0.35 },
  { thing: book, side: -1, height: -0.43 },
  { thing: floppy, side: 1, height: 0.52 },
  { thing: network, side: 1, height: -0.02 },
  { thing: keyboard, side: 1, height: -0.6 },
];
/** Below this a margin is narrow. All of this is in halves of the window's height. */
const NARROW = 0.72;
/** What they leave free next to the text, and at the edge of the window, where all dots fade out. */
const INSIDE = 0.02, OUTSIDE = 0.08;
const seats = SEATS.map(() => new Frame());

function build(s: Stipple): void {
  for (const { thing, side, height } of SEATS) thing.draw(new Pen(s, side * 1.2, height));

  // A little dust, and everyone who is not needed. They wait there, invisible.
  const dust = Math.min(s.left, 56);
  for (let i = 0; s.left; i++) {
    s.dot(i < dust ? part.DUST : part.SPARE, [(i % 2 ? 1 : -1) * s.between(0.02, 1), s.between(-1, 1), 0], { a: s.rand() });
  }
}

const f = (x: number) => x.toFixed(4);

const glsl = /* glsl */ `
layout(std140) uniform Numbers { vec4 u_numbers[${ROWS * 2}]; };
vec4 row(int i) { return u_numbers[past ? i + ${ROWS} : i]; }
float number(int first, int i) { vec4 four = row(first + i / 4); return four[i % 4]; }
/** Where a place on a piece is, and which way it faces. */
vec3 carry(int k, vec3 p) { vec4 q = vec4(p, 1.); return vec3(dot(row(k), q), dot(row(k + 1), q), dot(row(k + 2), q)); }
vec3 spin(int k, vec3 n) { return normalize(vec3(dot(row(k).xyz, n), dot(row(k + 1).xyz, n), dot(row(k + 2).xyz, n))); }

/** A page waits this far below the book. Dots that come from that far are there at once, without fading in. */
const float WAITS = .25;

// live: x how far the page has been scrolled, y half the width of the column of text, z half the width of the page.
Mark place(float t) {
  vec3 p = rest(), n = a_norm.xyz;
  int kind = part(), k = int(a_info.w);
  float a = a_rest.w, b = a_norm.w, weight = tone(), accent = 0.;
  // The pointer may push them around a little, but not so far that you can't tell what they are.
  loose = .1;

  if (kind == ${part.DUST} || kind == ${part.SPARE}) {
    float x = sign(p.x) * mix(live.y, live.z, abs(p.x));
    float y = mod(p.y + 1.15 + live.x * (.08 + .16 * a) + t * .006, 2.3) - 1.15;
    float glow = kind == ${part.DUST} ? .6 + .3 * sin(t * (.5 + a) + a * 40.) : 0.;
    return Mark(vec3(x, y, -.2), -1., glow, 0.);
  }

  if (kind == ${part.LIMB} || kind == ${part.HAND}) {
    vec4 from = row(k), bend = row(k + 1), to = row(k + 2);
    vec3 q = to.xyz + vec3(turn(to.w) * p.xy, p.z) * from.w;
    if (kind == ${part.LIMB}) {
      q = mix(mix(from.xyz, bend.xyz, p.x), mix(bend.xyz, to.xyz, p.x), p.x);
      vec2 along = normalize(mix(bend.xy - from.xy, to.xy - bend.xy, p.x) + 1e-5);
      q.xy += vec2(-along.y, along.x) * p.y * from.w;
    }
    return Mark(q, -1., bend.w > .02 ? weight * bend.w : -.02, b);
  }

  int piece = k;
  float seen = 1.;
  if (kind == ${part.LIT} || (kind == ${part.SHADED} && a > .5)) accent = 1.;

  if (kind == ${part.RIM}) {
    // The corner bends away exactly where it faces neither towards you nor away from you.
    mat3 turned = transpose(mat3(row(k).xyz, row(k + 1).xyz, row(k + 2).xyz));
    vec3 eye = toEye(carry(k, vec3(0.))) * turned;
    vec2 away = normalize(vec2(-eye.y, eye.x) + 1e-5) * sign(a);
    p.xy = sign(away) * p.xy + away * abs(a);
    accent = b;
    b = 0.;
  } else if (kind == ${part.EYE}) {
    vec4 face = row(k + 4);
    p.xy = vec2(a * .02 + face.x * .0075, .004 + face.y * .005 + p.y * face.z) + vec2(p.x, 0.);
  } else if (kind == ${part.MOUTH}) {
    // Closed it's a smile, and open it's a smile with something to say.
    vec4 face = row(k + 4);
    float wide = .0088, dip = 1. - p.x * p.x;
    p.xy = vec2(p.x * wide + face.x * .0075, -.0125 + face.y * .005 - .0042 * dip - p.y * dip * .0145 * face.w);
  } else if (kind == ${part.BUBBLE}) {
    p.x += a * row(k + 3).w;
  } else if (kind == ${part.WORD}) {
    vec4 look = row(k + 3);
    seen = step(abs(p.z - look.y * .05), .01) * step(a, look.z + .001);
    p.z = .001;
  } else if (kind == ${part.KEY}) {
    piece = ${KEYBOARD.row};
    float down = number(${KEYBOARD.down}, k);
    p.z -= b * down * .0095;
    accent = smoothstep(.1, .5, down);
    weight = mix(weight, 1., accent);
    b = 0.;
  } else if (kind == ${part.TYPED}) {
    piece = ${KEYBOARD.line};
    seen = number(${KEYBOARD.shown}, k);
  } else if (kind == ${part.NODE}) {
    piece = ${NETWORK.row};
    seen = number(${NETWORK.answers}, k);
    accent = 1.;
  } else if (kind == ${part.PULSE}) {
    piece = ${NETWORK.row};
    // From the node it starts at to the one it's meant for.
    float u = row(${NETWORK.pulse}).x - n.y * 4. - b * .22;
    p += vec3(${f(NETWORK.across)}, a, n.x / 8.) * clamp(u, 0., 1.);
    seen = step(0., u) * step(u, 1.) * number(${NETWORK.answers}, k) * (2.2 - 1.4 * b);
    accent = 1.;
    n = vec3(0.);
    b = 0.;
  } else if (kind == ${part.DIGIT}) {
    piece = ${NETWORK.row};
    seen = step(abs(number(${NETWORK.digits}, k) - a * 8.), .1);
    accent = k == 3 ? 1. : 0.;
  } else if (kind == ${part.DISK}) {
    seen = step(abs(p.x - row(k + 3).y), ${f(FLOPPY.window / 2)}) * (.75 + .35 * sin(p.x * 260. - t * 13.));
    accent = 1.;
  } else if (kind == ${part.PAGE}) {
    // It turns around the middle of the book, and bends on the way.
    vec4 page = row(${BOOK.turning});
    float s = p.x / ${f(BOOK.wide)}, end = page.x + page.y * s;
    vec2 q = abs(page.y) < .01
      ? s * vec2(cos(page.x), sin(page.x))
      : vec2(sin(end) - sin(page.x), cos(page.x) - cos(end)) / page.y;
    float level = cos(page.x) * cos(page.x);
    accent = p.z;
    p = vec3(q.x * ${f(BOOK.wide)}, p.y, q.y * ${f(BOOK.wide)} + level * ${f(BOOK.bulge)} * sin(3.14159 * pow(s, .55)) + .004);
    vec3 over = vec3(-sin(end), 0., cos(end));
    float facing = dot(spin(piece, over), toEye(carry(piece, p)));
    // You see one side of it at a time. What hides the pages below lies a little deeper than that side.
    seen = page.z * (abs(b) < .5 ? 1. : smoothstep(0., .1, b * facing));
    if (abs(b) < .5) p -= .009 * sign(facing) * over;
    // While all pages lie flat it waits below the book.
    p.z -= WAITS * (1. - page.z);
    b = 0.;
  } else if (piece == ${BOOK.row} && a != 0.) {
    // The page that turns starts out right on top of another one, and lands on one too. As long as they are that close,
    // only one of them shows, and the other one waits below.
    vec4 page = row(${BOOK.turning});
    float above = a > 0. ? page.x : 3.14159 - page.x;
    if (page.z > .5 && above < 1.5 && abs(a) * ${f(BOOK.wide)} * tan(above) < .02 && abs(a) < cos(above) * .99) {
      seen = 0.;
      p.z -= WAITS;
    }
  }

  float show = row(piece + 3).x;
  vec3 q = carry(piece, p);
  // What faces away from you is out of sight. An edge belongs to two faces, and one of them is enough.
  bool side = dot(n, n) > .1;
  if (side || abs(b) > .5) {
    vec3 eye = toEye(q);
    float flank = side ? dot(spin(piece, n), eye) : -1.;
    float end = abs(b) > .5 ? b * dot(spin(piece, vec3(0., 0., 1.)), eye) : -1.;
    seen *= smoothstep(0., .08, max(flank, end));
  }
  // Less than nothing when it's gone, or it would still hide what is behind it.
  weight = seen * show > .004 ? weight * seen * show : -.02;
  return Mark(q, kind == ${part.SHADED} ? shade(spin(piece, n)) : -1., weight, accent);
}
`;

let passed = 0;

export const desk: Figure = {
  glsl,
  build,
  joints: numbers,
  everywhere: true,
  grain: 0.0021,
  thin: 0.012,
  room: 24,
  camera: { yaw: 0, pitch: 0, at: [0, 0, 0], fit: [0.01, 1] },
  live({ time, since, dt, scrolled, column, half, pointer }, out) {
    out[0] = scrolled;
    out[1] = column;
    out[2] = half;
    // The page tugs at them on its way past, and then they float back.
    passed += (scrolled - passed) * (1 - Math.exp(-dt * 3));
    const tug = Math.tanh((scrolled - passed) * 0.8), margin = Math.max(half - column, 0), narrow = margin < NARROW;
    SEATS.forEach(({ thing, side, height }, i) => {
      const size = clamp((margin - INSIDE - OUTSIDE) / thing.wide[narrow ? 1 : 0], 0.05, 1.2);
      const x = side * (column + (margin + INSIDE - OUTSIDE) / 2), y = height + 0.16 * tug + 0.008 * Math.sin(time * 0.6 + i * 1.7);
      // They are off to the side, so they turn towards you a little.
      seats[i].put(x, y, 0, size, -side * 0.22);
      thing.pose({ seat: seats[i], size, time, since, dt, tug, scrolled, narrow, pointer });
    });
  },
};
