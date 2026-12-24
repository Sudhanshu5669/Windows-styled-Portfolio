import { mix, smooth, unit } from '../../maths';
import type { Vec3 } from '../../stipple';
import { LIT, PLAIN } from '../desk/parts';
import { Frame, GAP, numbers, Piece, reserve, rounded, type Pen } from '../desk/pieces';
import { FLESH, PIXEL, SKIN, SOUND, VOICE } from './parts';
import type { Held, Shape } from './shape';

// Voicebot Pipeline: somebody is talking to a computer, and the computer talks back.

const from = reserve(0);

/** The head is measured in heads: from the chin at 0 to the top of the hair at 1. It looks to the right. */
const HEAD = 0.29;
/** Where the jaw turns, just in front of the ear. */
const HINGE = [-0.02, 0.4] as const;

/** The outline from the throat up over the face and down to the back of the neck, and how much of it moves with the jaw. */
const PROFILE: readonly (readonly [x: number, y: number, jaw: number])[] = [
  [0.115, -0.33, 0], [0.085, -0.2, 0], [0.072, -0.09, 0.12], [0.112, -0.04, 0.45], [0.2, -0.022, 0.85], [0.285, 0, 1], [0.334, 0.032, 1],
  [0.351, 0.08, 1], [0.337, 0.125, 1], [0.327, 0.152, 1], [0.346, 0.18, 1], [0.371, 0.2, 1], [0.367, 0.224, 1], [0.342, 0.236, 1],
  [0.3, 0.235, 0.92], [0.258, 0.23, 0.4], [0.3, 0.239, 0], [0.343, 0.242, 0],
  [0.375, 0.254, 0], [0.387, 0.276, 0], [0.372, 0.301, 0], [0.363, 0.326, 0], [0.374, 0.347, 0], [0.424, 0.353, 0], [0.461, 0.372, 0],
  [0.468, 0.4, 0], [0.447, 0.437, 0], [0.405, 0.507, 0], [0.37, 0.572, 0], [0.354, 0.608, 0], [0.363, 0.648, 0], [0.376, 0.69, 0],
  [0.37, 0.765, 0], [0.335, 0.855, 0], [0.255, 0.94, 0], [0.13, 0.993, 0], [-0.02, 1.006, 0], [-0.19, 0.977, 0], [-0.34, 0.892, 0],
  [-0.44, 0.762, 0], [-0.474, 0.61, 0], [-0.453, 0.46, 0], [-0.392, 0.32, 0], [-0.322, 0.205, 0], [-0.286, 0.09, 0], [-0.277, -0.04, 0],
  [-0.292, -0.17, 0], [-0.335, -0.33, 0],
];

/** A smooth way through some places. Any numbers that come with them are carried along. */
function through(places: readonly (readonly number[])[]): (t: number) => number[] {
  const last = places.length - 1;
  return t => {
    const u = Math.min(Math.max(t, 0) * last, last - 1e-6), i = Math.floor(u), f = u - i;
    const [a, b, c, d] = [Math.max(i - 1, 0), i, i + 1, Math.min(i + 2, last)].map(k => places[k]);
    return b.map((_, k) => b[k] + 0.5 * f * (c[k] - a[k] + f * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + f * (3 * (b[k] - c[k]) + d[k] - a[k]))));
  };
}

const profile = through(PROFILE);
/** Where the hair ends. */
const TEMPLE = [[0.308, 0.878], [0.262, 0.815], [0.18, 0.785], [0.118, 0.715], [0.095, 0.63], [0.045, 0.585], [0.036, 0.47]] as const;
const NAPE = [[-0.118, 0.47], [-0.135, 0.37], [-0.185, 0.27], [-0.3, 0.165]] as const;

/** The same outline as corners, and the part of it that is covered in hair. */
const OUTLINE = Array.from({ length: 220 }, (_, i) => profile(i / 219));
const HAIR = [...TEMPLE.toReversed(), ...OUTLINE.slice(OUTLINE.findIndex(([, y]) => y > 0.87), OUTLINE.findLastIndex(([, y]) => y > 0.165)), ...NAPE.toReversed()];
/** Whether a place is inside of some corners, and at least so far from all of them. */
const inside = (corners: readonly (readonly number[])[], x: number, y: number, room = 0): boolean => {
  let odd = false;
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
    const [ax, ay] = corners[i], [bx, by] = corners[j];
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) odd = !odd;
    if (room && Math.hypot(ax - x, ay - y) < room) return false;
  }
  return odd;
};

/** What a head is made of, seen from the side: where, how large, and how far it comes towards you. */
const LUMPS = [
  [-0.05, 0.6, 0.45, 0.43, 0.37], [0.12, 0.4, 0.27, 0.4, 0.3], [0.1, 0.17, 0.28, 0.2, 0.24], [0.3, 0.67, 0.12, 0.09, 0.2],
  [0.4, 0.43, 0.075, 0.12, 0.08], [0.32, 0.24, 0.08, 0.075, 0.15], [0.29, 0.07, 0.08, 0.085, 0.13],
] as const;
/** How far its surface is from the middle, on the side we see. It gets there in a bow, all along the outline. */
function relief(x: number, y: number): number {
  let near = 0.13;
  for (const [px, py] of OUTLINE) near = Math.min(near, Math.hypot(px - x, py - y));
  let sum = Math.exp(24 * 0.02);
  for (const [cx, cy, rx, ry, deep] of LUMPS) sum += Math.exp(24 * deep * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2)));
  // The neck is a pillar.
  if (y < 0.25) sum += Math.exp(24 * 0.2 * Math.sqrt(Math.max(0, 1 - ((x + 0.1) / 0.2) ** 2)) * smooth(0.25, 0.1, y));
  return (Math.log(sum) / 24) * Math.sqrt(1 - (1 - near / 0.13) ** 2);
}
/** How much a place moves with the jaw. */
const jawAt = (x: number, y: number) => smooth(0.02, -0.07, y - mix(0.36, 0.232, (x + 0.03) / 0.29)) * smooth(-0.06, 0.2, x) * smooth(-0.1, 0, y + (x < 0.12 ? 0 : 0.1));

/** Everything that is drawn on the head: places, and how strong they are. */
const LINES: { places: readonly (readonly [number, number])[]; tone?: number; gap?: number; lid?: boolean }[] = [
  // The eye, the brow above it, the nostril and the wing of the nose.
  { places: [[0.226, 0.571], [0.262, 0.598], [0.3, 0.603], [0.322, 0.59]], lid: true },
  { places: [[0.226, 0.571], [0.262, 0.557], [0.303, 0.558]], tone: 0.7 },
  { places: [[0.205, 0.668], [0.255, 0.694], [0.31, 0.697], [0.35, 0.685]] },
  { places: [[0.372, 0.36], [0.352, 0.378], [0.357, 0.41], [0.383, 0.425]], tone: 0.8 },
  { places: [[0.395, 0.366], [0.412, 0.376], [0.43, 0.372]], tone: 0.8 },
  // The ear.
  { places: [[-0.005, 0.44], [0.012, 0.49], [0.002, 0.56], [-0.04, 0.602], [-0.09, 0.585], [-0.108, 0.52], [-0.088, 0.44], [-0.056, 0.38], [-0.026, 0.363], [-0.006, 0.39], [-0.005, 0.44]] },
  { places: [[-0.02, 0.555], [-0.055, 0.568], [-0.077, 0.52], [-0.058, 0.455], [-0.035, 0.44]], tone: 0.75 },
  // The jaw, from below the ear to the chin.
  { places: [[-0.03, 0.335], [-0.022, 0.22], [0.02, 0.12], [0.1, 0.045], [0.19, 0.005]], tone: 0.5, gap: 1.5 },
  // Where the hair starts, in front of the ear and behind it.
  { places: TEMPLE },
  { places: NAPE },
];
/** The two edges of the hair, from the forehead to the neck. Every strand lies somewhere between them. */
const PARTING = through([[0.3, 0.878], [0.232, 0.93], [0.12, 0.968], [-0.02, 0.978], [-0.18, 0.948], [-0.315, 0.868], [-0.412, 0.752], [-0.446, 0.61], [-0.426, 0.47], [-0.368, 0.33], [-0.31, 0.215]]);
const SIDE = through([[0.112, 0.69], [0.085, 0.672], [0.045, 0.655], [0, 0.65], [-0.045, 0.645], [-0.09, 0.625], [-0.125, 0.575], [-0.138, 0.5], [-0.146, 0.42], [-0.168, 0.34], [-0.215, 0.262]]);

const scene = new Piece(), head = new Piece(), computer = new Piece();
/** Where sound comes from: the mouth, and the computer. */
const voices = reserve(2);
const BARS = 13, wave = reserve(Math.ceil(BARS / 4));

/** Where the two of them are, in the order in which they talk. */
const PERSON = { x: -0.185, y: -0.1 }, MACHINE = { x: 0.2, y: -0.015 };
const CASE = { wide: 0.215, high: 0.262, deep: 0.16 }, SCREEN = { wide: 0.166, high: 0.122, y: 0.042 };

function drawHead(pen: Pen): void {
  const { row } = head, at = ([x, y]: readonly number[], z: number): Vec3 => [x * HEAD, y * HEAD, z * HEAD];
  pen.line(FLESH, t => at(profile(t), 0.004), t => ({ order: row, b: profile(t)[2] }), GAP * 0.92);
  for (const { places, tone = 1, gap = 1, lid } of LINES) {
    const path = through(places);
    pen.line(FLESH, t => {
      const [x, y] = path(t);
      return at([x, y], relief(x, y) + 0.012);
    }, t => {
      const [x, y] = path(t);
      return { order: row, tone, a: lid ? -1 : 0, b: lid ? 0 : jawAt(x, y) };
    }, GAP * gap);
  }
  // The iris, seen from the side.
  for (let i = 0; i < 9; i++) {
    const x = 0.292 + (i % 3) * 0.011, y = 0.569 + Math.floor(i / 3) * 0.013;
    pen.dot(FLESH, at([x, y], relief(x, y) + 0.012), { order: row, a: -1 });
  }
  const strands = 13;
  for (let i = 0; i < strands; i++) {
    // Every other one starts a little later, or they would crowd at the forehead.
    const u = (i + 0.3) / (strands - 0.4), start = (i % 2) * 0.045;
    pen.line(FLESH, t => {
      const s = mix(start, 1 - start, t), [ax, ay] = PARTING(s), [bx, by] = SIDE(s), x = mix(ax, bx, u), y = mix(ay, by, u);
      return at([x, y], relief(x, y) + 0.01);
    }, t => ({ order: row, tone: 0.5 + 0.4 * Math.abs(((t * 6 + i * 0.618) % 1) - 0.5) }), GAP * 1.68);
  }

  const wide = 0.98, high = 1.36, dots = Math.round((wide * high * HEAD * HEAD * pen.s.scale) / 0.0087 ** 2);
  for (let i = 0; i < dots; i++) {
    const [u, v] = pen.s.even(i), x = (u - 0.5) * wide, y = v * high - 0.34, e = 0.01;
    if (!inside(OUTLINE, x, y, 0.016) || inside(HAIR, x, y)) continue;
    const z = relief(x, y), n = unit([-(relief(x + e, y) - z) / e, -(relief(x, y + e) - z) / e, 1]);
    pen.dot(SKIN, at([x, y], z), { order: row, n, b: jawAt(x, y), tone: 0 });
  }
  for (let i = 0; i < 260; i++) {
    const [u, v] = pen.s.even(i), x = (u - 0.5) * wide, y = v * high - 0.34;
    if (inside(OUTLINE, x, y, 0.075)) pen.dot(PLAIN, at([x, y], -0.04), { order: row, tone: 0.02, hide: 0.042 });
  }
}

function drawComputer(pen: Pen): void {
  const { row } = computer, { wide, high, deep } = CASE, front = deep / 2 + 0.001;
  pen.box(row, wide, high, deep, 0.019, LIT, GAP, 1.3);
  pen.cover(row, wide, high, 0.019, deep / 2 - 0.014);
  pen.cover(row, wide, high, 0.019, 0.004 - deep / 2, true);
  for (const [grow, tone, gap] of [[0, 1, 1], [0.013, 0.65, 1.5]]) {
    const edge = rounded(SCREEN.wide + grow, SCREEN.high + grow, 0.018 + grow / 2);
    pen.line(LIT, t => {
      const [x, y] = edge(t);
      return [x, SCREEN.y + y, front];
    }, { order: row, b: 1, tone }, GAP * gap);
  }
  // A slot for floppies, and a line where the case ends.
  for (const y of [-0.058, -0.0625]) pen.path(LIT, [[0.018, y, front], [0.083, y, front]], { order: row, b: 1 });
  pen.path(LIT, [[-0.083, -0.0605, front], [-0.06, -0.0605, front]], { order: row, b: 1 });
  pen.path(LIT, [[-wide / 2 + 0.006, -0.1, front], [wide / 2 - 0.006, -0.1, front]], { order: row, b: 1, tone: 0.6 }, GAP * 1.4);

  // Its eyes, and a voice instead of a mouth.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 18; i++) pen.dot(PIXEL, [side * 0.034 + ((i % 3) - 1) * 0.0042, (Math.floor(i / 3) - 2.5) * 0.0042, front], { order: row, b: 1 }, [side * 0.034, 0.07, 0]);
  }
  for (let i = 0; i < BARS; i++) {
    for (let k = 0; k < 14; k++) {
      const x = (i - (BARS - 1) / 2) * 0.0098;
      pen.dot(VOICE, [x + ((k % 2) - 0.5) * 0.0036, (Math.floor(k / 2) - 3) / 3, front], { order: wave, a: i / 32, b: 1 }, [x, 0.02, 0]);
    }
  }
}

function draw(pen: Pen): void {
  drawHead(pen.at(PERSON.x, PERSON.y));
  drawComputer(pen.at(MACHINE.x, MACHINE.y));
  for (const [i, way] of [1, -1].entries()) {
    for (let ring = 0; ring < 3; ring++) {
      for (let k = 0; k < 27; k++) pen.dot(SOUND, [0, 0, 0], { order: voices + i, a: (k / 26 - 0.5) * 2, b: ring / 3 || 0.001, n: [way, 0, 0] }, [0.02, 0.02, 0]);
    }
  }
}

/**
 * The corners of its shadow, and how much they move with the jaw. The shader gets them the way they are right now, as if
 * the head didn't turn to you: a real one is round, so its shadow doesn't get any narrower then.
 */
const SHADOW = Array.from({ length: 40 }, (_, i) => profile(((i + 0.5) / 40) ** 1.12));
const shadow = new Float32Array(SHADOW.length * 2);

/** Who talks when, in seconds: first the person, and then the computer. */
const PERSON_TALKS = 1.7, COMPUTER_TALKS = 2, PAUSE = 0.3;
let clock = 0.7;
const flat = new Frame();

function pose({ seat, size, time, dt, tug, busy, sway, project }: Held): void {
  clock += dt * mix(0.5, 1, busy);
  const into = clock % (PERSON_TALKS + COMPUTER_TALKS + 2 * PAUSE), later = into - PERSON_TALKS - PAUSE;
  const talks = (at: number, long: number) => smooth(0, 0.12, at) * (1 - smooth(long - 0.12, long, at));
  const person = talks(into, PERSON_TALKS), machine = talks(later, COMPUTER_TALKS), loud = mix(0.6, 1, busy);
  // About three syllables a second, and not all of them as loud.
  const syllable = Math.abs(Math.sin(clock * 10)) * (0.72 + 0.28 * Math.sin(clock * 3.7 + 1));

  scene.put(0, 0, 0, 1, 0.08 * Math.sin(time * 0.37) + tug * 0.5, 0, 0).inside(seat).look(1);
  const nod = person * 0.035 * Math.sin(clock * 6.5) + 0.02 * Math.sin(time * 0.9), x = PERSON.x, y = PERSON.y + 0.004 * Math.sin(time * 1.7);
  // Its outline is one from the side. Seen from further round, the eye would stick out of it. So wherever the head is, and
  // wherever you look at it from, it turns until you see no more than a little of its front.
  const near = project(...scene.find(x, y, 0.1)), far = project(...scene.find(x, y, 0)), aslant = Math.atan2(near.x - far.x, 0.1 * size * far.zoom);
  const blink = smooth(0.1, 0, Math.abs((time % 3.9) - 2)), jaw = 0.23 * person * syllable * loud;
  head.put(x, y, 0, 1, 0.1 + 0.07 * Math.sin(time * 0.43) - aslant, 0, nod);
  const [mx, my] = head.find(0.4 * HEAD, 0.235 * HEAD, 0);
  head.inside(scene).look(1, jaw, blink);
  // The same movement for its shadow.
  flat.put(x, y, 0, 1, 0, 0, nod);
  SHADOW.forEach(([x, y, moves], i) => {
    const angle = -jaw * moves, dx = x - HINGE[0], dy = y - HINGE[1], c = Math.cos(angle), s = Math.sin(angle);
    const [sx, sy] = flat.find((HINGE[0] + c * dx - s * dy) * HEAD, (HINGE[1] + s * dx + c * dy) * HEAD, 0);
    shadow.set([sx, sy], i * 2);
  });

  const bounce = machine * Math.sin(clock * 11);
  computer.put(MACHINE.x, MACHINE.y + 0.003 * bounce, 0, 1, mix(-0.2, -0.5, sway) + 0.07 * sway * Math.sin(time * 0.5), 0.24 * sway, 0.02 * bounce, 1 + 0.012 * bounce).inside(scene);
  computer.look(1, 1 - 0.9 * smooth(0.09, 0, Math.abs((time % 4.7) - 3)), 0.0042 * person);

  numbers.set([mx, my, clock * 1.5, person * loud], voices * 4);
  numbers.set([MACHINE.x - 0.125, MACHINE.y + 0.035, clock * 1.5, machine * loud], (voices + 1) * 4);
  for (let i = 0; i < BARS; i++) {
    const middle = 1 - Math.abs(i - (BARS - 1) / 2) / (BARS / 2), hum = 0.5 + 0.5 * Math.sin(clock * 17 + i * 1.9) * Math.sin(clock * 9.1 - i * 2.7);
    numbers[wave * 4 + i] = 0.0026 + machine * loud * 0.024 * middle ** 0.7 * (0.25 + 0.75 * hum) + 0.0012 * Math.sin(time * 3 + i * 0.9);
  }
}

export const call: Shape = {
  rows: [from, reserve(0)],
  wide: 0.71,
  close: 1.65,
  data: shadow,
  draw,
  pose,
  glsl: /* glsl */ `
  if (kind == ${FLESH} || kind == ${SKIN}) {
    vec4 face = row(k + 3);
    // An eyelid comes down, and the jaw turns around a place near the ear.
    if (a < -.5) p.y = mix(p.y, ${(0.562 * HEAD).toFixed(4)}, face.z);
    vec2 hinge = vec2(${HINGE.map(v => (v * HEAD).toFixed(4)).join(', ')});
    p.xy = hinge + turn(-face.y * b) * (p.xy - hinge);
    accent = 1.;
    b = 0.;
    if (kind == ${SKIN}) {
      // The screen lights it up.
      weight = .85;
      bright = smoothstep(-.45, 1., dot(spin(k, n), vec3(.86, .12, .5)));
    }
  } else if (kind == ${SOUND}) {
    vec4 voice = row(k);
    float far = fract(voice.z - b), angle = a * .62;
    p = vec3(voice.xy + vec2(cos(angle) * sign(n.x), sin(angle)) * mix(.012, .135, far), .04);
    seen = voice.w * smoothstep(0., .2, far) * smoothstep(1., .6, far);
    accent = 1.;
    n = vec3(0.);
    b = 0.;
    piece = ${scene.row};
  } else if (kind == ${VOICE}) {
    p.y = .022 + p.y * number(k, int(a * 32. + .5));
    piece = ${computer.row};
  } else if (kind == ${PIXEL}) {
    p.y = .072 + p.y * row(k + 3).y;
    p.x -= row(k + 3).z;
  }`,
  shadow: /* glsl */ `
  dark = box(${computer.row}, vec3(${(CASE.wide / 2).toFixed(4)}, ${(CASE.high / 2).toFixed(4)}, ${(CASE.deep / 2).toFixed(4)}));
  // The head is an outline with ${SHADOW.length} corners. How far away is the nearest side, and are we inside?
  vec2 p = hit(${scene.row});
  float far = 1e3, side = 1.;
  for (int i = 0, j = ${SHADOW.length - 1}; i < ${SHADOW.length}; j = i++) {
    vec2 a = i % 2 == 0 ? u_data[i / 2].xy : u_data[i / 2].zw, b = j % 2 == 0 ? u_data[j / 2].xy : u_data[j / 2].zw;
    vec2 e = b - a, w = p - a, near = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.);
    far = min(far, dot(near, near));
    if ((a.y > p.y) != (b.y > p.y) && p.x < a.x + e.x * (p.y - a.y) / e.y) side = -side;
  }
  dark = max(dark, smoothstep(.004, -.004, side * sqrt(far)));`,
};
