// A skeleton, for drawings of living things.
//
// A limb is a tube around a chain of joints. A dot on it is stored by where it sits on
// the tube: how far to the side, how far along and how far to the front. Every frame the
// figure says where the joints are, a few hundred numbers, and the graphics card hangs
// the dots on them. limb.ts has the ways to draw on one.
//
// Cloth has no inside, so a strip of it hangs between two chains of joints, one along each
// edge. wind.ts blows those about, and anything else that is loose.

import { mix } from './maths';
import type { Vec3 } from './stipple';

export interface Curve {
  readonly id: number;
  readonly first: number;
  readonly last: number;
  /** How much of a bone the bend at its joint takes up: close to 0 is a corner, 0.5 is one long curve. */
  readonly bend: number;
}

/** A strip of cloth: the joints along one edge, and those along the other. */
export type Strip = readonly [Curve, Curve];

/** How far along a limb a dot is, is stored divided by this. Otherwise long limbs would not fit. */
export const LONG = 8;

export class Rig {
  private readonly curves: Curve[] = [];
  private size = 0;
  private packed?: Float32Array;
  /** What `walk` found: a place on a limb, how far its front has turned there, and the way to the next joint. */
  private readonly at = [0, 0, 0, 0];
  private readonly way = [0, 0, 0, 0];

  /** Adds a limb with this many joints. All of them have to be there before the first one moves. */
  curve(joints: number, bend = 0.5): Curve {
    if (this.packed) throw new Error('This rig is already moving, so it is too late to add a limb');
    const curve = { id: this.curves.length, first: this.size, last: this.size + joints - 1, bend };
    this.curves.push(curve);
    this.size += joints;
    return curve;
  }

  /** Adds a strip of cloth with this many joints along each edge. */
  strip(joints: number): Strip {
    return [this.curve(joints), this.curve(joints)];
  }

  /** Every joint: x, y, z, and how far its front has turned away from us. The second half is how they were a frame ago. */
  get joints(): Float32Array {
    return (this.packed ??= new Float32Array(this.size * 8));
  }

  put(joint: number, x: number, y: number, z: number, turn = 0): void {
    const j = this.joints, at = joint * 4;
    j[at] = x;
    j[at + 1] = y;
    j[at + 2] = z;
    j[at + 3] = turn;
  }

  /** Bends the knee or elbow of a limb, towards (x, y, z), so that its bones get from the first joint to the third. */
  reach({ first }: Curve, upper: number, lower: number, x: number, y: number, z: number): void {
    const j = this.joints, a = first * 4, c = a + 8;
    const dx = j[c] - j[a], dy = j[c + 1] - j[a + 1], dz = j[c + 2] - j[a + 2];
    const far = dx * dx + dy * dy + dz * dz;
    // Along the straight line between the two, and then out from it.
    const along = (upper * upper - lower * lower + far) / (2 * far);
    const k = (x * dx + y * dy + z * dz) / far;
    const ox = x - dx * k, oy = y - dy * k, oz = z - dz * k;
    const out = Math.sqrt(Math.max(0, upper * upper - along * along * far) / (ox * ox + oy * oy + oz * oz));
    this.put(first + 1, j[a] + dx * along + ox * out, j[a + 1] + dy * along + oy * out, j[a + 2] + dz * along + oz * out);
  }

  /** Follows a limb to `u` joints from its start. The same sums as in the shader below. */
  private walk({ first, last, bend }: Curve, u: number): void {
    const { joints: j, at, way } = this;
    const i = Math.min(last, Math.max(first, first + Math.floor(u + 0.5))), f = u - (i - first);
    const s = Math.min(1, Math.max(0, (f + bend) / (2 * bend)));
    const back = bend * (1 - s) * (1 - s) + Math.max(-f - bend, 0), on = bend * s * s + Math.max(f - bend, 0);
    for (let k = 0; k < 4; k++) {
      const b = j[i * 4 + k];
      const a = i > first ? j[i * 4 - 4 + k] : 2 * b - j[i * 4 + 4 + k];
      const c = i < last ? j[i * 4 + 4 + k] : 2 * b - a;
      at[k] = b + (a - b) * back + (c - b) * on;
      way[k] = (b - a) * (1 - s) + (c - b) * s;
    }
  }

  /** How long a bone is there, which is how fast you move when `u` goes up. */
  speed(curve: Curve, u: number): number {
    this.walk(curve, u);
    const [x, y, z] = this.way;
    return Math.sqrt(x * x + y * y + z * z);
  }

  /** Where in the picture a dot turns up: `x` to the side, `u` along and `z` to the front. For laying it out. */
  find(curve: Curve, x: number, u: number, z: number): Vec3 {
    this.walk(curve, u);
    const { at, way } = this;
    const l = Math.sqrt(way[0] * way[0] + way[1] * way[1] + way[2] * way[2]);
    const yx = way[0] / l, yy = way[1] / l, yz = way[2] / l;
    const fx = Math.sin(at[3]), fz = Math.cos(at[3]);
    // Across is at right angles to the limb and to its front.
    let xx = yy * fz, xy = yz * fx - yx * fz, xz = -yy * fx;
    const m = Math.sqrt(xx * xx + xy * xy + xz * xz) || 1;
    xx /= m; xy /= m; xz /= m;
    return [
      at[0] + xx * x + (xy * yz - xz * yy) * z,
      at[1] + xy * x + (xz * yx - xx * yz) * z,
      at[2] + xz * x + (xx * yy - xy * yx) * z,
    ];
  }

  /** The same for a strip of cloth. `across` goes from -1 at its first edge to 1 at the other. */
  between([one, other]: Strip, across: number, u: number): Vec3 {
    const { at } = this, k = (across + 1) / 2;
    this.walk(one, u);
    const [x, y, z] = at;
    this.walk(other, u);
    return [mix(x, at[0], k), mix(y, at[1], k), mix(z, at[2], k)];
  }

  /** For the shader of a figure that has these joints. */
  get glsl(): string {
    const { size } = this;
    return /* glsl */ `
layout(std140) uniform Joints { vec4 u_joint[${size * 2}]; };
vec4 joint(int i) { return u_joint[past ? i + ${size} : i]; }
${this.limbs}`;
  }

  /** The same without the joints, for a figure that has more to say than where they are. It brings its own `vec4 joint(int i)`. */
  get limbs(): string {
    const { curves } = this;
    return /* glsl */ `
const ivec2 LIMB[${curves.length}] = ivec2[](${curves.map(c => `ivec2(${c.first},${c.last})`).join()});
const float BEND[${curves.length}] = float[](${curves.map(c => c.bend.toFixed(2)).join()});
const float LONG = ${LONG.toFixed(1)};

// Where a limb is, u joints from its start, and how far its front has turned there. It goes the way of y.
vec4 along(int limb, float u, out vec3 y) {
  ivec2 ends = LIMB[limb];
  float w = BEND[limb];
  int i = clamp(ends.x + int(floor(u + .5)), ends.x, ends.y);
  float f = u - float(i - ends.x);
  vec4 b = joint(i), a = joint(max(i - 1, ends.x)), c = joint(min(i + 1, ends.y));
  if (i == ends.x) a = 2. * b - c;
  if (i == ends.y) c = 2. * b - a;
  float s = clamp((f + w) / (2. * w), 0., 1.);
  y = normalize(mix(b - a, c - b, s).xyz);
  return b + (a - b) * (w * (1. - s) * (1. - s) + max(-f - w, 0.)) + (c - b) * (w * s * s + max(f - w, 0.));
}

// Where a dot is that belongs at p on its limb, and which way n its surface faces there.
vec3 hang(vec3 p, out vec3 n) {
  vec3 y;
  vec4 at = along(int(a_info.w), p.y * LONG, y);
  // The front of a limb is the side we see, unless it has turned.
  vec3 eye = toEye(at.xyz), front = eye;
  front.xz = turn(-at.w) * eye.xz;
  vec3 x = normalize(cross(y, front)), z = cross(x, y);

  vec2 side = p.xz;
  n = a_norm.xyz;
  if (a_norm.w != 0.) {
    // This one slides round the limb, so that it's always on the side we see: from one edge at -1 to the other at 1.
    vec2 v = normalize(vec2(dot(x, eye), dot(z, eye)) / p.xz), on = a_norm.w * vec2(v.y, -v.x) + sqrt(1. - a_norm.w * a_norm.w) * v;
    side *= on;
    // At the edges it's part of the outline, and comes forward a little, so that the limb does not hide it.
    if (abs(a_norm.w) == 1.) at.xyz += .015 * eye;
    else n = normalize(vec3(on.x / p.x, 0., on.y / p.z));
  }
  n = mat3(x, y, z) * n;
  return at.xyz + x * side.x + z * side.y;
}

// The same for a dot on cloth, where p.x goes from -1 at one edge to 1 at the other. Cloth has two sides, and n is the front.
vec3 drape(vec3 p, out vec3 n) {
  int edge = int(a_info.w);
  vec3 one, other;
  vec3 a = along(edge, p.y * LONG, one).xyz, b = along(edge + 1, p.y * LONG, other).xyz;
  float k = p.x * .5 + .5;
  n = normalize(cross(mix(one, other, k), b - a));
  return mix(a, b, k);
}
`;
  }
}

/** Something that moves in one piece and carries joints along: hips, a chest, a head. */
export class Piece {
  private x = 0;
  private y = 0;
  private z = 0;
  private turn = 0;
  private cosLean = 1;
  private sinLean = 0;
  private cosTurn = 1;
  private sinTurn = 0;

  /** Places on it are measured in units of `scale`. */
  constructor(private readonly rig: Rig, private readonly scale = 1) {}

  /** Puts it down, leaning to the left and turned to the right. */
  move(x: number, y: number, z: number, lean: number, turn: number): void {
    this.x = x;
    this.y = y;
    this.z = z;
    this.turn = turn;
    this.cosLean = Math.cos(lean);
    this.sinLean = Math.sin(lean);
    this.cosTurn = Math.cos(turn);
    this.sinTurn = Math.sin(turn);
  }

  /** The same, at a place on another piece. */
  join(to: Piece, a: number, b: number, c: number, lean: number, turn: number): void {
    this.move(to.right(a, b, c), to.up(a, b), to.near(a, b, c), lean, turn);
  }

  // Where a place on it is: `a` to its right as we see it, `b` up and `c` to the front.
  right(a: number, b: number, c: number): number {
    return this.x + ((a * this.cosLean - b * this.sinLean) * this.cosTurn + c * this.sinTurn) * this.scale;
  }
  up(a: number, b: number): number {
    return this.y + (a * this.sinLean + b * this.cosLean) * this.scale;
  }
  near(a: number, b: number, c: number): number {
    return this.z + ((b * this.sinLean - a * this.cosLean) * this.sinTurn + c * this.cosTurn) * this.scale;
  }

  put(joint: number, a: number, b: number, c: number, turn = 0): void {
    this.rig.put(joint, this.right(a, b, c), this.up(a, b), this.near(a, b, c), this.turn + turn);
  }
}
