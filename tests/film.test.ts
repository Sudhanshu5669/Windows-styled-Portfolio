import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, test } from 'vitest';
import onward from '../src/plate/figures/onward/reels.json';
import vishwaroop from '../src/plate/figures/vishwaroop/reels.json';
import warriors from '../src/plate/figures/warriors/reels.json';
import type { Moment } from '../src/plate/figure';
import { createProjector, groupsOf, Take, Thing, type Film } from '../src/plate/film';
import { MOST } from '../src/plate/film/bones';
import { Pace } from '../src/plate/film/pace';
import { Queue } from '../src/plate/film/queue';
import { CORNER, early, ROW, SPOT, unpack, type Reel, type Unpacked } from '../src/plate/film/reel';
import { Camera, Place } from '../src/plate/film/space';
import type { Vec3 } from '../src/plate/stipple';

const read = (folder: string, file: string) => readFileSync(`public/${folder}/${file}`);
/** Every film with its folder and the files in it, and how many megabytes all of it may have, and how many on a phone. */
const films = ([['vishwaroop', vishwaroop, 12.5, 7.5], ['warriors', warriors, 15, 9], ['onward', onward, 18, 12]] as const).map(([folder, reels, all, few]) => ({ folder, all, few, bundles: Object.entries(reels as unknown as Record<string, Reel>) }));

describe.each(films)('the files with the sculptures of $folder', ({ folder, bundles, all, few }) => {
  const megabytes = (files: readonly string[]) => files.reduce((sum, file) => sum + read(folder, file).length, 0) / 1e6;

  test('are all there, and nothing else is', () => {
    expect(readdirSync(`public/${folder}`).sort()).toEqual(bundles.flatMap(([, { files }]) => files).sort());
  });

  // Browsers keep them for good (see next.config.ts).
  test('have another name as soon as something in them changes', () => {
    for (const [, { files }] of bundles) {
      for (const file of files) expect(file.split('.')[2], file).toBe(createHash('sha256').update(read(folder, file)).digest('hex').slice(0, 8));
    }
    expect(readFileSync('next.config.ts', 'utf8')).toContain(`'${folder}'`);
  });

  test('are not too large, and a phone only needs the first of every two', () => {
    expect(megabytes(bundles.map(([, { files }]) => files[0]))).toBeLessThan(few);
    expect(megabytes(bundles.flatMap(([, { files }]) => files))).toBeLessThan(all);
  });

  test('never call two sculptures the same', () => {
    const names = bundles.flatMap(([, { pieces }]) => Object.keys(pieces));
    expect(new Set(names).size).toBe(names.length);
  });
});

describe.each(films.flatMap(({ folder, bundles }) => bundles.map(([name, reel]) => [name, folder, reel] as const)))('unpacking %s of %s', (_, folder, reel) => {
  const halves = [0, 1].map(half => [...unpack(new Uint8Array(gunzipSync(read(folder, reel.files[half]))), reel, half)].filter(piece => piece !== undefined));

  test('gives you every sculpture in it, with all of its dots', () => {
    const names = Object.keys(reel.pieces);
    expect(halves.map(half => half.map(({ name }) => name))).toEqual([names, names]);
    halves[0].forEach(({ name, first, rows }, i) => {
      const other = halves[1][i], here = rows.length / ROW;
      // The second file goes on where the first one stops, so there can never be a hole in between.
      expect([first, other.first, here + other.rows.length / ROW], name).toEqual([0, here, reel.pieces[name].dots]);
    });
  });

  test('puts all dots that are equally far apart together, and half of them are there early', () => {
    for (const { name, piece } of halves[0]) {
      const { dots, dense, groups = [dots] } = piece, sum = (numbers: readonly number[]) => numbers.reduce((a, b) => a + b, 0), few = sum(groups.map(early));
      expect(sum(groups), name).toBe(dots);
      for (const here of [few, dots]) {
        const found = groupsOf(piece, here), lines = found.flatMap(({ parts }) => parts).sort(([a], [b]) => a - b);
        // Every dot that is here belongs to exactly one of them.
        lines.forEach(([first], i) => expect(first, name).toBe(i ? sum(lines[i - 1] as unknown as number[]) : 0));
        expect(sum(found.map(({ all }) => all)), name).toBe(here);
        for (const { all, parts } of found) expect(sum(parts.map(([, count]) => count)), name).toBe(all);
        // Some of them have nothing in their first groups, and every further one is less dense than the one before.
        if (here === dots) expect(found[0].dense, name).toBeCloseTo(dense * Math.SQRT1_2 ** groups.findIndex(Boolean), 5);
        // They cover as much of it, no matter how many there are. Tiny groups come all at once.
        else for (const [i, { all, dense: now }] of found.entries()) if (all > 200) expect(now / groupsOf(piece, dots)[i].dense, name).toBeCloseTo(0.5, 1);
      }
    }
  });

  test('only ties dots to bones that somebody has', () => {
    for (const half of halves) {
      for (const { name, piece: { joints }, bones, hull } of half) {
        expect([!!bones, !!hull?.bones], name).toEqual([!!joints, !!joints && !!hull]);
        if (!joints) continue;
        const names = Object.keys(joints);
        expect(names.length, name).toBeLessThanOrEqual(MOST);
        // Whoever has a place in the row before the one they hang on would always be a frame late.
        names.forEach((bone, i) => { const on = joints[bone][0]; if (on !== null) expect(names.slice(0, i), `${name}: ${bone}`).toContain(on); });
        let most = 0, pulled = 0;
        for (const numbers of [bones!, hull?.bones ?? []]) {
          for (const n of numbers) {
            most = Math.max(most, n & 31, (n >>> 5) & 31, (n >>> 10) & 31);
            // The second one never pulls more than the first, and the third never more than the second could.
            pulled = Math.max(pulled, (n >>> 15 & 31) / 62 + (n >>> 20 & 31) / 93);
          }
        }
        expect(most, name).toBeLessThan(names.length);
        expect(pulled, name).toBeLessThan(0.7);
      }
    }
  });

  test('knows where something else hangs on it', () => {
    for (const { name, piece, spots } of halves[0]) {
      expect(!!spots, name).toBe(!!piece.spots);
      if (!spots) continue;
      const { many, rows, at, size, largest } = spots, places = Array.from({ length: many }, (_, i) => rows.subarray(i * SPOT, (i + 1) * SPOT));
      expect(rows.length).toBe(many * SPOT);
      for (const [x, y, z, large, a, b, c, d, ...light] of places) {
        [x, y, z].forEach((n, axis) => { expect(n - at[axis]).toBeGreaterThan(-1e-4); expect(n - at[axis]).toBeLessThan(size + 1e-4); });
        expect(large).toBeGreaterThan(0);
        expect(large).toBeLessThanOrEqual(largest * 1.0001);
        // How it's turned is a quaternion, so it's as long as one.
        expect(Math.hypot(a, b, c, d)).toBeCloseTo(1, 1);
        for (const n of light) expect(n >= 0 && n <= 1).toBe(true);
      }
    }
  });

  // If a single number was read from the wrong place, all the ones after it would be wrong too. These come last in a file.
  test('gives you hulls that are in one piece', () => {
    for (const { name, piece, hull } of halves[0]) {
      const { corners, triangles } = hull!;
      expect(corners.length, name).toBe((piece.points * CORNER) / 2);
      expect(triangles.length, name).toBe(piece.triangles * 3);
      expect(Math.max(...sampled(triangles)), name).toBeLessThan(piece.points);
      expect(new Set(triangles).size, name).toBe(piece.points);
    }
  });

  // However many of its dots are drawn, they are the first ones of every group.
  test('has the first few dots of a group everywhere that it goes', () => {
    for (const half of halves[0]) {
      let first = 0;
      for (const dots of half.piece.groups?.map(early) ?? [half.rows.length / ROW]) {
        const some = Math.min(dots, 1000), all = cells(half, first, dots), few = cells(half, first, some);
        // How many of them are where they should be, if every place had its share. As long as there are only a few, they can't go into
        // every groove of an engraving or onto every twig, so it's never all of them.
        const right = [...all].reduce((sum, [cell, many]) => sum + Math.min(few.get(cell) ?? 0, (many / dots) * some), 0) / some;
        if (dots > 200) expect(right, half.name).toBeGreaterThan(0.7);
        first += dots;
      }
    }
  });
});

/** Not all of them, because a function can't take a hundred thousand numbers at once. */
function sampled(numbers: Uint16Array): number[] {
  const most: number[] = [];
  for (let i = 0; i < numbers.length; i += 1000) most.push(Math.max(...numbers.subarray(i, i + 1000)));
  return most;
}

/** How many of these dots are in each cell of a grid. */
function cells({ rows }: Unpacked, first: number, dots: number): Map<number, number> {
  const words = new Uint16Array(rows.buffer), found = new Map<number, number>();
  for (let i = first; i < first + dots; i++) {
    const [x, y, z] = [0, 1, 2].map(axis => words[(i * ROW) / 2 + axis] >> 13), cell = x * 64 + y * 8 + z;
    found.set(cell, (found.get(cell) ?? 0) + 1);
  }
  return found;
}

describe('what is fetched next', () => {
  /** Everything it gives you right now. */
  function all(queue: Queue, due: (reel: number) => number): number[][] {
    const parts = [];
    for (let part; (part = queue.next(due)); ) parts.push([part.reel, part.half]);
    return parts;
  }

  test('is the first half of everything, and then the rest of the dots', () => {
    expect(all(new Queue(3, 2), () => 0)).toEqual([[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]);
    // A phone does without those.
    expect(all(new Queue(3, 1), () => 0)).toEqual([[0, 0], [1, 0], [2, 0]]);
  });

  test('is nothing at all while the film doesn’t need it yet', () => {
    const queue = new Queue(3, 2), minutes = (gone: number) => (reel: number) => (reel - gone) * 60;
    expect(all(queue, minutes(0))).toEqual([[0, 0], [0, 1]]);
    expect(all(queue, minutes(0.5))).toEqual([]);
    expect(all(queue, minutes(1))).toEqual([[1, 0], [1, 1]]);
  });

  test('comes earlier with a slow connection', () => {
    const queue = new Queue(2, 1), due = () => 25;
    queue.took(0.2);
    expect(queue.next(due)).toBeUndefined();
    queue.took(6);
    // That it was fast once more says nothing about the next one.
    queue.took(0.2);
    expect(queue.next(due)).toEqual({ reel: 0, half: 0 });
  });

  test('is the same file again if it didn’t arrive', () => {
    const queue = new Queue(2, 1), first = queue.next(() => 0)!;
    queue.again(first);
    expect(queue.next(() => 0)).toEqual(first);
  });
});

describe('the pace', () => {
  /** Draws for a while. Every frame has as many dots as it wants, or as many as it may. */
  function watch(pace: Pace, frames: number, wanted: number, time: (dots: number) => number): void {
    for (let i = 0; i < frames; i++) {
      const dots = Math.min(wanted, pace.budget);
      pace.count(time(dots), dots);
    }
  }

  test('lets a fast computer draw all of it', () => {
    const pace = new Pace();
    watch(pace, 1000, 3e6, () => 16.7);
    expect(pace.budget).toBe(Infinity);
  });

  test('finds out how much a slow one can do', () => {
    const pace = new Pace(), slow = (dots: number) => dots / 6e4; // 50 ms for all of it
    watch(pace, 200, 3e6, slow);
    expect(slow(pace.budget)).toBeLessThan(21);
    expect(slow(pace.budget)).toBeGreaterThan(9);
  });

  test('is quick to help a very slow one, but never leaves too little', () => {
    const pace = new Pace();
    watch(pace, 20, 3e6, dots => dots / 2000); // 1.5 seconds for all of it
    expect(pace.budget).toBe(350_000);
    watch(pace, 1000, 3e6, dots => dots / 2000);
    expect(pace.budget).toBe(350_000);
  });

  test('sees that some screens are slow, and not the computer', () => {
    const pace = new Pace();
    watch(pace, 1000, 3e6, () => 33.3);
    expect(pace.budget).toBe(Infinity);
  });

  test('doesn’t mind if somebody was in another window', () => {
    const pace = new Pace();
    for (let i = 0; i < 50; i++) {
      watch(pace, 20, 3e6, () => 16.7);
      watch(pace, 1, 3e6, () => 5000);
    }
    expect(pace.budget).toBe(Infinity);
  });
});

describe('places and cameras', () => {
  const near = (a: readonly number[], b: readonly number[]) => a.forEach((n, i) => expect(n).toBeCloseTo(b[i], 5));

  test('every step starts from where the one before has led', () => {
    near(new Place().move(1, 0, 0).turn(1, Math.PI / 2).move(0, 0, 2).scale(3).point(1, 0, 0), [3, 0, -3]);
    near(new Place().move(1, 2, 3).turn(0, 0.4).turn(2, 1).turn(2, -1).turn(0, -0.4).move(-1, -2, -3).point(5, 6, 7), [5, 6, 7]);
  });

  test('something can be turned the way three directions say', () => {
    const [x, y, z]: Vec3[] = [[0, 0, -1], [0, 1, 0], [1, 0, 0]];
    near(new Place().face(x, y, z).point(1, 2, 3), [3, 2, -1]);
  });

  test('what a camera looks at is in the middle of its picture, and everything gets smaller further away', () => {
    const camera = new Camera();
    Object.assign(camera, { eye: [3, 1, 4], target: [1, 0, -2], shift: [0.2, -0.3], roll: 0.4, lens: 6 }).aim();
    const { x, y, zoom, far } = camera.project(1, 0, -2);
    near([x, y, far, zoom], [0.2, -0.3, Math.hypot(2, 1, 6), 6 / Math.hypot(2, 1, 6)]);
    expect(camera.project(-1, -1, -8).zoom).toBeLessThan(zoom);
  });

  test('a camera knows which place in the world turns up somewhere on the page', () => {
    const camera = new Camera();
    Object.assign(camera, { eye: [3, 1, 4], target: [1, 0, -2], shift: [0.2, -0.3], roll: 0.4, lens: 6 }).aim();
    for (const x of [-4, 0, 2.5]) expect(camera.project(camera.across(x, 0.7, -3), 0.7, -3).x).toBeCloseTo(x, 5);
    const { x, y, far } = camera.project(...camera.place(-1.5, 0.8, 7));
    near([x, y, far], [-1.5, 0.8, 7]);
  });

  test('something can be cut along a plane in the world, wherever it stands', () => {
    const thing = new Thing();
    thing.at.move(1, 2, 3).turn(1, 0.7).turn(0, -0.3).scale(2);
    // Above this height nothing is left of it.
    const [a, b, c, d] = thing.slice([0, -1, 0, 2.5]).fade;
    const places: Vec3[] = [[0, 0, 0], [0.4, -0.6, 0.9], [-2, 1, 0.3]];
    for (const p of places) expect(a * p[0] + b * p[1] + c * p[2] + d).toBeCloseTo(2.5 - thing.at.point(...p)[1], 5);
    expect(thing.cut).toBe(true);
    // The next one who gets this place in the list starts out whole again.
    const take = new Take();
    take.add('one').slice([0, -1, 0, 0], 0.5);
    take.clear();
    expect(take.add('two')).toMatchObject({ cut: false, inside: 0, fade: [0, 0, 0, 1] });
  });
});

// Without motion there may be only one picture, so nobody can be missing in it.
test('a picture taken while the shaders get ready is not the last one', () => {
  let compiled = false;
  const met: boolean[] = [];
  const program = { handle: {}, at: () => null, ready: () => compiled }, gl = { createVertexArray: () => ({}) } as unknown as WebGL2RenderingContext;
  const film: Film = { folder: 'nowhere', reels: [], few: 0, due: () => 0, beyond: [0, 0], shoot: (_, has) => { met.push(has('somebody')); compiled = true; return 0; } };
  const plays = createProjector(gl, { parallel: true, busy: () => false, compile: () => program }, film, { half: false, onLoad() {} });
  plays.shoot({} as Moment);
  expect(met).toEqual([false]);
  expect(plays.ready).toBe(false); // so the engine asks for another one
  plays.shoot({} as Moment);
  expect(plays.ready).toBe(true);
});
