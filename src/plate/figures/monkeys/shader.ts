import type { Vec3 } from '../../stipple';
import { DRAWN } from './crowd';
import { BELLY_AT, BONE, CHEST_AT, HEAD_AT, HEAD_SIZE, HIPS, SHOULDER, SNOUT_AT } from './monkey';
import { ARM, BODY, CARRIAGE, EYE, KEY, LETTER, MOUTH, OUTLINE, PAGE, STILL, TAIL, TEXT, WORDS } from './parts';
import { SPACE } from './space';
import { FOUND, NUMBERS, ONLY_S } from './story';
import { COLUMNS, LETTERS, NOVELS, PAGES, SENTENCE, TYPES, WORD } from './texts';
import { KEYS, SHEET, SLOT, TYPED } from './typewriter';

const n = (x: number) => x.toFixed(4);
const vec3 = (v: Vec3) => `vec3(${v.map(n).join()})`;

/**
 * Everything that the monkeys do. Each of them is worked out from nothing but its row, its column and the time.
 *
 * Graphics drivers put a copy of every function wherever it is used, and take their time to go through all of that. So what
 * several parts need is worked out once, before it goes on to any of them, and there is only one way out at the end.
 */
export const glsl = /* glsl */ `
#define ONCE
layout(std140) uniform Story { vec4 u_now[${NUMBERS}]; uvec4 u_type[${TYPES.length}]; uvec4 u_page[${(PAGES.length * LETTERS) / 8}]; };
${SPACE}
const float HEAD_SIZE = ${n(HEAD_SIZE)}, BONE = ${n(BONE)};
const vec3 HEAD_AT = ${vec3(HEAD_AT)}, HIPS = ${vec3(HIPS)}, SHOULDER = ${vec3(SHOULDER)}, SNOUT_AT = ${vec3(SNOUT_AT)}, SLOT = ${vec3(SLOT)};
/** Half the width of a sheet of paper and its height, up in the air. In the typewriter, half the width is LITTLE. */
const float WIDE = ${n(SHEET.wide)}, HIGH = ${n(SHEET.high)}, LITTLE = ${n(TYPED.wide)};
/** A dot that doesn't show, and hides nothing. */
const float GONE = -.05;
/** Where letters leave the typewriter, from its slot. They have to stay in front of the page, and that is turned. */
const vec3 OUT = vec3(0., .03, .16);

uvec3 roll(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
/** Three numbers between 0 and 1 that are always the same for these three. */
vec3 dice(int a, int b, int c) { return vec3(roll(uvec3(ivec3(a, b, c) + 8192)) >> 8u) / 16777215.; }

/** Turns something to our right. */
vec3 yawed(vec3 p, mat2 by) { p.xz = by * p.xz; return p; }
/** Gets there a little too far, and comes back. */
float swing(float x) { x = clamp(x, 0., 1.) - 1.; return 1. + 2.4 * x * x * x + 1.4 * x * x; }

Mark place(float t) {
  int what = part(), row = int(order()), slot = int(round(a_rest.w * 1000.));
  vec3 p = rest(), nn = a_norm.xyz;
  float b = a_norm.w, solid = tone();
  vec4 cam = u_now[0], word = u_now[1], look = u_now[2], show = u_now[3], point = u_now[4];
  // A disc doesn't show, but it hides what is behind it.
  bool air = what == ${WORDS}, flat_ = dot(nn, nn) < .1, disc = a_info.z > 0u && solid < .5;

  // --- Who it is ---

  int column = slot + int(cam.x);
  vec3 luck = dice(column, row, 0);
  float size = sizeOf(float(row)), back = float(row) * 1.5, yaw = air ? YAW : YAW + (luck.y - .5) * .16;
  float across = ((air ? word.x : float(slot)) + .5 * float(row & 1) - cam.y + (air ? 0. : (a_rand.x - .5) * cam.z)) * SPACING + ASIDE + (row > 0 ? (luck.x - .5) * .16 : 0.);
  mat2 turned = turn(-yaw);

  // --- What it is doing ---

  // First it types. A beat is one letter, and its hands take turns.
  bool hero = row == 0 && column == int(cam.x) + int(show.x);
  float beat = cam.w * mix(4.6, 7.4, luck.y) + luck.z * 90. + float(column % 7) * 13.;
  // Then it may look at what somebody else has typed. The news takes a moment to get there.
  float aside_ = across - (look.x - cam.y) * SPACING - ASIDE, fromWord = length(vec2(aside_, back)), news = .07 + .16 * fromWord + .3 * luck.z;
  float stare = smoothstep(0., .35, look.y - news) * (1. - smoothstep(0., .5, look.z - news * .5)) * smoothstep(9., 5., fromWord);
  // And in the end it takes its page out, holds it up and throws it away.
  float fromPage = length(vec2(across - (show.x - cam.y) * SPACING - ASIDE, back)), late = hero ? 0. : .75 + .62 * log2(1. + fromPage) + .3 * luck.x;
  float since = show.y - late, over = show.z - .4 * late, flown = max(over - .2, 0.);
  float grab = smoothstep(0., .2, since) * (1. - smoothstep(.45, 1., over));
  float lift = swing((since - .22) / .6) * step(.22, since) * (1. - smoothstep(.35, .95, over)), up = clamp(lift, 0., 1.);
  float busy = (1. - stare) * (1. - grab) * (hero ? 1. + .25 * look.w : 1.);

  // --- How it moves while it does that ---

  float hit = exp(-5. * fract(beat)) * busy, toWord = atan(-aside_, back + .35);
  mat2 bodied = turn(-mix(mix(yaw, toWord, .35 * stare), .1 * sin(t * 1.7 + luck.z * 6.), up));
  // It crouches before it jumps up, and before it throws.
  float hop = .055 * lift - .03 * smoothstep(0., .12, since) * smoothstep(.34, .2, since) + .012 * lift * abs(sin(t * 4.2 + luck.x * 6.)) - .04 * smoothstep(0., .12, over) * smoothstep(.26, .14, over);
  float high = hop - .006 * hit + .003 * sin(t * 1.9 + luck.x * 6.);
  vec3 hips = yawed(HIPS, turned), headAt = hips + yawed(HEAD_AT - HIPS, bodied) + vec3(0., high, .03 * lift), slotAt = yawed(SLOT, turned);

  // --- Letters ---

  // A dot of one: which text it is on, which letter of it, and where it is on that, from its middle.
  int nth = int(round(p.x * 20.)), cell = int(round(p.y * 10.)), sub = 0, text = int(word.y);
  float born = floor((beat - float(nth)) / 3.) * 3. + float(nth);
  vec3 luckier = what == ${LETTER} ? dice(column, row, int(born) + 5000) : dice(column, row, 7);
  uvec3 letter = uvec3(0u);
  vec2 at = vec2(0.);
  bool blank = false;
  if (what >= ${TEXT}) {
    // The one who holds up its page first has the first novel, and every other monkey has another one than those next to it.
    // (What % does with a negative number is up to the graphics card, so there is something on top that makes no difference.)
    int page = (column + row * 8 + ${NOVELS.length * 1000 - FOUND[2]}) % ${NOVELS.length};
    if (air) {
      int i = int(round(p.x * 200.));
      page = ${NOVELS.length} + max(text - 1, 0);
      nth = text == 1 ? i / 80 : i / 20;
      cell = text == 1 ? i % 80 / 4 : i % 20;
      sub = i % 4;
    }
    uvec4 eight = u_page[page * ${LETTERS / 8} + nth / 8];
    int two = nth % 8 / 2;
    uint pair = two < 2 ? (two == 0 ? eight.x : eight.y) : two == 2 ? eight.z : eight.w, one = nth % 2 == 0 ? pair & 65535u : pair >> 16u;
    letter = what == ${LETTER} ? uvec3(page == ${ONLY_S} ? ${TYPES.indexOf('s')}u : uint(luckier.x * 25.99), 0u, 0u) : uvec3(one & 127u, one >> 7u & 31u, one >> 12u & 15u);
    uvec4 dots = u_type[min(letter.x, ${TYPES.length - 1}u)];
    int five = cell / 5;
    uint spot = (five < 2 ? (five == 0 ? dots.x : dots.y) : five == 2 ? dots.z : dots.w) >> uint(6 * (cell % 5)) & 63u;
    at = vec2(float(spot / 8u) - 2., 3. - float(spot % 8u));
    blank = spot >= 40u || what != ${LETTER} && one == 65535u || air && text < 1;
  }

  // --- Its page ---

  // It comes out of the typewriter with its back to us, a line at a time, and turns around on its way up.
  float lines = mod(beat / 30., 9.), typed = mix(.1 + ${n((TYPED.high - 0.1) / 9)} * (floor(lines) + smoothstep(.93, 1., fract(lines))), .1, smoothstep(8.93, 9., lines));
  float spin = mix(yaw + 3.14159, 6.28319, smoothstep(.1, .95, up)) + .06 * sin(t * 1.9 + luck.y * 6.) * up, lean = .05 * sin(t * 1.9 + luck.y * 6.);
  vec3 over_ = vec3(.1, 1.2, .12), base = mix(mix(slotAt, over_, lift), mix(over_, vec3(hips.x, .965 + hop, -.03), lift), lift);
  float wide = mix(LITTLE, WIDE, up), tall = mix(typed, HIGH, up), whole = HIGH * wide / WIDE;
  vec3 right = vec3(cos(spin), 0., -sin(spin)), top = mix(yawed(vec3(0., .97, .24), turned), vec3(lean, .998, -.05), up);

  // --- Where the dot is ---

  vec3 q = vec3(0.);
  float weight = 1., accent = 0., light = -1.;

  if (what == ${PAGE} || what == ${TEXT}) {
    if (flown > 0.) {
      // Thrown up, it tumbles, and then it's gone. There is a new one in the typewriter by then.
      bool gone = flown > 1.6;
      float tumble = flown * (5. + 5. * luckier.z);
      lean = (luckier.y - .5) * 3. * flown;
      base = gone ? slotAt : base + vec3((luckier.x - .5) * 1.1 * flown, (2.4 + .8 * luckier.y) * flown - .8 * flown * flown, .25 * flown);
      right = gone ? -yawed(vec3(1., 0., 0.), turned) : vec3(cos(lean), sin(lean), 0.);
      top = gone ? yawed(vec3(0., .97, .24), turned) : vec3(-sin(lean) * cos(tumble), cos(lean) * cos(tumble), sin(tumble));
      weight = gone ? step(1.75, flown) : 1. - smoothstep(.9, 1.5, flown);
      if (gone) { wide = LITTLE; whole = HIGH * LITTLE / WIDE; tall = .1 * smoothstep(1.7, 2.6, flown); }
    }
    bool words = what == ${TEXT}, written = words || b < -.1;
    if (words) {
      float pitch = 1.76 / ${n(COLUMNS * 6 - 1)};
      p.x = -.88 + (float(letter.y) * 6. + 2. + at.x) * pitch;
      p.y = .9 - (float(letter.z) * 11. + 3. - at.y) * pitch * WIDE / HIGH;
    }
    // What you can see of the text is its beginning. The rest is still in the typewriter.
    float v = written ? tall - (1. - p.y) * whole : p.y * tall;
    vec3 face = cross(right, top);
    float front = smoothstep(.1, .35, face.z);
    // It bends a little, and more while it moves.
    float bend = (.05 * sin(p.y * 3. + t * 2.3 + luck.x * 6.) * up + .1 * sin(3.14 * p.y) * up * (1. - up) * 4.) * (flown > 0. ? .5 : 1.);
    q = base + right * p.x * wide + top * v + face * (bend + (written ? .012 * sign(face.z) : 0.));
    if (blank || v < 0. || weight < .02) weight = GONE;
    // The small discs are for a page in the typewriter, and the large ones for the same page up in the air. Seen from its edge, it hides nothing.
    else if (disc) weight = (b > .75 ? up > .3 : up < .6) && abs(face.z) > .45 ? 1. : GONE;
    // On its back, you see where some of the ink went through.
    else if (written) { weight *= mix(words && a_rand.w > .3 ? 0. : .45, words ? .85 : .7, front); accent = front; }
    else weight *= mix(.6, .95, up);
  } else if (air) {
    float pitch = text == 1 ? .0235 : .0155, nth_ = float(letter.y), each = text == 1 ? .2 : .085, long_ = text == 1 ? ${n(WORD.length)} : ${n(SENTENCE.length)};
    float after = (word.z - nth_ - 1.) * each;
    if (text == 1) at += (vec2(sub & 1, sub >> 1) - .5) * .5;
    // It jumps out of the typewriter and finds its place in line. Once all of them are there, it dawns on everybody.
    float there = swing(after / .3), dawn = word.w - .035 * nth_, wave = exp(-dawn * 5.) * sin(dawn * 14.) * step(0., dawn);
    q = mix(slotAt + OUT, vec3(-ASIDE + (nth_ - (long_ - 1.) * .5) * 6. * pitch, 1.15, .2), there);
    q.xy += at * pitch * mix(.4, 1., clamp(there, 0., 1.)) * (1. + .25 * wave);
    q.y += .12 * sin(3.14 * clamp(after / .3, 0., 1.)) + .03 * wave + .006 * sin(t * 2. + nth_ * .7);
    weight = blank || after <= 0. ? GONE : text == 1 ? 1.15 : 1.35;
    accent = smoothstep(0., .15, dawn);
  } else if (what == ${LETTER}) {
    // One that makes no sense jumps up, and is gone.
    float age = (beat - born) / 3., rise = 1. - (1. - age) * (1. - age);
    q = slotAt + OUT + vec3((luckier.y - .5) * .3 * age, .34 * rise, 0.);
    q.xy += turn((luckier.z - .5) * 1.6 * age) * at * .0115 * mix(.5, 1., rise);
    weight = blank || busy < .3 ? GONE : .95 * smoothstep(0., .1, age) * (1. - smoothstep(.5, 1., age));
  } else if (what == ${STILL} || what == ${CARRIAGE} || what == ${KEY}) {
    // The carriage goes to the left of whoever types, one step for each letter, and back at the end of the line. Now and then a key goes down.
    float line = mod(beat, 30.), steps = min(floor(line) + smoothstep(0., .3, fract(line)), 27.) / 27.;
    if (what == ${CARRIAGE}) p.x += .06 * mix(-1., 1., steps * (1. - smoothstep(27.5, 29.5, line)));
    if (what == ${KEY}) p.y -= .014 * hit * step(.8, fract(floor(beat) * .618 + floor(p.x * 34.5) * .37 + floor(p.z * 27.) * .23));
    q = yawed(p, turned);
    nn = yawed(nn, turned);
    light = 0.;
  } else if (what == ${BODY}) {
    q = hips + yawed(p - HIPS, bodied) + vec3(0., high * smoothstep(.3, .6, p.y), 0.);
    nn = yawed(nn, bodied);
    light = 0.;
  } else if (what == ${TAIL} || what == ${ARM}) {
    // Something long: where its middle is here, which way it goes, and how thick it is.
    vec3 way;
    float thick;
    if (what == ${TAIL}) {
      // A spiral that sways, and the tip comes last.
      float u = p.y, a = -.8 - 5.2 * u, far = mix(.235, .05, u), sway = .16 * u * sin(t * 1.6 - u * 2.2 + luck.x * 6.3) * (1. + .8 * lift);
      vec2 out_ = vec2(cos(a), sin(a));
      q = yawed(vec3(sway, .47 + far * out_.y + .3 * sway * u, -.53 + far * out_.x), turned);
      way = yawed(vec3(0., -.185 * out_.y - 5.2 * far * out_.x, -.185 * out_.x + 5.2 * far * out_.y), turned);
      thick = .016 * (1. - .45 * u);
    } else {
      // An arm: from the shoulder to a key, or to the page. Keys are hit by one hand after the other.
      float side = sign(b), own = (beat + max(side, 0.)) * .5, f = fract(own);
      vec3 from = dice(column, row, int(own) * 2 + int(side) + 100), to = dice(column, row, int(own) * 2 + int(side) + 102);
      vec3 key = mix(from, to, smoothstep(.15, .75, f));
      key = vec3(side * (.012 + .1 * key.y), ${n(KEYS.first[1] + 0.02)} + ${n(KEYS.up * 3)} * key.x + .05 * busy * smoothstep(0., .3, f) * smoothstep(1., .78, f), ${n(KEYS.first[0] - 0.012)} + ${n(KEYS.back * 3)} * key.x);
      vec3 hold = base + right * wide * mix(-side, side, smoothstep(.2, .8, up)) * mix(.9, .62, up) + top * .045 + vec3(0., 0., .02);
      vec3 shoulder = hips + yawed(vec3(side * SHOULDER.x, SHOULDER.yz) - HIPS, bodied) + vec3(0., high, 0.), reach = mix(yawed(key, turned), hold, grab) - shoulder;
      float far = min(length(reach), 2. * BONE - .002);
      reach = normalize(reach);
      vec3 pole = mix(yawed(vec3(side * .8, -.7, -.35), bodied), vec3(side, .1, .1), up);
      vec3 hand = shoulder + reach * far, elbow = shoulder + reach * far * .5 + normalize(pole - reach * dot(pole, reach)) * sqrt(BONE * BONE - far * far * .25) * 1.35;
      q = mix(mix(shoulder, elbow, p.y), mix(elbow, hand, p.y), p.y);
      way = mix(elbow - shoulder, hand - elbow, p.y);
      thick = mix(.034, .021, p.y);
      // Its hand is at the end of it.
      if (p.z < -.5) { q = hand + vec3(p.x, p.y * mix(1., -1., up), .02); thick = 0.; weight = p.z < -1.5 ? .2 : 1.; }
    }
    vec2 edge = normalize(vec2(-way.y, way.x) + 1e-5);
    float deep = sqrt(max(0., 1. - p.x * p.x));
    flat_ = p.z < .5;
    q += vec3(edge * p.x * thick, thick * (flat_ ? .65 : deep));
    nn = vec3(edge * p.x, deep);
    b = 0.;
    light = flat_ ? -1. : 0.;
  } else if (row >= ${DRAWN}) {
    // At the far end of the hall there is nothing left of them but specks, and a page is one in colour.
    q = headAt + p * HEAD_SIZE + vec3(0., .5 * up * a_rand.z, 0.);
    accent = up * step(.55, a_rand.z);
    weight = solid;
  } else {
    // The rest is on its head, or an outline. Its head looks to our right, and up, and leans to the side.
    vec3 head = vec3(yaw * .74 + .16 * sin(cam.w * .55 + luck.z * 6.3) * busy, -.36 + .16 * sin(cam.w * .83 + luck.x * 6.3) - .05 * hit, .07 * sin(cam.w * .7 + luck.y * 6.3));
    head = mix(head, vec3(clamp(toWord, -1.15, 1.15), .3 * exp(-fromWord * .4) - .02, .1 * sin(t * 1.4 + luck.x * 6.3)), stare);
    head = mix(head, vec3(.12 * sin(t * 1.3 + luck.y * 6.3), .1, .1 * sin(t * 2.1 + luck.x * 6.3)), up);
    // Somebody near the pointer looks at that.
    vec2 off = point.xy - vec2((across + headAt.x) * size, HORIZON - (EYE - headAt.y) * size);
    float curious = point.z * smoothstep(1.7, .7, length(off)) * (1. - .6 * up);
    head = mix(head, vec3(clamp(atan(off.x / size, .8), -1.2, 1.2), clamp(atan(off.y / size, .9), -.6, .7), .08 * sin(t * 1.1 + luck.x * 6.3)), curious);
    // A turned head is this matrix: first it leans, then it looks up, and then to the side.
    vec3 c = cos(head), s = sin(head);
    mat3 nod = mat3(c.x, 0., -s.x, 0., 1., 0., s.x, 0., c.x) * mat3(1., 0., 0., 0., c.y, -s.y, 0., s.y, c.y) * mat3(c.z, s.z, 0., -s.z, c.z, 0., 0., 0., 1.);

    int thing = int(round(b * 10.));
    if (what == ${OUTLINE} && thing > 1) {
      vec3 middle = thing == 2 ? ${vec3(BELLY_AT)} : ${vec3(CHEST_AT)};
      q = hips + yawed(middle - HIPS, bodied) + p + vec3(0., high * smoothstep(.3, .6, middle.y + p.y), 0.);
    } else if (what == ${OUTLINE}) {
      q = headAt + p * HEAD_SIZE;
      if (thing == 1) {
        // In front of the face, only the lower half of its snout has an outline.
        q += nod * SNOUT_AT * HEAD_SIZE;
        weight = mix(smoothstep(.15, -.1, p.y), 1., smoothstep(.93, 1., length(q.xy - headAt.xy) / HEAD_SIZE));
      }
    } else {
      if (what == ${EYE}) {
        vec2 gaze = vec2(clamp(sin(cam.w * .9 + luck.x * 6.3), -.6, .6), -.7) * busy;
        gaze = mix(mix(gaze, vec2(0., .3), stare), vec2(0.), max(curious, up));
        float open = (1. - .9 * smoothstep(.09, 0., abs(mod(t + luck.y * 5., 3.2 + 2. * luck.z) - .4))) * (1. + .25 * stare);
        // The pupil is dark, and the white of the eye is light. In the dark theme it's the other way round with the dots.
        float pupil = 1. - smoothstep(.85, 1.1, length((p.xy - gaze * vec2(.06, .075)) / vec2(.105, .125)));
        weight = smoothstep(.0, .25, (nod * vec3(b * .3, .15, .95)).z) * (p.z > 1.5 ? 1.5 : p.z > .5 ? mix(mix(.2, 1.2, pupil), 1. - pupil, u_dark) : .8);
        p = vec3(b * .32 + p.x, .17 + p.y * open, 1.);
      } else if (what == ${MOUTH}) {
        float glad = clamp(max(lift, stare * .8), 0., 1.), x = p.x, y = -.52 + mix(.03, .15, glad) * x * x - p.y * glad * .24 * (1. - x * x);
        vec2 on = vec2(.36 * x / .55, (y + .37) / .41);
        p = vec3(.36 * x, y, .65 + .52 * sqrt(max(.02, 1. - dot(on, on))));
        weight = smoothstep(-.1, .3, (nod * vec3(0., 0., 1.)).z);
      } else light = 0.;
      q = headAt + nod * p * HEAD_SIZE;
      nn = nod * nn;
    }
  }

  // --- How it looks ---

  if (disc) weight = min(weight, .03);
  else if (light == 0.) {
    if (solid > .5 || flat_) { weight *= max(solid, .2); light = -1.; }
    else {
      // How much it faces us, who look down on all of this a little.
      weight *= smoothstep(-.05, .15, dot(nn, normalize(vec3(0., (EYE - q.y) * size / 6., 1.))));
      light = shade(nn);
      light = mix(.45 * light, .5 + .5 * light, b);
    }
  }
  // Those at the back are fainter, up to where they fade away. So the ones in front stand out.
  if (weight > 0. && !air) weight *= mix(1., .68, smoothstep(0., 9., float(row))) * mix(1., .55, smoothstep(14., 60., float(row)));

  // --- Where in the picture that is ---

  // Every monkey is seen from straight ahead, wherever it sits.
  float w = u_dist / size - q.z * DEEP, zoom = u_dist / w;
  vec2 pic = vec2(across * size + q.x * zoom, HORIZON - (EYE - q.y) * zoom);
  // What goes past very fast turns into lines, like in a comic.
  float line = floor(pic.y / .034);
  if (!air) pic.y = mix(pic.y, (line + .2 + .6 * fract(line * .618)) * .034, smoothstep(.1, .5, cam.z));
  // The pointer parts the dots, like everywhere else (see shaders.ts).
  vec2 away = pic - point.xy;
  pic += away / (length(away) + 1e-3) * exp(-dot(away, away) / .04) * .12 * point.z;

  // They come flying from another drawing. As soon as they are here they stick to their monkey, however fast it goes past.
  float here = smoothstep(.7, 2.4, u_since);
  stiff = 400. * here * here * here;
  jump = u_since > 2.4;
  return Mark(vec3(pic / zoom, u_dist - w), light, weight, accent);
}
`;
