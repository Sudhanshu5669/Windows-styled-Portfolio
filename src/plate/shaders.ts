// Two small programs. `move` runs once per dot on the GPU and writes the dot's
// next position into a buffer (transform feedback). `draw` paints those
// positions. The CPU only sets a handful of uniforms per frame.

import { MAX_HIDE, RANGE } from './stipple';

const f = (x: number) => x.toFixed(4);

/** How many blocks of text the dots can keep clear of at once. */
export const MAX_TEXT = 10;

/** How many parts a wide drawing can have. */
export const MAX_PARTS = 80;

/** How many rows of four numbers a figure can hand to its shader (see `data` in figure.ts). */
export const MAX_ROWS = 42;

/** Where a part of a wide drawing belongs (see `aside` in figure.ts). */
const ASIDE = /* glsl */ `
uniform bool u_wide;
uniform float u_aside[${MAX_PARTS}];
vec2 aside() { return vec2(u_wide ? u_aside[int(a_info.w)] : 0., 0.); }
`;

const MOVE_HEAD = /* glsl */ `#version 300 es
precision highp float;

layout(location=0) in vec4 a_pos;   // where the dot is now, and how strong it is
layout(location=1) in vec4 a_vel;   // how it is moving, and how much accent colour it has
layout(location=2) in vec4 a_rest;  // resting place in the figure, spare a
layout(location=3) in vec4 a_norm;  // surface normal, spare b
layout(location=4) in uvec4 a_info; // part, tone, hide, order
layout(location=5) in vec4 a_rand;  // four constant random numbers

uniform float u_time, u_dt, u_since, u_dark, u_snap;
uniform float u_grow; // seconds since the sides of a wide drawing began to appear
uniform vec4 u_live, u_lived; // the figure's own numbers, this frame and last
uniform vec4 u_pointer; // xy in view units, z radius, w strength
uniform vec4 u_data[${MAX_ROWS}]; // more of those
uniform mat3 u_cam;
uniform vec3 u_at;
uniform float u_dist;
${ASIDE}
out vec4 v_pos;
out vec4 v_vel;

const vec3 LIGHT = vec3(-.46, .70, .54);
vec4 live;
bool past; // working out where the dot was a frame ago, rather than where it is
// What a figure can change about a dot:
float loose = 1.; // how easily the pointer moves it
float grip = 1.; // how firmly it is held to its place. At 0 it stays where it is
bool jump = false; // goes straight to its place, however far that is, instead of flying there
float stiff = 0.; // how fast it is dragged to its place, on top of that. With ONCE, a dot on a spring stays behind what moves

// One mark on the page. lit: 0 in shadow .. 1 in full light, or -1 for a line
// that is equally strong in both themes. weight: 0 hides the mark.
struct Mark { vec3 p; float lit; float weight; float accent; };

int part() { return int(a_info.x); }
float tone() { return float(a_info.y) / 255.; }
float order() { return float(a_info.w); }
vec3 rest() { return a_rest.xyz * ${f(RANGE)}; }
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
vec3 toEye(vec3 p) { return normalize(u_at + vec3(0., 0., u_dist) * u_cam - p); }
// Where in the picture a place turns up.
vec2 pictured(vec3 p) { vec3 v = u_cam * (p - u_at); return v.xy * u_dist / (u_dist - v.z) + aside(); }

// Light on a surface, softened so shadows keep some dots in them.
float shade(vec3 n) { return smoothstep(-.35, 1., dot(n, LIGHT)); }
`;

const MOVE_MAIN = /* glsl */ `
// Ink on paper marks the shadows. Chalk on slate marks the light.
float strength(Mark m) {
  if (m.lit < 0.) return m.weight;
  float ink = mix(1., .14, pow(m.lit, .8)), chalk = mix(.10, 1., m.lit * m.lit);
  return m.weight * max(mix(ink, chalk, u_dark), tone());
}

void main() {
#ifdef ONCE
  live = u_live;
  Mark now = place(u_time), was = now;
#else
  live = u_lived;
  past = true;
  Mark was = place(u_time - u_dt);
  live = u_live;
  past = false;
  Mark now = place(u_time);
#endif
  vec3 off = a_pos.xyz - was.p, vel = a_vel.xyz;
  float grown = smoothstep(0., .5, u_grow - .3 - .26 * abs(pictured(now.p).x)), ink = strength(now) * grown;

  // Reduced motion, or a dot that starts its loop again: go straight there.
  if (u_snap > .5 || jump || distance(now.p, was.p) > .3) {
    v_pos = vec4(now.p, ink);
    v_vel = vec4(0., 0., 0., now.accent);
    return;
  }

  // After a page change the dots drift for a moment, then find their places.
  float settle = smoothstep(0., 1., (u_since - a_rand.x * .5) / .95);
  float pull = mix(2.5, 90., settle * settle) * grip, drag = mix(2.4, 17., settle);
  vec3 force = -pull * off - drag * vel;
  vec3 q = a_pos.xyz * 1.7 + a_rand.yzw;
  force += (1. - settle) * 3.2 * vec3(sin(q.y * 2.3 + u_time), cos(q.x * 1.9 - u_time), sin((q.x + q.y) * 1.3));

  // The pointer parts the dots like a finger in sand.
  vec2 away = pictured(a_pos.xyz) - u_pointer.xy;
  float near = exp(-dot(away, away) / (u_pointer.z * u_pointer.z));
  force += transpose(u_cam) * vec3(away / (length(away) + 1e-3) * near * u_pointer.w * loose, 0.);

  float held = exp(-u_dt * stiff);
  vel = (vel + force * u_dt) * held;
  off = (off + vel * u_dt) * held;
  float follow = (1. - exp(-u_dt * 9.) * held) * grip;
  // Strength follows slowly, but not after a jump. A dot that dives under water and starts again elsewhere would
  // stay invisible there for a moment, and the other way round.
  float shown = a_pos.w;
  if (distance(now.p, was.p) > .1) shown += (ink - strength(was) * grown) * grip;
  v_pos = vec4(now.p + off, mix(shown, ink, follow));
  v_vel = vec4(vel, mix(a_vel.w, now.accent, follow));
}
`;

export const moveShader = (figure: string) => MOVE_HEAD + figure + MOVE_MAIN;

/** Transform feedback needs a fragment stage to link, even though it never runs. */
export const NO_FRAGMENT = /* glsl */ `#version 300 es
precision lowp float;
void main() {}
`;

export const DRAW_VERTEX = /* glsl */ `#version 300 es
precision highp float;

layout(location=0) in vec4 a_pos;
layout(location=1) in vec4 a_vel;
layout(location=4) in uvec4 a_info;

uniform mat3 u_cam;
uniform vec3 u_at;
uniform float u_dist;
uniform vec4 u_frame; // xy world-to-clip scale, z device pixels per world unit, w largest dot radius in device pixels
uniform vec4 u_canvas; // xy middle of the drawing in clip space, zw size of the canvas in CSS pixels
uniform vec4 u_text[${MAX_TEXT}]; // blocks of text: xy middle, zw half the size, in CSS pixels
uniform float u_room; // how far from those the dots begin to shrink
uniform bool u_hide;  // first pass: lay down invisible discs that hide what is behind a surface
uniform float u_thin; // how far behind that surface they are
uniform float u_far;  // how far away from us the drawing ends
uniform bool u_bleeds; // runs off the left and right of the canvas
uniform bool u_backdrop; // behind everything there is
${ASIDE}
flat out float v_radius;
flat out float v_accent;

void main() {
  vec3 v = u_cam * (a_pos.xyz - u_at);
  float w = u_dist - v.z, zoom = u_dist / w;
  float hide = float(a_info.z) / 255. * ${f(MAX_HIDE)};
  float radius = u_hide
    ? hide * .5 * u_frame.z * zoom * step(.04, a_pos.w + .04)
    : u_frame.w * a_pos.w * sqrt(zoom);
  vec2 at = (v.xy * u_dist / w + aside()) * u_frame.xy + u_canvas.xy;
  if (!u_hide) {
    // Dots shrink away towards the edge of the canvas, so no picture looks cropped. A wide one is meant to run off it.
    vec2 edge = smoothstep(vec2(0.), vec2(28.), (1. - abs(at)) * .5 * u_canvas.zw);
    radius *= (u_bleeds ? 1. : edge.x) * edge.y;
    // They do so around text too, the way an engraver leaves room for the title.
    vec2 px = (vec2(at.x, -at.y) * .5 + .5) * u_canvas.zw;
    for (int i = 0; i < ${MAX_TEXT}; i++) {
      radius *= smoothstep(u_room / 8., u_room, length(max(abs(px - u_text[i].xy) - u_text[i].zw, 0.)));
    }
  }
  v_radius = radius;
  v_accent = a_vel.w;
  gl_PointSize = 2. * radius + 1.;
  // Linear depth. The hiding discs sit slightly behind the surface they stand for.
  float depth = u_backdrop ? .99999 : (w + (u_hide ? u_thin : 0.)) / u_far * 2. - 1.;
  gl_Position = radius < (u_hide ? .01 : .12)
    ? vec4(2., 2., 2., 1.)
    : vec4(at * w, depth * w, w);
}
`;

export const DRAW_FRAGMENT = /* glsl */ `#version 300 es
precision mediump float;

uniform bool u_hide;
uniform vec3 u_ink, u_accent;
flat in float v_radius;
flat in float v_accent;
out vec4 color;

void main() {
  float d = length(gl_PointCoord - .5) * (2. * v_radius + 1.);
  if (u_hide) {
    if (d > v_radius) discard;
    color = vec4(0.);
    return;
  }
  float cover = clamp(v_radius + .5 - d, 0., 1.);
  color = vec4(mix(u_ink, u_accent, v_accent) * cover, cover);
}
`;
