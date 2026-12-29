import { EDGE, HIGH, HOME, HOUSES, LANE, LAST, LETTER, packColumns, PITCH, SIGN, WIDE } from './city';
import { FAR_EDGE, FAR_ROWS, FAR_TOP, PER, POST, RAIL } from './layout';
import { BLACK, CAT, CELL, CLOTH, DOTS, DROP, FAR, GAP, GLASSES, HAIR, LINE, LONGEST, NAME, OUTLINE, ROWS, SHADED, SIDE, SKIN, STREETS } from './parts';
import { rig } from './runner';
import { HAZE, NUMBERS } from './story';
import { FIRST_NAME, packTexts, RECIPE, SPACE, SYMBOLS } from './symbols';
import { MOST_DOTS, NO_DOT } from '../monitor/font';

const n = (x: number) => x.toFixed(4);
/** Tones aren't stored exactly, so they are told apart by what is halfway between two of them. */
const between = (a: number, b: number) => n((a + b) / 2);

/** How far behind the front of the houses it rains. That's also behind whoever runs there. */
const SKY = -0.62;

/** How many joints there are, and how many of those lists. */
export const JOINTS = rig.joints.length / 8, COLUMNS = packColumns().length / 4, TEXTS = packTexts().length / 4;

/**
 * A city made of symbols, and somebody in it.
 *
 * Graphics drivers put a copy of every function wherever it is used, and take their time to go through all of that. So everything
 * that several parts need is worked out once, before it goes on to any of them, and there is only one way out at the end.
 */
export const glsl = /* glsl */ `
#define ONCE
layout(std140) uniform City {
  vec4 u_now[${NUMBERS}], u_joint[${JOINTS}], u_house[${HOUSES.length}], u_sign[${HOUSES.length}];
  uvec4 u_symbol[${SYMBOLS.length}], u_text[${TEXTS}], u_column[${COLUMNS}];
};
vec4 joint(int i) { return u_joint[i]; }
${rig.limbs}
const float WIDE = ${n(WIDE)}, HIGH = ${n(HIGH)}, PITCH = ${n(PITCH)}, SKY = ${n(SKY)}, LANE = ${n(LANE)}, LETTER = ${n(LETTER)};
/** A dot that doesn't show, and hides nothing. */
const float GONE = -.05;

uvec3 roll(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
/** Three numbers between 0 and 1 that are always the same for these three. */
vec3 dice(int a, int b, int c) { return vec3(roll(uvec3(ivec3(a, b, c) + 65536)) >> 8u) / 16777215.; }
uint wordOf(uvec4 v, int i) { return i < 2 ? (i == 0 ? v.x : v.y) : i == 2 ? v.z : v.w; }
int byteOf(uvec4 v, int i) { return int(wordOf(v, i / 4) >> uint(8 * (i % 4)) & 255u); }

Mark place(float t) {
  int what = part(), line = int(order()), slot = int(round(a_rest.w * 1000.));
  vec3 p = rest(), nn = a_norm.xyz;
  ivec3 nth = ivec3(round(p * ${n(PER)}));
  int k = nth.x;
  vec4 cam = u_now[0], at = u_now[1], lens = u_now[2], grid = u_now[3], rain = u_now[4], show = u_now[5], pour = u_now[6], point = u_now[7], feet = u_now[8], now = u_now[9], ring = u_now[10], cat = u_now[11];
  float solid = tone(), kind = a_norm.w;
  bool body = what <= ${CAT}, cell = what == ${CELL}, side = what == ${SIDE}, sign_ = what == ${NAME};
  // A disc doesn't show, but it hides what is behind it.
  bool disc = a_info.z > 0u && !body;

  // --- Somebody ---

  vec3 q = vec3(0.);
  if (what == ${CLOTH}) q = drape(p, nn);
  else if (body) q = hang(p, nn);
  // Something is wrong with that cat.
  if (what == ${CAT}) q.x += cat.y * .05 * (fract(q.y * 23.) < .5 ? 1. : -.6);
  float size = u_dist / (u_dist - q.z);
  vec2 pic = q.xy * size;

  // --- Which column and which row this is about, and which house ---

  int c = 0, r = 0, house = -1;
  if (body) {
    // What rains down behind them.
    vec2 on = (pic - lens.xy) * (at.w - SKY + LANE) / (at.w * lens.z) + at.xy;
    c = int(floor(on.x / WIDE));
    r = int(floor(-on.y / HIGH));
  } else if (cell) {
    int top = int(grid.y), i;
    c = slot + int(grid.x);
    r = top + (nth.y - top + ${ROWS * 1000}) % ${ROWS};
    i = c - ${EDGE};
    if (i >= 0 && i < ${COLUMNS * 16}) house = byteOf(u_column[i / 16], i % 16) - 1;
  } else if (what <= ${LINE}) house = int(point.w) + line;
  bool real = house >= 0 && house < ${HOUSES.length};
  vec4 home = u_house[real ? house : 0], plan = u_sign[real ? house : 0];
  // You only ever see one side of a house, or none.
  bool right = now.w > home.x + home.y;
  int inside = c - int(round(home.x / WIDE)), under = r - int(home.z);
  if (side) { r = int(home.z) + nth.y; under = nth.y; inside = nth.z; c = 5000 + house * 40 + nth.z + (right ? 20 : 0); }
  if (sign_) { r = 3; c = 9000 + house * 40 + nth.z; }
  if (what == ${DROP}) { r = nth.y; c = 8000 + slot; }
  bool wall = real && (side || cell && under >= 0);

  // --- The rain ---

  // Every column has drops of its own. A symbol stays where it is, and lights up when one comes past.
  int idc = c + int(grid.z), idr = r + int(grid.w);
  vec3 luck = dice(idc, 17, 3);
  bool pours = !wall && float(c) >= pour.x && float(c) <= pour.y && pour.z < 9e4;
  float fast = pours ? 26. : mix(6., 17., luck.x * luck.x), period = pours ? 13. : mix(18., 32., luck.y), phase = luck.z * 97.;
  float run = fast * rain.x + phase - float(idr), lap = floor(run / period), behind = run - lap * period;
  vec3 drop = dice(idc, int(lap), 5);
  float tail = pours ? 12. : mix(8., 21., drop.x), came = (rain.w + lap * period - phase) / fast;
  // The city comes out of the rain from the top down. When they take off, all symbols leave their walls and go after them.
  float out_ = smoothstep(0., 4., show.y - float(r) - 5. * luck.y), off = show.w - .07 * luck.y - .035 * abs(side ? home.x - at.x : (float(slot) + .5) * WIDE);
  if (off > .5) { wall = false; if (side) out_ = 0.; }
  if (!wall) out_ = 0.;
  bool falls = pours ? came > pour.z && came < pour.w : came > rain.y && came < rain.z + .5 * drop.z && float(r) > show.x + 9. * luck.y;
  if (wall && out_ > .4) falls = drop.y < .3;
  float glow = falls && behind < tail ? 1.3 * pow(1. - behind / tail, 1.15) : 0., tip = falls ? step(behind, 1.) : 0.;

  // --- The symbol ---

  // From top to bottom they are a recipe. Now and then one of them is wrong.
  vec3 odd = dice(idc, idr, int(floor((sign_ ? now.z * 18. : rain.x * 3.) + luck.y * 7. + float(idr) * .37)));
  int text = odd.x < .06 ? int(odd.y * ${n(RECIPE.length - 0.01)}) : (idr + int(drop.z * 90.) + ${RECIPE.length * 1000}) % ${RECIPE.length};
  if (sign_) text = house >= ${HOME} && house <= ${LAST} ? ${FIRST_NAME} + (house - ${HOME}) * ${LONGEST} + nth.z : 0;
  int symbol = byteOf(u_text[text / 16], text % 16);
  uvec4 dots = u_symbol[min(symbol, ${SYMBOLS.length - 1})];
  uint spot = wordOf(dots, k / 5) >> uint(6 * (k % 5)) & 63u;
  vec2 on = vec2(float(spot / 8u) - 2., 3. - float(spot % 8u));
  bool blank = spot == ${NO_DOT}u || symbol == ${SPACE};

  // --- Where the dot is ---

  vec3 P = vec3(0.);
  vec2 flat_ = vec2(0.);
  float weight = 1., accent = 1., light = -1., roof = -home.z * HIGH, there = 1.;

  if (body) {
    // At first you only see them where a drop runs over them.
    float high = (q.y - feet.x) / feet.y, part_ = smoothstep(feet.z, feet.z + .1, high) * (1. - smoothstep(feet.w - .1, feet.w, high)), sure = now.x;
    if (what == ${CAT}) { part_ = cat.x; sure = 1.; }
    weight = part_ < .02 ? GONE : part_ * mix(1.1 * max(glow, tip), 1., sure);
    accent = what == ${CAT} ? max(a_rest.w, cat.y) : 1. - sure;
    if (solid < ${between(BLACK, OUTLINE)}) {
      // Which way it faces. Of the coat you can see both sides, and of a head only one.
      float towards = nn.z;
      if (what == ${CLOTH} && nn.z < 0.) nn = -nn;
      float lit_ = shade(nn), black = mix(1.05 - .35 * lit_, .12 + .9 * smoothstep(.55, .95, lit_), u_dark);
      float look = solid < ${between(GAP, GLASSES)} ? 0. : solid < ${between(GLASSES, SKIN)} ? 1.1 * (1. - u_dark) : solid < ${between(SKIN, HAIR)} ? mix(.45 - .25 * lit_, .75 + .4 * lit_, u_dark)
        : solid < ${between(HAIR, SHADED)} ? mix(1.1, .5 * smoothstep(.72, 1., lit_), u_dark) : solid < ${between(SHADED, BLACK)} ? .55 * black : black;
      if (what != ${CLOTH}) look *= smoothstep(-.1, .1, towards);
      weight = weight > 0. ? max(weight * look, solid < ${between(GAP, GLASSES)} || towards > 0. || what == ${CLOTH} ? .03 : GONE) : GONE;
    }
  } else if (cell || side) {
    float y = -(float(r) + .5) * HIGH;
    if (disc) y += (k == ${DOTS} ? .25 : -.25) * HIGH;
    // Something that has just left its wall gets faster and faster.
    if (wall && off > 0.) y += disc ? 0. : 9. * off * off;
    if (side) {
      P = vec3(right ? home.x + home.y : home.x, y, -(float(nth.z) + .5) * WIDE);
      if (!disc) P += vec3(0., on.y, right ? -on.x : on.x) * PITCH;
    } else {
      // Seen from the side, the rain is all around them.
      float far = lens.w + .3, aside_ = (float(c) + .5) * WIDE - at.x, deep = (fract(luck.z * 313.) * 2. - 1.) * sqrt(max(far * far - aside_ * aside_, 0.));
      P = vec3(at.x + aside_ * mix(1., .7, show.z), y, mix(SKY + deep * min(.66, 3.4 / far) * show.z, 0., out_));
      if (!disc) { if (wall) P.xy += on * PITCH; else flat_ = on * PITCH; }
    }
    // A wall has windows, and there is light in some of them.
    ivec2 pane = ivec2((inside + 1) % 6, (under + 3) % 4);
    vec3 lamp = dice(house * 64 + (inside + 1) / 6, (under + 3) / 4, side ? 31 : 30);
    float still_ = pane.x > 1 && pane.y > 1 ? (lamp.x < .45 ? 1.15 : .14) : mix(.55, .42, u_dark) + .2 * fract(luck.x * 71. + float(r) * .618);
    // And now and then, something makes a ring of light run over it.
    float ripple = distance(P, vec3(ring.xy, wall ? 0. : LANE)) - abs(ring.z) * 3.6;
    ripple = ring.w * exp(-ripple * ripple * 40. - abs(ring.z) * (wall ? 1.4 : .5)) * (wall ? out_ : show.z);
    weight = max(still_ * out_, side ? glow * out_ : glow);
    if (wall && off > 0.) weight = max(weight, 1.2) * (1. - smoothstep(.28, .5, off));
    weight = max(weight, ripple);
    accent = 1. - max(tip, min(1., ripple));
    if (disc) weight = wall && out_ > .5 && off < 0. ? .03 : GONE;
    else if (blank) weight = GONE;
    if (side && (!real || !right && now.w > home.x)) weight = GONE;
  } else if (sign_) {
    // The letters come on one after the other, and flicker for a moment.
    float since = home.w - .045 * float(nth.z), on_ = since < 0. ? 0. : since > .5 ? 1. : step(.45, odd.z);
    P = vec3(home.x + plan.x + (float(nth.z) + .5) * LETTER, roof, ${n(SIGN)});
    if (disc) {
      P.y += k == 0 ? .19 : .13;
      weight = .03;
    } else if (k >= ${MOST_DOTS}) {
      int i = k - ${MOST_DOTS};
      P += i < ${RAIL} ? vec3(((float(i) + .5) / ${n(RAIL)} - .5) * LETTER, .062, 0.) : vec3(0., .062 * (float(i - ${RAIL}) + .5) / ${n(POST)}, 0.);
      weight = i < ${RAIL} || nth.z % 3 == 1 ? .5 : GONE;
    } else {
      P += vec3(0., .16, 0.);
      P.xy += (on + (vec2(nth.y & 1, nth.y >> 1) - .5) * .5) * LETTER / 6.;
      weight = blank ? GONE : mix(.3, 1.15, on_);
      accent = 1. - exp(-since * 3.) * on_;
    }
    if (!real || nth.z >= int(plan.y)) weight = GONE;
  } else if (what == ${LINE}) {
    int thing = int(round(kind * ${n(PER)}));
    P = vec3(home.x + a_rest.w * home.y, roof, 0.) + p;
    weight = !real || thing > 0 && thing != int(plan.z) ? GONE : disc ? .03 : solid;
  } else if (what == ${FAR}) {
    // The same sort of houses, but too far away to make out any symbols.
    bool next = line == 0;
    float z = next ? ${n(STREETS[0].z)} : ${n(STREETS[1].z)}, wide = next ? ${n(STREETS[0].wide)} : ${n(STREETS[1].wide)};
    float middle = at.x - (LANE - z) * clamp(cam.y / max(cam.x, .05), -2.5, 2.5);
    int col = slot + int(floor(middle / wide)), block = int(floor(float(col) / 11.)), of = col - block * 11;
    vec3 built = dice(block, 40 + line, 9);
    int gap = 1 + int(built.x * 3.);
    float tall = next ? mix(-.7, .75, built.y) : mix(-.1, 1.5, built.y);
    P = vec3((float(col) + .5) * wide, tall, z);
    if (k < ${FAR_ROWS * 2}) {
      P.y -= (float(k % ${FAR_ROWS}) + .6) * .15;
      weight = disc ? .03 : fract(built.z * 91. + float(col * 7 + k * 13) * .618) < .3 ? .95 : .42;
    } else if (k < ${FAR_ROWS * 2 + FAR_TOP}) {
      P.x += ((float(k - ${FAR_ROWS * 2}) + .5) / ${n(FAR_TOP)} - .5) * wide;
      weight = .75;
    } else {
      P.x += (of == gap ? -.5 : .5) * wide;
      P.y -= (float(k - ${FAR_ROWS * 2 + FAR_TOP}) + .5) * ${n((FAR_ROWS * 0.15) / FAR_EDGE)};
      weight = of == gap || of == 10 ? .6 : GONE;
    }
    if (of < gap) weight = GONE;
    if (!next && weight > .04) weight *= .75;
  } else {
    // Drops that hang in the air, all around them. Otherwise they are too fast to be seen.
    vec3 spot_ = dice(slot, 3, 77);
    float around = lens.w + .4, turn = spot_.x * 6.2832, far = sqrt(spot_.z) * around;
    P = vec3(at.x + cos(turn) * far, at.y - 1.3 + mod(spot_.y * 2.8 - rain.x * 2.6, 2.8) + float(nth.y) * HIGH, LANE + sin(turn) * far);
    flat_ = on * PITCH;
    weight = blank || float(slot) > 34. + 5. * around * around ? GONE : now.y * (1.15 - .35 * float(nth.y));
    accent = nth.y == 0 ? 0. : 1.;
  }

  // --- Where that is in the picture ---

  float w = u_dist - q.z;
  if (!body) {
    vec3 v = P - at.xyz;
    float near = cam.y * v.x + cam.x * v.z, s = at.w - cam.w * v.y - cam.z * near;
    if (s < .4) { s = .4; weight = GONE; }
    float bigger = at.w / s * lens.z;
    // Columns of rain that are far away are as long as the others, so that you never see where they end.
    vec2 on_ = vec2(cam.x * v.x - cam.y * v.z, cam.z * v.y - cam.w * near);
    pic = vec2(on_.x, on_.y * (cell && !wall ? max(1., s / at.w) : 1.)) * bigger + flat_ * bigger + lens.xy;
    // Nothing falls between us and whoever is there.
    if ((cell && !wall || what == ${DROP}) && weight > 0.) weight *= 1. - (cell ? show.z : 1.) * smoothstep(0., .25, at.w - s) * (1. - smoothstep(.3, .6, abs(pic.x)));
    // A disc always faces us, and a wall doesn't. So the discs of a wall are further back, or they would hide the wall itself.
    if (disc) {
      vec3 from = abs(P - at.xyz - at.w * vec3(cam.y * cam.z, cam.w, cam.x * cam.z));
      bool front = cell || what == ${LINE} && fract(a_rest.w) > 0.;
      s += min(.6, .055 * length(front ? from.xy : from.yz) / max(front ? from.z : from.x, .01));
    }
    w = u_dist * s / (at.w * lens.z);
    // The street ends in the haze. Its walls do that a little earlier, where there are no more columns for them.
    if ((wall || what > ${CELL} && what <= ${LINE}) && weight > 0.) {
      float haze = 1. - smoothstep(${n(HAZE * 0.7)}, ${n(HAZE)}, s);
      if (cell) haze *= 1. - smoothstep(cat.w - 1.1, cat.w - .1, abs(P.x - cat.z));
      weight = haze < .02 ? GONE : weight > .04 ? weight * haze : weight;
    }
    // Everything that isn't rain comes out of it from the top down.
    if (!cell && !side) {
      there = smoothstep(0., 5., show.y + P.y / HIGH) * (1. - smoothstep(.35, 1., show.w));
      weight = there < .02 ? GONE : weight > .04 ? weight * there : weight;
    }
    if (weight > .04) weight *= mix(1., .55, smoothstep(1.1, 2.2, s / at.w)) * smoothstep(.4, 1., s);
  }
  // The pointer parts the dots, like everywhere else (see shaders.ts). Here it lights them up, too.
  vec2 away = pic - point.xy;
  float close = exp(-dot(away, away) / .05) * point.z;
  if (weight > .04) weight += .5 * close * (body ? 0. : 1.);
  pic += away / (length(away) + 1e-3) * close * .08;

  // They come flying from another drawing. As soon as they are here they stick to their symbol, and those never stand still.
  float here = smoothstep(.7, 2.4, u_since);
  stiff = 400. * here * here * here;
  jump = u_since > 2.4;
  return Mark(vec3(pic * w / u_dist, u_dist - w), light, weight, accent);
}
`;
