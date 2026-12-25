// Who is in it, and how they stand there. Everything is in metres, and Vishnu is one and a half times as large as life.

import type { Vec3 } from '../../stipple';
import type { Take } from '../../film';
import { mix } from '../../maths';
import reels from './reels.json';

/** Where he stands, and how large he is. His discus fits in between the title and his crown. */
export const VISHNU = { x: 1.06, y: -0.71, z: -1.1, size: 1.5, turn: -0.52 };
/** A place on him, from where it was sculpted to where it is. */
const his = (x: number, y: number, z: number): Vec3 => [VISHNU.x + x * VISHNU.size, VISHNU.y + y * VISHNU.size, VISHNU.z + z * VISHNU.size];
/** The middle of his face, of his mouth when it's open, and of his chest. */
export const FACE = his(0, 1.56, 0.08), MOUTH = his(0, 1.455, 0.13), HEART = his(0, 1.3, -0.1);
/** The joint of his neck and the hub of the discus, in the coordinates they were sculpted in. */
const [NECK, HUB] = (['vishnu.head', 'vishnu.discus'] as const).map(name => reels.pair.pieces[name].pivot as unknown as Vec3);
/** How far down the discus looks. It has to spin around its own axis, or it would wobble. */
const TILT = 0.12;
export const ARJUN = { x: -0.6, y: -0.42, z: 0.95, turn: 1.42 };

export interface Pose {
  time: number;
  /** How far his face turns to the side and down, and how far his mouth is open. */
  face: number;
  nod: number;
  open: number;
  /** How far he turns his whole body. */
  turn: number;
  /** How much of him is there, how far his dots are from their places, and how strong the light behind him is. */
  there: number;
  scattered: number;
  aura: number;
  /** How much room the discus leaves for words. While he stands still, the title ends right beside it, and it stays whole. */
  shy: number;
}

/** Puts Vishnu into the picture. */
export function addVishnu(take: Take, { time, face, nod, open, turn, there, scattered, aura, shy }: Pose): void {
  const { x, y, z, size } = VISHNU, breath = 0.004 * Math.sin(time * 1.6);
  const body = take.add('vishnu');
  body.at.move(x, y, z).scale(size).turn(1, turn);
  body.wind = 0.018 + 0.02 * aura;
  const head = take.add('vishnu.head');
  head.at.copy(body.at).move(NECK[0], NECK[1] + breath, NECK[2]).turn(1, face).turn(0, nod).move(-NECK[0], -NECK[1], -NECK[2]);
  head.open = open;
  // Close up, his dots aren't enough.
  head.finer = open > 0 ? 6 : 1;
  body.finer = open > 0 ? 2 : 1;
  // The light was baked for somebody who looks straight ahead.
  head.baked = Math.max(0, Math.cos(face + turn)) ** 0.5;
  const discus = take.add('vishnu.discus');
  // Much faster than this, and its flames would seem to go backwards on a slow computer.
  discus.at.copy(body.at).move(...HUB).turn(0, TILT).turn(2, -time * 2.4).turn(0, -TILT).move(-HUB[0], -HUB[1], -HUB[2]);
  for (const thing of [body, head, discus]) {
    thing.there = there;
    thing.scattered = scattered;
    thing.behind = 1 + aura;
    thing.glow = 0.5 * aura;
    thing.gap = 2.2 + 3 * aura;
  }
  // It turns, but the light on it doesn't.
  discus.baked = 0;
  discus.pale = 0.6;
  discus.room = shy;
}

/** And Arjun. `awe` is how much he gets to see: he shakes. `closer` is how much further to the right he is than usual. */
export function addArjun(take: Take, { time, there, scattered }: Pick<Pose, 'time' | 'there' | 'scattered'>, awe: number, closer = 0): void {
  const arjun = take.add('arjun'), shake = awe * (0.003 * Math.sin(time * 31) + 0.002 * Math.sin(time * 47));
  arjun.at.move(ARJUN.x + closer + shake, ARJUN.y + 0.003 * Math.sin(time * 2.1), ARJUN.z).turn(1, ARJUN.turn);
  arjun.there = there;
  arjun.scattered = scattered;
  arjun.wind = mix(0.022, 0.06, awe);
  arjun.finer = 1 + awe;
  arjun.behind = 1 + 0.8 * awe;
  arjun.glow = 0.45 * awe;
  arjun.gap = 2.6;
}
