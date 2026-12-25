import type { Figure } from '../figure';
import type { Stipple } from '../stipple';
import { SPARE } from './desk/parts';
import { Frame, numbers, Pen } from './desk/pieces';
import { ARRIVED } from './desk/thing';
import { LIGHTS, shapesShader } from './projects/shader';
import { isHeld, SHAPES } from './projects/shapes';

// Plato's cave. Somebody holds the shape of a project up to the fire and we
// get its shadow. The shadow is not drawn: every dot on the wall looks back
// towards the fire and checks whether something is in the way, so on paper the
// shadow is ink and on slate it is a hole in the light.

// They go on counting from the parts of the shapes.
const WALL = 40;
const PRISONER = 41;

/**
 * Where the shape is held up, where its shadow falls, and how low it may hang: above the prisoners, or above the caption.
 * Next to a title it hangs in the free corner, and the wall is lower. The fire has to be somewhere behind you for that, and
 * far enough to the side that you see them next to each other.
 */
const PLACES = [{ home: [0.4, 0.16], shadow: [-0.6, -0.02], lowest: -0.6 }, { home: [0.78, 0.3], shadow: [-0.46, -0.2], lowest: -0.82 }] as const;
const GRAIN = 0.0044, NEAR = 0.5, WALL_Z = -0.85, FIRE_Z = 4.4, GROWS = (FIRE_Z - WALL_Z) / (FIRE_Z - NEAR);
const fires = PLACES.map(({ home, shadow }) => `vec3(${home.map((x, i) => (x + (x - shadow[i]) / (GROWS - 1)).toFixed(3)).join(', ')}, ${FIRE_Z.toFixed(1)})`);
/** How far every shape reaches up and down from its middle, for its size. */
const REACH = 0.25;
/** How many dots the largest shape gets. What another one doesn't need waits inside of it. */
const budget = (dots: number) => Math.round(dots * 0.16 + 880);

/** Half-width of a seated figure, 0 at the bottom of the frame to 1 at the crown. */
function outline(h: number): number {
  const shoulders = h < 0.5 ? Math.sqrt(Math.max(0, 1 - (h / 0.5) ** 3)) * 0.98 : 0;
  const neck = h > 0.4 && h < 0.66 ? 0.2 : 0;
  const head = Math.abs(h - 0.78) < 0.22 ? Math.sqrt(1 - ((h - 0.78) / 0.22) ** 2) * 0.32 : 0;
  return Math.max(shoulders, neck, head);
}

function build(s: Stipple, index: number): void {
  // Three prisoners, seen from behind, who have only ever watched the wall.
  const seats: [x: number, y: number, size: number][] = [[-0.92, -0.98, 0.2], [-0.4, -1.04, 0.22], [0.13, -0.99, 0.19]];
  for (const [x, y, size] of seats) {
    const dots = s.share(0.043);
    // One outline (head, neck, shoulders) that turns out to be round.
    for (let k = 0, i = 0; k < dots; i++) {
      const [u, h] = s.even(i), x0 = u * 2 - 1, half = outline(h);
      if (Math.abs(x0) >= half) continue;
      const across = x0 / half, round = Math.sqrt(1 - across * across);
      s.dot(PRISONER, [x + x0 * size, y + h * size * 1.75, 0.4 + round * half * size * 0.5], {
        n: [across, 0.15 + 0.5 * h * (1 - round), round], hide: 0.045,
      });
      k++;
    }
  }

  // The wall: jittered rings give an even, hand-placed texture.
  const wall = s.left - budget(s.count);
  for (let i = 0; i < wall; i++) {
    const r = Math.sqrt((i + 0.5) / wall), a = i * 2.399963;
    s.dot(WALL, [
      -0.24 + Math.cos(a) * r * 1.5 + s.between(-0.005, 0.005),
      0.02 + Math.sin(a) * r * 1.18 + s.between(-0.005, 0.005),
      WALL_Z + 0.01 * Math.sin(a * 3 + r * 9),
    ], { a: r });
  }

  // Only the shape is different from one project to the next, so nothing else has to move.
  const shared = s.count - s.left, shape = SHAPES[index], [x, y] = PLACES[0].home;
  shape.draw(new Pen(s, x, y, shape.close));
  while (s.left) s.dot(SPARE, [x + s.between(-0.3, 0.3), y + s.between(-0.2, 0.2), 0]);
  s.keep(shared, 0.5, 0.4, x, y);
}

const glsl = /* glsl */ `
${shapesShader(GRAIN)}
// live: x is 1 beside a title, y which shape is held up, z how large, and w how much lower than usual.
vec3 fire(float t) {
  vec3 at = mix(${fires.join(', ')}, live.x);
  at.y -= live.w * ${(GROWS / (GROWS - 1)).toFixed(3)}; // this way the shadow stays where it is
  return at + .09 * vec3(sin(t * 5.1) + sin(t * 8.7), sin(t * 6.3 + 1.) + .6 * sin(t * 11.), 0.);
}
float light(vec3 at, vec3 way) { return clamp(dot(way, normalize(fire(u_time) - at)) * .85 + .12, 0., 1.); }

// What is in the way of the light, on its way from the fire to one spot of the wall?
vec3 spot, flame;
/** The same place as the piece itself sees it, or the same direction when w is 0. */
vec3 into(int k, vec3 v, float w) {
  vec3 a = row(k).xyz, b = row(k + 1).xyz, c = row(k + 2).xyz;
  v -= w * vec3(row(k).w, row(k + 1).w, row(k + 2).w);
  return (a * v.x + b * v.y + c * v.z) / (a * a + b * b + c * c);
}
/** Where the light goes through a flat piece. */
vec2 hit(int k) {
  vec3 o = into(k, spot, 1.), d = into(k, flame - spot, 0.);
  return o.xy - d.xy * o.z / d.z;
}
/** How much of it a box stops, given half of its size. */
float box(int k, vec3 large) {
  vec3 o = into(k, spot, 1.), d = into(k, flame - spot, 0.), a = (-large - o) / d, b = (large - o) / d, near = min(a, b), far = max(a, b);
  return smoothstep(0., .012, min(min(far.x, far.y), far.z) - max(max(near.x, near.y), near.z)) * step(.5, row(k + 3).x);
}
/** And how much a round stick does. */
float rod(vec3 a, vec3 b, float thick) {
  vec3 way = normalize(flame - spot), along = b - a, off = a - spot;
  along -= way * dot(along, way);
  off -= way * dot(off, way);
  float far = length(off + along * clamp(-dot(off, along) / max(dot(along, along), 1e-6), 0., 1.));
  return smoothstep(1.2, .8, far / (thick * live.z));
}
float shadow() {
  float dark = 0.;
  int held = int(live.y + .5);
${SHAPES.map(({ shadow }, i) => `  ${i ? 'else ' : ''}if (held == ${i}) {${shadow}\n  }`).join('\n')}
  return dark;
}

Mark place(float t) {
  if (part() == ${SPARE}) return Mark(rest() + vec3(${PLACES[1].home.map((x, i) => (x - PLACES[0].home[i]).toFixed(2)).join(', ')}, 0.) * live.x - vec3(0., live.w, 0.), -1., 0., 0.);
  if (part() < ${WALL}) {
    loose = .25;
    return shape(t);
  }

  vec3 p = rest(), n = a_norm.xyz;
  if (part() == ${WALL}) {
    p.y = mix(p.y, p.y * .70 - .30, live.x);
    spot = p;
    flame = fire(t);
    // Where the dot was a frame ago doesn't depend on the shadow, and working that out twice takes twice as long to compile.
    float dark = past ? 0. : shadow(), r = a_rest.w, flicker = 1. + .05 * sin(t * 7.3) * sin(t * 4.1);
    // Paper: bare where lit, dotted towards the rim. Slate: lit where lit.
    float rim = smoothstep(.30, .80, r) * smoothstep(1., .82, r);
    float ink = mix(.07 + .40 * rim, .92, dark);
    float pool = smoothstep(1., .12, r) * flicker;
    float chalk = mix(.10 + .70 * pool, .0, dark);
    return Mark(p, -1., mix(ink, chalk, u_dark), 0.);
  }

  // The prisoners are dark shapes with one edge caught by the fire. On slate the light
  // wraps further round, or there would be nothing to see but the edge.
  float lit = smoothstep(mix(.72, -.7, u_dark), 1., dot(n, normalize(vec3(.95, .25, .12))));
  p.y += .004 * sin(t * .9 + floor(p.x * 2.) * 2.) * (p.y + 1.);
  float fade = smoothstep(-1.02, -.86, p.y);
  p.y += .10 * live.x;
  return Mark(p, lit, fade, 0.);
}
`;

const seat = new Frame();
/** Which shape was held up last, for how many seconds, and how busy it is. */
let last = -1, lasted = 0, busy = 0;
/** From 0 to 1: how much of the way down it has come. */
let lowered = 0;

/** The cave with the shape of project number `index` in front of the fire. */
export function cave(index: number): Figure {
  const shape = SHAPES[index];
  return {
    glsl,
    build: s => build(s, index),
    joints: numbers,
    data: shape.data,
    variants: SHAPES.length,
    grain: GRAIN,
    thin: 0.018,
    camera: { yaw: 0.1, pitch: 0.05, at: [-0.1, -0.06, 0], fit: [1.2, 1.02] },
    beside: { shift: [0.6, 0.02] },
    live({ time, since, dt, beside, still, scrolled, top, half, project }, out) {
      const { home: [x, y], lowest } = PLACES[beside ? 1 : 0];
      // On a phone there isn't as much room next to it. It's nearer than the wall, so it looks larger and further to the side.
      const size = Math.min(shape.close, (2 * ((half - 0.14) * 0.9 - 0.15 - x)) / shape.wide);
      out[0] = beside ? 1 : 0;
      out[1] = index;
      out[2] = size;
      if (index !== last) {
        last = index;
        lasted = busy = 0;
      }
      lasted += dt;
      busy += ((isHeld(index) ? 1 : 0) - busy) * (still ? 1 : 1 - Math.exp(-dt * 4));
      // Once the page has scrolled, the menu is in front of it. Point at a project, and its shape comes down to where you
      // can see it. It stays there until you're back at the top.
      const upper = project(x, y + REACH * size, NEAR), lower = project(x, y - REACH * size, NEAR);
      const way = Math.max(0, Math.min(upper.y - top, lower.y - lowest)) / upper.zoom;
      if (!way) lowered = 0;
      else if (isHeld(index)) lowered += (1 - lowered) * (still ? 1 : 1 - Math.exp(-dt * 5));
      const down = out[3] = way * lowered;
      numbers[LIGHTS * 4 + index] = 1;
      numbers[LIGHTS * 4 + SHAPES.length] = 0;
      seat.put(x, y - down + 0.02 * Math.sin(time * 0.7), NEAR, size, 0.06 * Math.sin(time * 0.31));
      shape.pose({
        seat, size, time, since, tug: 0, scrolled, pointer: null, narrow: false, still, project, lit: 1, busy, sway: 0.4,
        // Nothing gets going before all of its dots are there. The ones that come from another shape don't take long.
        dt: since < ARRIVED || lasted < 0.5 ? 0 : dt,
      });
    },
  };
}
