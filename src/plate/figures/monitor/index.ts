import type { Figure } from '../../figure';
import { FULL_SIZE, type Stipple } from '../../stipple';
import { ACTS } from './acts';
import { drawCasing, OPENING } from './casing';
import { CASING, RASTER, SPARE, THING } from './parts';
import { DOT, HIGH, MAX_THINGS, Pen, things, WIDE } from './screen';

// A monitor from the nineties. It shows one line of code, and then everything that line stands
// on, one layer at a time, down to the switches.
//
// Every layer is an act (see acts/). They share this file, and with it the monitor itself.

/** Seconds before the picture comes on, while the dots are still finding their places. */
const WARM_UP = 1.1;

let act = 0;
let clock = 0;

/** Goes on with another act, or to another moment. */
export function jump(to: number, time = 0): void {
  act = to % ACTS.length;
  clock = time;
}

/** What is on the screen. */
export const nowShowing = () => ACTS[act].act;

/** Dots of the glass from one dot of the raster to the next. */
const RASTER_GAP = 3.2;

function build(s: Stipple, index: number): void {
  drawCasing(s);
  const gap = RASTER_GAP * Math.sqrt(FULL_SIZE / s.count), across = Math.round(WIDE / gap), up = Math.round(HIGH / gap);
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < up; j++) {
      s.dot(RASTER, [((i + 0.5) / across - 0.5) * WIDE * DOT, ((j + 0.5) / up - 0.5) * HIGH * DOT, 0]);
    }
  }

  // Up to here it's the same in every act.
  const shared = s.count - s.left, { act: { pose }, all } = ACTS[index];
  // Another act may be on the screen right now, and they all use the same numbers. So put those back afterwards.
  const before = things.slice();
  pose(0);
  for (const thing of all) thing.draw(new Pen(s, thing.id, thing.level));
  things.set(before);
  for (let i = 0; s.left; i++) {
    const [a, b] = s.even(i);
    s.dot(SPARE, [(a - 0.5) * WIDE * DOT, (b - 0.5) * HIGH * DOT, 0]);
  }
  s.keep(shared, (WIDE / 2) * DOT, (HIGH / 2) * DOT);
}

const glsl = /* glsl */ `
layout(std140) uniform Things { vec4 u_thing[${MAX_THINGS * 4}]; };
const vec2 HALF = vec2(${((WIDE / 2) * DOT).toFixed(4)}, ${((HIGH / 2) * DOT).toFixed(4)});

// live: x is how many seconds this act has been on.
Mark place(float t) {
  vec3 p = rest();
  if (part() == ${CASING}) {
    bool face = dot(a_norm.xyz, a_norm.xyz) > .1;
    return Mark(p, face ? shade(a_norm.xyz) : -1., face ? 1. : tone(), a_rest.w);
  }

  vec2 at = p.xy;
  float weight = 0., accent = 0., raised = 0.;
  if (part() == ${THING}) {
    int k = int(a_info.w) * 2 + (past ? ${MAX_THINGS * 2} : 0);
    vec4 a = u_thing[k], b = u_thing[k + 1];
    at = a.xy + p.x * a.zw + p.y * b.xy;
    // It can all be there at once, or bit by bit. The same goes for its colour.
    float shown = a_norm.w > 0. ? step(a_norm.w, b.z + .002) : b.z;
    accent = a_rest.w > 0. ? step(a_rest.w, b.w + .0001) : b.w;
    // Less than nothing when it's gone, or it would still hide what is behind it.
    weight = shown > .004 ? tone() * shown : -.02;
    raised = p.z;
  }

  // The picture comes on like it does on an old tube: a dot, a line, and then all of it.
  float on = u_snap > .5 ? 9. : u_since - (past ? u_dt : 0.) - ${WARM_UP.toFixed(1)};
  at *= vec2(smoothstep(-.35, -.05, on), .006 + .994 * smoothstep(0., .3, on));

  // Nothing leaves the screen. The glass is round, and so are the sides of the picture.
  vec2 far = at / HALF;
  vec2 rim = smoothstep(vec2(1.), vec2(.975), abs(far));
  if (weight > 0.) weight *= rim.x * rim.y;
  if (part() == ${RASTER}) {
    float beam = fract(t * .23 + .5 * far.y);
    weight = .15 + .16 * smoothstep(.75, 1., beam);
  }
  vec2 q = at * (1. - ${OPENING.bow.toFixed(3)} * far.yx * far.yx);
  vec3 glass = vec3(q, .045 - .07 * dot(q, q));

  // A new act is painted from the top down. Until it gets to a dot, that stays what it was.
  grip = part() == ${RASTER} ? 1. : smoothstep(0., .12, live.x * 2.4 - (1. - far.y) * .5);
  return Mark(glass + toEye(glass) * raised, -1., weight, accent);
}
`;

const figures: Figure[] = ACTS.map((_, index) => ({
  glsl,
  build: s => build(s, index),
  joints: things,
  // (0, 0) is the middle of the screen. The body sticks out to the upper right of it, and the foot at the bottom.
  // It fits exactly, so its box on the page is as large as the monitor (site.css has the same proportions).
  camera: { yaw: 0, pitch: 0, at: [0, 0, 0], fit: [1.07, 1.01], shift: [-0.093, -0.083] },
  room: 16,
  turn({ dt, since, still }) {
    if (since > WARM_UP) clock += dt;
    if (!still && clock >= ACTS[act].act.long) jump(act + 1);
    return act;
  },
  live({ still }, out) {
    const { best, pose } = ACTS[act].act;
    out[0] = still ? 9 : clock;
    pose(still ? best : clock);
  },
  variants: ACTS.length,
  tap: () => jump(act + 1),
}));

export const monitor = (index: number): Figure => figures[index % figures.length];
