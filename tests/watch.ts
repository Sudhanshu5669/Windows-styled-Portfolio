// Watches a film without a screen: who is in the picture, where they are, and how light it is, one frame after the other.

import { readFileSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import type { Moment } from '../src/plate/figure';
import { fetchFigure, figureFor, type FigureName } from '../src/plate/figures';
import { Take, Thing } from '../src/plate/film';
import { Queue } from '../src/plate/film/queue';
import { unpack, type Piece } from '../src/plate/film/reel';
import { Camera, Place } from '../src/plate/film/space';
import type { Vec3 } from '../src/plate/stipple';

export type Has = (name: string) => boolean;
export const everybody: Has = () => true;
/** How long a frame takes, in seconds. Then half the width of a laptop's window, and the lower edge of the picture, in units of the page. */
export const FRAME = 1 / 60, LAPTOP = 3, BOTTOM = -1.15;

/** A place on a sculpture, and which bones it follows. */
export interface Spot {
  p: Vec3;
  held: number;
}

/** `jump` has to take the film to another moment. */
export async function watch(name: FigureName, jump: (to: number) => void) {
  await fetchFigure(name);
  const film = figureFor(name).film!, pieces: Readonly<Record<string, Piece>> = Object.assign({}, ...film.reels.map(reel => reel.pieces));
  const takes = [new Take(), new Take(), new Take()] as const;
  let watched = 0;

  /** One frame: how long it took, how wide the window is (half of it, in units of the page), and who has arrived. Returns copies, because all of it is used again for the next one. */
  function frame(dt: number, half = LAPTOP, has = everybody, more: Partial<Moment> = {}) {
    takes.forEach(take => take.clear());
    const used = film.shoot({ time: watched += dt || 1e-6, since: watched, dt, still: false, pressed: false, half, bottom: BOTTOM, unit: 255, ...more } as Moment, has, takes);
    return takes.slice(0, used).map(take => ({
      camera: Object.assign(new Camera(), take.camera, { look: take.camera.look.slice() }),
      exposure: { ...take.exposure },
      front: { ...take.front },
      things: [...take.things()].map(thing => Object.assign(new Thing(), thing, { at: new Place().copy(thing.at), pose: thing.pose && thing.pose.slice() })),
    }));
  }

  /** What there is to see at a moment of the story. */
  function look(clock: number, half?: number, has?: Has, more?: Partial<Moment>) {
    // It has begun a while ago, so nobody has to come out of nothing any more.
    frame(0, half, has, more);
    watched += 5;
    jump(clock);
    return frame(0, half, has, more);
  }

  const hulls = new Map(film.reels.flatMap(reel => [...unpack(new Uint8Array(gunzipSync(readFileSync(`public/${film.folder}/${reel.files[0]}`))), reel, 0)].flatMap(all => (all?.hull ? [[all.name, { piece: all.piece, hull: all.hull }] as const] : []))));
  /** Places on a sculpture, about so many of them. */
  function spots(name: string, many = Infinity): readonly Spot[] {
    const { piece: { at: from, size, points }, hull: { corners, bones } } = hulls.get(name)!, every = Math.ceil(points / Math.min(many, points));
    return Array.from({ length: Math.floor(points / every) }, (_, i) => i * every).map(i => ({ p: [0, 1, 2].map(axis => from[axis] + (corners[i * 4 + axis] / 65535) * size) as unknown as Vec3, held: bones?.[i] ?? 0 }));
  }
  /** Some of them on every sculpture. */
  const places: ReadonlyMap<string, readonly Spot[]> = new Map([...hulls.keys()].map(name => [name, spots(name, 1500)]));

  const sizes = film.reels.map(reel => reel.files.map(file => statSync(`public/${film.folder}/${file}`).size));

  /**
   * The first round for somebody with so many megabits a second: how many seconds they had to wait in all, and how many bytes had arrived
   * after a while, and in the end. `who` are the ones that tell us which scene is on, and `all` is how long the film takes.
   */
  function visit(megabits: number, who: readonly string[], all: number, { halves = 2, after = 5 } = {}) {
    const queue = new Queue(film.reels.length, halves), here = new Set<string>(), final = who.length - 1;
    let bytes = 0, soon = 0, t = 0, next: { reel: number; half: number; asked: number; here: number } | undefined;
    look(0, LAPTOP, () => false);
    for (let last = 0, begun = false; t < all * 5; t += 0.05) {
      if (next && t >= next.here) {
        queue.took(t - next.asked);
        bytes += sizes[next.reel][next.half];
        Object.keys(film.reels[next.reel].pieces).forEach(name => here.add(name));
        next = undefined;
      }
      const part = next ? undefined : queue.next(film.due);
      if (part) next = { ...part, asked: t, here: t + 0.15 + sizes[part.reel][part.half] / (megabits * 125_000) };
      const [{ things }] = frame(0.05, LAPTOP, name => here.has(name)), scene = who.findIndex(name => things.some(thing => thing.name === name));
      if (t < after) soon = bytes;
      if (begun && scene === 0 && last === final) break;
      if (scene === final) begun = true;
      last = scene;
    }
    return { waited: t - all, soon, bytes };
  }

  return { film, pieces, places, spots, sizes, frame, look, visit, everything: sizes.flat().reduce((sum, size) => sum + size, 0), later: (seconds: number) => { watched += seconds; } };
}

/** Where a place on somebody is in the world now. */
export function moved({ at: place, pose }: Thing, { p: [x, y, z], held }: Spot): Vec3 {
  if (!pose) return place.point(x, y, z);
  const second = ((held >>> 15) & 31) / 62, third = ((held >>> 20) & 31) / 93, sum = [0, 0, 0];
  for (const [k, share] of [1 - second - third, second, third].entries()) {
    const row = ((held >>> (k * 5)) & 31) * 12;
    if (share) for (let i = 0; i < 3; i++) sum[i] += share * (pose[row + i * 4] * x + pose[row + i * 4 + 1] * y + pose[row + i * 4 + 2] * z + pose[row + i * 4 + 3]);
  }
  return place.point(sum[0], sum[1], sum[2]);
}
