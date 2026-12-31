// How sculptures are drawn. First their hulls, which you never see, but which hide whatever is behind them. Then their dots, and
// there are more of them than you see too: each one knows its place in line, and only as many step forward as it takes for the
// right shade of grey. In the light theme that is a lot of them in the shadow, in the dark theme it's a lot of them in the light.

import { MAX_TEXT } from '../shaders';
import { MOST } from './bones';

/** How far a pixel is from the edge of the window. It's below 0 inside. */
const WINDOW = /* glsl */ `
uniform vec4 u_iris;   // its middle and half of its size, in pixels
uniform vec2 u_corner; // how round its corners are, and whether we see what is inside of it (1), outside (-1) or everything (0)
float beyond(vec2 p) {
  vec2 q = abs(p - u_iris.xy) - u_iris.zw + u_corner.x;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - u_corner.x;
}
`;

/**
 * A front of bad weather goes across the page, from the right to the left. One take is ahead of it and another one behind it. This is
 * how far behind it a place on the page is, in units of the page: its edge is as ragged as a cloud of dust, and never stands still.
 */
export const EDGE = /* glsl */ `
float line(vec2 at, float x, float lean, float t) {
  return at.x - x - lean * at.y - .09 * sin(at.y * 2.7 + t * 5.) - .05 * sin(at.y * 6.3 - t * 7.) - .025 * sin(at.y * 15.1 + t * 11.);
}
`;

const FRONT = /* glsl */ `
#ifdef FRONTS
uniform vec4 u_front; // where it is on the page, how far it leans back, what time it is, and what we see: 1 is behind it, -1 ahead of it, and 0 everything
${EDGE}
// How far inside of its own side a place on the page is.
float safe(vec2 at) {
  return line(at, u_front.x, u_front.y, u_front.z) * u_front.w;
}
#endif
`;

const SPACE = /* glsl */ `#version 300 es
precision highp float;

layout(location=0) in vec4 a_place; // in the box around the sculpture, and two numbers in one: how loose it is, and which way its helpers sit
layout(location=3) in vec3 a_open;  // the way it goes when the mouth opens
#ifdef BONES
layout(location=4) in uint a_bones; // the three bones that it follows, and how much it follows the second and the third
uniform vec4 u_bones[BONES];        // where they are: three rows for each (see bones.ts)
mat3x4 moved;
#endif
#ifdef FLOCKS
layout(location=5) in vec4 a_where;  // if it is there many times: where each of them is and how large,
layout(location=6) in vec4 a_turned; // how it is turned (a quaternion),
layout(location=7) in vec4 a_lit;    // and how much of the light from the front and from behind gets there, how open the place is, and how pink it is (.5 is the way it was made)
uniform bool u_flock;                // whether there are many
vec3 spun(vec3 v) { return v + 2. * cross(a_turned.xyz, cross(a_turned.xyz, v) + a_turned.w * v); }
// Some things are drawn again and again: helpers, and hulls with a gap around them. In a flock, that number says who it is instead.
int again() { return u_flock ? 0 : gl_InstanceID; }
#else
int again() { return gl_InstanceID; }
#endif

uniform mat4 u_model;
uniform vec4 u_box;    // its corner and its length
uniform vec3 u_moving; // how far the mouth is open, how strong the wind is, and what time it is
uniform mat3 u_look;
uniform vec3 u_eye;
uniform vec4 u_lens;   // how much it enlarges, where the middle of the picture is, and pixels in a unit of the page
uniform vec2 u_depth;
uniform vec4 u_frame;  // from units of the page to the canvas, and where the middle of the drawing is on it

vec3 inside() {
  vec3 p = u_box.xyz + a_place.xyz * u_box.w + a_open * u_moving.x;
#ifdef BONES
  ivec3 bone = ivec3(uvec3(a_bones, a_bones >> 5u, a_bones >> 10u) & 31u) * 3;
  vec3 much = vec3(0., vec2(uvec2(a_bones >> 15u, a_bones >> 20u) & 31u) / vec2(62., 93.));
  much.x = 1. - much.y - much.z;
  for (int i = 0; i < 3; i++) moved[i] = u_bones[bone.x + i] * much.x + u_bones[bone.y + i] * much.y + u_bones[bone.z + i] * much.z;
  p = vec4(p, 1.) * moved;
#endif
  float t = u_moving.z, loose = floor(a_place.w * 255.996) / 255.;
  vec3 at = p;
#ifdef FLOCKS
  // The wind moves the whole of it.
  p = a_where.xyz + spun(p) * a_where.w;
  at = p;
  if (u_flock) {
    at = a_where.xyz;
    loose = 1.;
  }
#endif
  if (u_moving.y > 0.) p += loose * u_moving.y * vec3(sin(t * 2.3 + at.y * 5. + at.x * 2.), .5 * sin(t * 1.9 + at.x * 6.), sin(t * 2.9 + at.y * 4. - at.x * 5.));
  return p;
}
// Where a place in the world turns up. far is how far away from the camera it is.
vec4 project(vec3 p, float back, out float far) {
  vec3 v = u_look * (p - u_eye);
  far = -v.z;
  vec2 at = v.xy * u_lens.x + u_lens.yz * far;
  float w = far + back;
  return vec4(at * u_frame.xy + u_frame.zw * far, (u_depth.x - u_depth.y / max(w, 1e-4)) * far, far);
}
`;

/** What a film needs: sculptures with bones, some that are there many times, fronts, and ground that is seen flatter than usual (see Film). */
interface Needs {
  bones: boolean;
  flocks: boolean;
  fronts: boolean;
  flat: number;
}
/** The same shader for one film. It only gets what that one needs, because every dot takes a little longer with all of it. */
export const madeFor = ({ bones, flocks, fronts, flat }: Needs, shader: string) =>
  shader.replace('\n', `\n#define FLAT ${flat.toFixed(3)}\n${bones ? `#define BONES ${MOST * 3}\n` : ''}${flocks ? '#define FLOCKS\n' : ''}${fronts ? '#define FRONTS\n' : ''}`);

/** For the gap around it, a hull is drawn a few times more: moved a little to every side, and this many metres further back. */
const BACK = 0.16;
export const HULL_VERTEX = SPACE + /* glsl */ `
uniform vec4 u_back; // how far back it is, the size of the gap on the canvas, and the angle from one side to the next
uniform vec4 u_cut;  // a plane that it's cut off at: 0 on one side and 1 on the other
out float v_left;
void main() {
  int which = again();
  float far, side = float(which) * u_back.w, back = u_back.x;
#ifdef FLOCKS
  back *= a_where.w;
#endif
  vec3 p = inside();
  v_left = dot(p, u_cut.xyz) + u_cut.w;
  gl_Position = project((u_model * vec4(p, 1.)).xyz, which > 0 ? back + ${BACK} : back, far);
  if (which > 0) gl_Position.xy += vec2(cos(side), sin(side)) * u_back.yz * far;
}
`;

export const HULL_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
${WINDOW}${FRONT}
uniform float u_solid; // how much of what is behind it it hides
#ifdef FRONTS
uniform vec4 u_page;   // from pixels to units of the page
#endif
in float v_left;
void main() {
  if (v_left < .5 || u_corner.y != 0. && beyond(gl_FragCoord.xy) * u_corner.y > 0.) discard;
#ifdef FRONTS
  if (u_front.w != 0. && safe(gl_FragCoord.xy * u_page.xy + u_page.zw) < 0.) discard;
#endif
  // Every spot is about as large as a dot, so one dot after the other shines through.
  if (u_solid < 1. && fract(sin(dot(floor(gl_FragCoord.xy / 3.), vec2(12.99, 78.23))) * 43758.55) > u_solid) discard;
}
`;

export const DOT_VERTEX = SPACE + WINDOW + FRONT + /* glsl */ `
layout(location=1) in vec4 a_look;  // which way it looks, how light the material is, and how much accent colour it has
layout(location=2) in vec4 a_light; // the light from the front, from behind, how open the place is, and how rare dots are here

uniform vec4 u_crowd;   // how many dots there are, how many of them are on one square unit, how many each of them stands for, and how many know their way
uniform int u_first;    // which of them these are
uniform float u_from;   // the number that the first one of them would have
uniform vec4 u_shine;   // how much of the light is baked in, how strong it is from the front and from behind, and how much of it glows
uniform float u_pale;   // how much lighter its colours are on black paper
uniform vec2 u_hair;    // whether helpers follow its hair, and how much larger than usual its dots can get
uniform float u_grooves; // how much ink there is where the accent colour gets dark, on white paper
uniform float u_inside; // how much of the light gets into it, if we can look inside
uniform vec3 u_lamp, u_behind; // where the light comes from, for whatever has none baked in
uniform float u_dark, u_dot;   // the theme, and the size of a dot in pixels
uniform float u_ratio;  // pixels in a CSS pixel
uniform vec4 u_air;     // how long the film is exposed, where the haze begins, how deep it is (1 / metres), and how thick it gets
uniform vec4 u_there;   // how much of it is there, how far its dots are from their places, how much haze is in front of it, and how strong its outline is
uniform vec4 u_fade;    // where it fades out: 0 on one side of a plane, and 1 on the other
uniform vec3 u_drain;   // the place on the page that its dots flow to, and how far they have come
uniform vec4 u_canvas;  // its size in CSS pixels, and where the picture begins and ends
uniform vec2 u_sides;   // where its middle is, and how far to both sides it goes
uniform vec4 u_text[${MAX_TEXT}];
uniform int u_blocks;
uniform float u_room;

flat out float v_radius;
flat out float v_accent;

const vec4 NOWHERE = vec4(2., 2., 2., 1.);

vec3 random(uint n) {
  uvec3 v = uvec3(n, n ^ 0x9e3779b9u, n + 77u) * 1664525u + 1013904223u;
  v += v.yzx * v.zxy;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3(v) / 4294967295.;
}

void main() {
  // Most of the dots don't make it onto the page. The sooner that is clear, the better.
  gl_Position = NOWHERE;
  uint id = uint(gl_VertexID);
  int helper = u_first + again();
  float each = 1.;
  mat3 turned = mat3(u_model);
#ifdef FLOCKS
  each = a_where.w;
  if (u_flock) id += uint(gl_InstanceID) * 4099u;
#endif
  vec3 own = inside();
  // Two numbers are enough for a direction: the sides of an octahedron, folded open.
  vec3 n = vec3(a_look.xy * 2. - 1., 0.);
  n.z = 1. - abs(n.x) - abs(n.y);
  if (n.z < 0.) n.xy = (1. - abs(n.yx)) * mix(vec2(-1.), vec2(1.), step(0., n.xy));
#ifdef BONES
  n = vec4(n, 0.) * moved;
#endif
#ifdef FLOCKS
  n = spun(n);
#endif
  vec3 p = (u_model * vec4(own, 1.)).xyz, world = normalize(turned * n), eye = normalize(u_eye - p);
  float facing = dot(world, eye), inner = 1.;
  if (facing < 0.) {
    // Nobody can see the inside of anything, unless it's cut open.
    if (u_inside == 0.) return;
    world = -world;
    facing = -facing;
    inner = u_inside;
  }
  // How many of them there are here, compared to where there are the most. Every step halves them.
  float part = exp2(-15. * a_light.w);
  if (helper > 0) {
    // Its helpers sit around it, halfway to its neighbours. For the first three, its file may say which way leaves the smallest gaps.
    vec3 side = normalize(cross(n, abs(n.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.)));
    float way = float(helper) < u_crowd.w ? (fract(a_place.w * 255.996) * 7.03 + .5) * .2618 + float((gl_VertexID + helper) % 3) * 2.0944 : random(id + 31u).x * 6.2832 + float(helper) * 2.4;
    float apart = .5;
    if (u_hair.x > 0.) {
      // On hair, they go up and down the strand.
      vec3 some = random(id + uint(helper) * 7919u);
      way = 1.5708 + 3.1416 * float(helper % 2) + (some.x - .5) * .5;
      apart = (.35 + .5 * float((helper + 1) / 2)) * mix(.8, 1.2, some.y);
    }
    own += (cos(way) * side + sin(way) * cross(n, side)) * apart * each / sqrt(u_crowd.y * part);
    id += uint(helper) * 262144u;
    p = (u_model * vec4(own, 1.)).xyz;
  }
  n = world;
  if (u_there.y > 0.) p += (random(id) - .5) * u_there.y;

  float far;
  vec4 at = project(p, 0., far);
  if (far < .01 || u_drain.z <= 0. && max(abs(at.x), abs(at.y)) > 1.02 * far) return;
  float tone = a_look.z, accent = a_look.w, open = a_light.z;
  vec2 shade = vec2(1.);
#ifdef FLOCKS
  if (u_flock) {
    accent = pow(accent, exp2(2. - 4. * a_lit.w));
    open *= a_lit.z;
    shade = a_lit.xy;
  }
#endif

  // Light.
  float front = max(dot(n, u_lamp), 0.), behind = max(dot(n, u_behind), 0.);
  front = mix((.12 + 1.2 * front) * open, a_light.x, u_shine.x) * u_shine.y * shade.x;
  behind = mix(behind * open, a_light.y * 1.05, u_shine.x) * .5 * u_shine.z * shade.y;
  float lit = (front + behind) * u_air.x * inner, edge = u_there.w * smoothstep(.62, 1., 1. - facing), much;
  if (u_dark < .5) {
    much = 1. - pow(clamp(lit * mix(.1, 1., tone), 0., 1.), .62);
    much = max(mix(much, .16 + .8 * much, accent), min(edge, 1.) * .5) * .92;
  } else {
    // On black, a dark red or orange would be almost nothing, so the accent colour always is a bit brighter than that.
    tone = mix(tone, 1., u_pale);
    much = pow(clamp(lit * mix(.05, 1., mix(tone * tone, max(tone * tone, .2 + .5 * tone), accent)), 0., 1.), 1.15) * .95 + edge * .14 * max(tone, .5);
  }
  // The light from behind colours whatever it touches.
  float glow = clamp(u_shine.w * smoothstep(.45, 1., 1. - facing) * (.25 + behind * 2.), 0., 1.);
  much = clamp(max(much, glow * .7) * (1. - u_there.z) * (1. - u_air.w * smoothstep(0., 1., (far - u_air.y) * u_air.z)), 0., .95);
  if (much < .012) return;
  accent *= 1. - u_grooves * (1. - u_dark) * smoothstep(.42, .88, much);

  // How many dots there would be on a pixel if all of them were there, and how many it takes.
  float px = length(turned[0]) * each * u_lens.x * u_lens.w / far;
  float full = u_crowd.y * u_crowd.z * part / (px * px) / max(facing, FLAT);
  // Dots cover each other here and there. The darker it gets, the more ink that takes.
  float ink = much / (1. - .45 * much * much);
  float r = u_dot * mix(.78, 1.5, much * much * much), share = ink / (3.1416 * r * r) / full;
  if (share > 1.) {
    // There aren't enough of them, so they have to be larger.
    r = min(sqrt(ink / (3.1416 * full)), u_dot * u_hair.y);
    share = 1.02;
  }
  float rank = (float(gl_VertexID) + .5 - u_from) / u_crowd.x;
  rank = (float(helper) + rank) / u_crowd.z;
  if (rank > share) return;
  r *= smoothstep(share, share * .9, rank) * smoothstep(0., .6, u_there.x * 1.6 - random(id + 9u).x) * clamp(dot(own, u_fade.xyz) + u_fade.w, 0., 1.);

  vec2 clip = at.xy / far;
  if (u_drain.z > 0.) {
    // Whatever is close to the drain goes first, on a spiral, faster and faster. It passes in front of everything. Two arms of the
    // spiral are ahead of the rest.
    vec2 way = (clip - u_frame.zw) / u_frame.xy - u_drain.xy;
    float away = length(way) + 1e-3, late = .1 * random(id + 13u).y + .5 * min(away / 4.5, 1.) + .4 * (.5 + .5 * sin(2. * atan(way.y, way.x) + 5. * log(away)));
    float gone = clamp(u_drain.z * 1.7 - .7 * late, 0., 1.), left = 1. - gone * gone;
    if (left < .03) return;
    float a = -2. * log(left), c = cos(a), s = sin(a);
    clip = (u_drain.xy + mat2(c, s, -s, c) * way * left) * u_frame.xy + u_frame.zw;
    at.xy = clip * far;
    at.z = mix(at.z, -far, smoothstep(0., .1, gone));
    r *= pow(left, .8);
  }

#ifdef FRONTS
  if (u_front.w != 0.) {
    vec2 at_ = (clip - u_frame.zw) / u_frame.xy, whirl;
    float inside_ = safe(at_), gone;
    vec3 dust = random(id + 77u);
    if (inside_ < -1.1 || u_front.w > 0. && inside_ < 0.) return;
    if (u_front.w < 0.) {
      // Whatever the front gets to turns into dust, and flies ahead of it for a moment.
      gone = smoothstep(.34, -1.1, inside_ + .5 * (dust.z - .5) * smoothstep(1.2, 0., inside_));
      at_.x -= max(-inside_, 0.) * mix(.96, 1.3, dust.x) + .5 * gone * dust.x * dust.x;
    } else {
      // And everything behind it settles where it belongs.
      gone = smoothstep(.95 * mix(.45, 1., dust.z), 0., inside_);
      at_.x += .42 * gone * gone * dust.x;
    }
    whirl = vec2(sin(at_.y * 9. + u_front.z * 6. + dust.z * 2.), sin(at_.x * 7. - u_front.z * 9. + dust.y * 2.));
    at_ += gone * gone * (vec2(.10, .16) * whirl + vec2(.05, .34) * (dust.yz - .5));
    clip = at_ * u_frame.xy + u_frame.zw;
    at.xy = clip * far;
    at.z = mix(at.z, -far, smoothstep(.1, .35, gone));
    r *= mix(1., .35, gone) * smoothstep(1., .8, gone);
  }
#endif

  // The picture ends softly, and leaves room for words: the closer to them, the more dots stay away.
  vec2 css = (vec2(clip.x, -clip.y) * .5 + .5) * u_canvas.xy;
  float shy = random(id + 21u).z;
  r *= smoothstep(0., 9., min(min((css.y - u_canvas.z) * 1.7, u_canvas.w - css.y), (u_sides.y - abs(css.x - u_sides.x)) * .28) - shy * 48.);
  if (u_corner.y != 0.) r *= smoothstep(0., 3. * u_dot, -beyond((clip * .5 + .5) * u_canvas.xy * u_ratio) * u_corner.y);
  for (int i = 0; i < u_blocks; i++) r *= smoothstep(0., 7., length(max(abs(css - u_text[i].xy) - u_text[i].zw, 0.)) - u_room * (.3 + 2.6 * shy));
  if (r < .12) return;

  v_radius = r;
  v_accent = max(float(id * 2654435769u >> 8) / 16777216. < accent * .94 ? 1. : 0., step(random(id + 5u).y, glow));
  gl_PointSize = 2. * r + 1.;
  gl_Position = at;
}
`;

export const DOT_FRAGMENT = /* glsl */ `#version 300 es
precision mediump float;
uniform vec3 u_ink, u_accent;
flat in float v_radius;
flat in float v_accent;
out vec4 color;
void main() {
  float cover = clamp(v_radius + .5 - length(gl_PointCoord - .5) * (2. * v_radius + 1.), 0., 1.);
  color = vec4(mix(u_ink, u_accent, v_accent) * cover, cover);
}
`;

/** The dots of a film's own sky. `sky` says where each of them is on the page: `Mark sky(uint id, float many)`, and it can read `rows` times four numbers. With `#define DEEP` in it, the last part of a place is how far away it is, so that dots can be in front of things. */
export const skyShader = (sky: string, rows: number) => /* glsl */ `#version 300 es
precision highp float;

uniform vec4 u_data[${rows}];
uniform vec2 u_depth;
uniform vec4 u_frame;
uniform vec4 u_canvas;
uniform vec4 u_text[${MAX_TEXT}];
uniform float u_time, u_dark, u_dot, u_room, u_many, u_there;

flat out float v_radius;
flat out float v_accent;

struct Mark { vec3 p; float lit; float weight; float accent; };
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
${sky}
void main() {
  gl_Position = vec4(2., 2., 2., 1.);
  Mark m = sky(uint(gl_VertexID), u_many);
  if (m.weight < .05) return;
  vec2 at = m.p.xy * u_frame.xy + u_frame.zw, css = (vec2(at.x, -at.y) * .5 + .5) * u_canvas.xy;
  if (max(abs(at.x), abs(at.y)) > 1.02) return;
  vec3 shy = random(uint(gl_VertexID) + 21u);
  float r = 1.35 * u_dot * m.weight * smoothstep(0., .6, u_there * 1.6 - shy.x);
  r *= smoothstep(0., 40., css.y) * smoothstep(0., 40., u_canvas.y - css.y);
  for (int i = 0; i < ${MAX_TEXT}; i++) r *= smoothstep(0., 7., length(max(abs(css - u_text[i].xy) - u_text[i].zw, 0.)) - u_room * (.3 + 2.6 * shy.z));
  if (r < .12) return;
  v_radius = r;
  v_accent = m.accent;
  gl_PointSize = 2. * r + 1.;
  gl_Position = vec4(at, .99998, 1.);
#ifdef DEEP
  if (m.p.z > 0.) gl_Position.z = .5 * (u_depth.x - u_depth.y / m.p.z) - .5;
#endif
}
`;
