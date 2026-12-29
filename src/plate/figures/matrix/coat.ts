import { mix } from '../../maths';
import type { Curve } from '../../rig';
import type { Vec3 } from '../../stipple';
import { LEE, restless } from '../../wind';
import { legs, rig, type Hips } from './runner';

// The coat below the waist. It's one piece of cloth that goes all the way round, and is open in front. The way it moves can't be
// worked out from the time alone, so it's simulated: its weight and the wind move it, the legs and the ground push it away, and it
// never gets longer than it is. Whoever runs has the wind against them, which is what makes it fly.

/** Rows of joints from the waist down to the hem, one next to the other: from the right edge in front, around the back to the left one. */
export const COLUMNS = 9, ROWS = 8;
export const skirt: Curve[] = Array.from({ length: COLUMNS }, () => rig.curve(ROWS));
/** How far around the waist each of them starts. 0 is in front and a quarter turn is on the right. */
const AROUND = Array.from({ length: COLUMNS }, (_, i) => mix(0.3, 2 * Math.PI - 0.3, i / (COLUMNS - 1)));
/** From the waist to the hem. */
const LONG = 0.5, BONE = LONG / (ROWS - 1);
/** Half as wide as the waist and half as deep, and how much further out the hem is when it hangs. */
const WIDE = 0.078, DEEP = 0.062, FLARE = 0.1;

const STEP = 1 / 300, GRAVITY = 6.2;
/** How well the air gets hold of it, from the front and along it. */
const CATCH = 1.5, SKIN = 0.1;
/** How it blows up there on the roofs, in heights of a person per second. */
const WIND: Vec3 = [LEE * 1.5, 0.1, 0.35];
/** The wind is the same in every round. With this one, a gust gets hold of the coat in the middle of the second jump. */
const GUST = 10.05;

/** Two points of it, and how far apart they can be. `least` is how close they can get. */
interface Link {
  a: number;
  b: number;
  most: number;
  least: number;
}

const index = (column: number, row: number) => (column * ROWS + row) * 3;

/** Where it hangs if nothing moves, seen from the middle of the waist: to the front, up and to the right. */
const hanging = (column: number, row: number): Vec3 => {
  const a = AROUND[column], out = FLARE * (row / (ROWS - 1)), down = row * BONE;
  return [Math.cos(a) * (DEEP + out), 0.01 - Math.sqrt(Math.max(0, down * down - out * out)), Math.sin(a) * (WIDE + out)];
};

const LINKS: Link[] = [];
{
  const link = (a: [number, number], b: [number, number], closer: number) => {
    const [p, q] = [hanging(...a), hanging(...b)], apart = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    LINKS.push({ a: index(...a), b: index(...b), most: apart, least: apart * closer });
  };
  for (let row = 1; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      link([column, row - 1], [column, row], 0.96);
      // It folds, but not like paper.
      if (row > 1) link([column, row - 2], [column, row], 0.8);
      if (column) {
        link([column - 1, row], [column, row], 0.35);
        link([column - 1, row - 1], [column, row], 0.6);
        link([column, row - 1], [column - 1, row], 0.6);
      }
      if (column > 1) link([column - 2, row], [column, row], 0.45);
    }
  }
}

/** What it can't get into: both thighs and both shins, and how thick they are at both ends. */
const BONES = legs.flatMap(({ first }) => [[first, 0.062, 0.045], [first + 1, 0.045, 0.034]] as const);

/** Where every point is, how fast it moves and where it was; and where the waist holds the first row, now and the last time. */
const at = new Float64Array(COLUMNS * ROWS * 3), going = new Float64Array(at.length), before = new Float64Array(at.length), last = new Float64Array(at.length);
const held = new Float64Array(COLUMNS * 3), holding = new Float64Array(COLUMNS * 3);
/** The joints of the legs, now and the last time, because they are faster than anything else here. */
const bones = new Float64Array(BONES.length * 6), moving = new Float64Array(BONES.length * 6);

function look({ frame: [front, up, right], waist }: Hips): void {
  moving.set(bones);
  holding.set(held);
  const { joints } = rig;
  BONES.forEach(([joint], i) => { for (let k = 0; k < 6; k++) bones[i * 6 + k] = joints[(joint + (k > 2 ? 1 : 0)) * 4 + (k % 3)]; });
  for (let column = 0; column < COLUMNS; column++) {
    const [f, u, r] = hanging(column, 0);
    for (let k = 0; k < 3; k++) held[column * 3 + k] = waist[k] + front[k] * f + up[k] * u + right[k] * r;
  }
}

/** Lets it hang down from the waist. */
export function hang(hips: Hips): void {
  look(hips);
  look(hips);
  const { waist, frame: [front, up, right] } = hips;
  for (let column = 0; column < COLUMNS; column++) {
    for (let row = 0; row < ROWS; row++) {
      const [f, u, r] = hanging(column, row);
      for (let k = 0; k < 3; k++) at[index(column, row) + k] = waist[k] + front[k] * f + up[k] * u + right[k] * r;
    }
  }
  going.fill(0);
}

/** The `dt` seconds of it that end at this time. The body is already where it is then, and the ground is this high. */
export function blow(hips: Hips, time: number, dt: number, ground: number): void {
  look(hips);
  last.set(at);
  const steps = Math.ceil(dt / STEP), h = dt / steps;
  for (let i = 1; i <= steps; i++) step(time - dt + i * h, h, i / steps, ground);
}

function step(time: number, h: number, done: number, ground: number): void {
  push(time + GUST, h);
  before.set(at);
  for (let i = 0; i < at.length; i++) at[i] += going[i] * h;
  for (let column = 0; column < COLUMNS; column++) for (let k = 0; k < 3; k++) at[index(column, 0) + k] = mix(holding[column * 3 + k], held[column * 3 + k], done);
  // Twice, because everything that is put right pulls at what is next to it.
  for (let round = 0; round < 2; round++) {
    for (const link of LINKS) pull(link);
    for (let i = 0; i < at.length; i += 3) if (i % (ROWS * 3)) keepOut(i, done, ground);
  }
  for (let i = 0; i < at.length; i++) going[i] = (at[i] - before[i]) / h;
}

/** What its weight and the wind do to it. */
function push(clock: number, h: number): void {
  const gust = 1 + 0.45 * restless(clock / 3.1);
  for (let column = 0; column < COLUMNS; column++) {
    const left = Math.max(0, column - 1), right = Math.min(COLUMNS - 1, column + 1);
    for (let row = 1; row < ROWS; row++) {
      const i = index(column, row), up = i - 3, down = row < ROWS - 1 ? i + 3 : i, a = index(left, row), b = index(right, row);
      // Which way it faces here.
      const lx = at[down] - at[up], ly = at[down + 1] - at[up + 1], lz = at[down + 2] - at[up + 2];
      const wx = at[b] - at[a], wy = at[b + 1] - at[a + 1], wz = at[b + 2] - at[a + 2];
      let nx = ly * wz - lz * wy, ny = lz * wx - lx * wz, nz = lx * wy - ly * wx;
      const long = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= long; ny /= long; nz /= long;
      // The wind it feels, which is mostly its own speed. Eddies run down along it, and make it flap.
      const eddy = 1.7 * clock - at[i] * 1.9 - at[i + 1] * 1.3 + column * 0.13;
      const speed = Math.sqrt(going[i] * going[i] + going[i + 1] * going[i + 1]), rough = 0.35 + 0.3 * speed;
      const x = WIND[0] * gust - going[i] + rough * 0.3 * restless(eddy * 0.9 + 0.3), y = WIND[1] - going[i + 1] + rough * restless(eddy), z = WIND[2] * gust - going[i + 2] + rough * restless(eddy * 1.13 + 0.61);
      const against = x * nx + y * ny + z * nz, fast = Math.sqrt(x * x + y * y + z * z);
      const pushed = (CATCH * Math.abs(against) * h) / (1 + CATCH * Math.abs(against) * h) * against, taken = (SKIN * fast * h) / (1 + SKIN * fast * h);
      going[i] += nx * pushed + x * taken;
      going[i + 1] += ny * pushed + y * taken - GRAVITY * h;
      going[i + 2] += nz * pushed + z * taken;
    }
  }
}

function pull({ a, b, most, least }: Link): void {
  const x = at[b] - at[a], y = at[b + 1] - at[a + 1], z = at[b + 2] - at[a + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-9;
  const goal = l > most ? most : l < least ? least : l;
  if (goal === l) return;
  const free = a % (ROWS * 3) ? 1 : 0, k = (l - goal) / l / (1 + free);
  at[b] -= x * k; at[b + 1] -= y * k; at[b + 2] -= z * k;
  if (!free) return;
  at[a] += x * k; at[a + 1] += y * k; at[a + 2] += z * k;
}

/** The legs are in there somewhere, and it can't get through the roof either. */
function keepOut(i: number, done: number, ground: number): void {
  for (let bone = 0; bone < BONES.length; bone++) {
    const [, thick, thin] = BONES[bone], n = bone * 6, m = (k: number) => moving[n + k] + (bones[n + k] - moving[n + k]) * done;
    const ax = m(0), ay = m(1), az = m(2), dx = m(3) - ax, dy = m(4) - ay, dz = m(5) - az;
    const t = Math.min(1, Math.max(0, ((at[i] - ax) * dx + (at[i + 1] - ay) * dy + (at[i + 2] - az) * dz) / (dx * dx + dy * dy + dz * dz)));
    const x = at[i] - ax - dx * t, y = at[i + 1] - ay - dy * t, z = at[i + 2] - az - dz * t, far = Math.sqrt(x * x + y * y + z * z) || 1e-6, room = thick + (thin - thick) * t;
    if (far >= room) continue;
    const k = room / far - 1;
    at[i] += x * k; at[i + 1] += y * k; at[i + 2] += z * k;
  }
  if (at[i + 1] < ground + 0.012) {
    at[i + 1] = ground + 0.012;
    // It doesn't slide around down there.
    at[i] = mix(at[i], before[i], 0.4);
    at[i + 2] = mix(at[i + 2], before[i + 2], 0.4);
  }
}

/** Puts the joints of the rig where it is, or on the way there: 0 is where it was the last time, and 1 is where it is now. */
export function show(way = 1): void {
  const { joints } = rig;
  for (let column = 0; column < COLUMNS; column++) {
    for (let row = 0; row < ROWS; row++) {
      const joint = (skirt[column].first + row) * 4, i = index(column, row);
      for (let k = 0; k < 3; k++) joints[joint + k] = mix(last[i + k], at[i + k], way);
    }
  }
}
