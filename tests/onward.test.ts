import { describe, expect, test } from 'vitest';
import { figureFor } from '../src/plate/figures';
import { jump } from '../src/plate/figures/onward';
import { BESIDE, wayIn } from '../src/plate/figures/onward/cast';
import { ALL, at, begins, BEST, FRONT, lasts, WORLDS } from '../src/plate/figures/onward/story';
import { CYCLE, PACE } from '../src/plate/figures/onward/walk';
import { data, KINDS, ROWS, SHARED } from '../src/plate/figures/onward/weather';
import { flash } from '../src/plate/figures/onward/worlds/storm';
import { worlds } from '../src/plate/figures/onward/worlds';
import type { Thing } from '../src/plate/film';
import { MAX_ROWS } from '../src/plate/shaders';
import { BOTTOM, everybody, FRAME, LAPTOP, moved, watch, type Has } from './watch';

const { film, pieces, places, spots, sizes, frame, look, visit, everything, later } = await watch('onward', jump);
type Shot = ReturnType<typeof look>[number];

const names = WORLDS.map(({ name }) => name), walkers = names.map(name => `${name}.walker`);
const find = (name: string, shots: readonly Shot[]) => shots.flatMap(({ things }) => things).find(thing => thing.name === name)!;
/** The edge of a front is never further from its line than this, in units of the page. */
const RAGGED = 0.165;

/** Whether any of it can be seen: in the picture, on its own side of the front, and not behind the bus. */
function seen(thing: Thing, { camera, front, things }: Shot, half: number): boolean {
  const all = places.get(thing.name);
  if (!all) return true;
  const page = (it: Thing) => places.get(it.name)!.map(place => camera.project(...moved(it, place))), bus = things.find(({ name }) => name === 'rain.bus');
  const cover = bus && thing !== bus ? page(bus).filter(({ far }) => far > 0.4) : [], [left, right, top] = [Math.min(...cover.map(({ x }) => x)), Math.max(...cover.map(({ x }) => x)), Math.max(...cover.map(({ y }) => y))];
  return page(thing).some(({ x, y, far }) => far > 0.02 && Math.abs(x) < half && Math.abs(y) < -BOTTOM && (!front.side || (x - front.x - front.lean * y) * front.side > -RAGGED) && !(x > left && x < right && y < top));
}

describe('the story', () => {
  test('is one walk through nine worlds', () => {
    expect(names).toEqual(['storm', 'mud', 'ice', 'deep', 'space', 'sand', 'stone', 'hell', 'rain']);
    expect(names.map((_, i) => at(begins(i) + 1).world)).toEqual(names.map((_, i) => i));
    // He always enters one with the same foot.
    names.forEach((_, i) => expect(begins(i) / CYCLE - Math.round(begins(i) / CYCLE)).toBeCloseTo(0, 9));
    expect(film.reels.map(reel => Object.keys(reel.pieces).find(name => name.endsWith('walker')))).toEqual(walkers);
  });

  test('starts again when it’s over, and for everybody who comes back to it', () => {
    const who = () => frame(FRAME)[0].things.find(({ name }) => walkers.includes(name))!.name;
    look(ALL - FRAME / 2);
    expect(who()).toBe('storm.walker');
    look(begins(5) + 1);
    expect(who()).toBe('sand.walker');
    // They have looked at something else for a while.
    later(20);
    expect(who()).toBe('storm.walker');
  });

  test('shows whoever wants no motion one picture, which takes only one file', () => {
    const few = film.reels.slice(0, film.few).flatMap(reel => Object.keys(reel.pieces));
    for (const seconds of [0, 1, 30]) {
      later(seconds);
      const shots = frame(FRAME, LAPTOP, everybody, { still: true });
      expect(find('storm.walker', shots).there).toBe(1);
      expect(shots.flatMap(({ things }) => things.map(({ name }) => name)).filter(name => !few.includes(name))).toEqual([]);
      expect(shots[0].camera.eye).toEqual(look(BEST)[0].camera.eye);
    }
  });
});

describe.each([['a phone', 1.4], ['a laptop', LAPTOP], ['a very wide screen', 5]])('on %s', (_, half) => {
  // Something that isn't in any of the files would just not be there, and nothing would say so.
  test('everything in the picture exists, has a place, and has arrived by then', () => {
    for (let t = 0; t < ALL; t += 0.1) {
      const { world, other } = at(t), arrived = film.reels.slice(0, Math.max(world, other) + 1).flatMap(reel => Object.keys(reel.pieces));
      for (const { camera, exposure, things } of look(t, half)) {
        const numbers = [...camera.eye, ...camera.target, camera.lens, ...camera.shift, camera.roll, ...camera.look, exposure.white, exposure.black];
        for (const thing of things) {
          // After the last world the first one comes again, and all of them are here by then.
          expect(other === 0 ? Object.keys(pieces) : arrived, `after ${t} seconds`).toContain(thing.name);
          // Whoever has bones needs a pose, and whoever has none can't follow one.
          expect(!!thing.pose && !pieces[thing.name].joints, `${thing.name}, after ${t} seconds`).toBe(false);
          numbers.push(...thing.at.m, thing.there, thing.scattered, thing.finer, thing.largest, thing.front, thing.behind, thing.bright, ...(thing.pose ?? []));
        }
        expect(numbers.every(Number.isFinite), `after ${t} seconds`).toBe(true);
      }
    }
  });

  // Only a front may bring something new, and only behind it. Lightning is the one thing that comes out of nowhere.
  test('nothing pops up out of nowhere, or is gone all of a sudden', () => {
    const visible = (shots: readonly Shot[]) => new Map(shots.flatMap(shot => {
      // The clouds are in more than one world.
      const world = shot.things.find(({ name }) => walkers.includes(name))?.name ?? 'all of them';
      return shot.things.filter(({ name }) => !name.startsWith('storm.bolt')).map(thing => [`${thing.name} in the world of ${world}`, { much: thing.there * (1 - thing.haze), seen: () => seen(thing, shot, half) }] as const);
    }));
    const popped = new Set<string>();
    // The very first front comes in over an empty page.
    later(60);
    let last = visible([]);
    for (let t = 0; t < ALL + 4; t += FRAME) {
      const now = visible(frame(FRAME, half));
      for (const name of new Set([...last.keys(), ...now.keys()])) {
        const [a, b] = [last.get(name), now.get(name)], [was, is] = [a?.much ?? 0, b?.much ?? 0];
        if (Math.abs(was - is) > 0.15 && (a?.seen() || b?.seen())) popped.add(`${name}, after ${t.toFixed(2)} seconds: ${was.toFixed(2)} and then ${is.toFixed(2)}`);
      }
      last = now;
    }
    expect([...popped]).toEqual([]);
  });
});

describe('his way', () => {
  test('looks the same to the camera whenever a front goes over him', () => {
    for (const [i] of names.entries()) {
      for (const t of [begins(i) + ALL - 1e-6, begins(i) + 1e-6]) {
        const [{ camera }] = look(t % ALL), { world, t: since } = at(t % ALL), { x, height } = wayIn(worlds[names[world]], since);
        [camera.eye, camera.target].forEach((place, k) => [x, height, 0].forEach((n, axis) => expect(place[axis] - n, `${names[i]} ${axis}`).toBeCloseTo((k ? BESIDE.target : BESIDE.eye)[axis], 2)));
        expect(camera.lens).toBeCloseTo(BESIDE.lens!, 2);
      }
    }
  });

  // Every world has its own ground, and nobody has told the sculptures where his feet are.
  test.each(names.map((name, i) => [name, i] as const))('is on the ground in %s, and his feet don’t slide', (name, world) => {
    const bones = Object.keys(pieces[`${name}.walker`].joints!), soles = ([['R', -1], ['L', 1]] as const).map(([side, which]) => ({ which, all: spots(`${name}.walker`).filter(({ p: [, y], held }) => y < 0.05 && [`foot.${side}`, `toes.${side}`].includes(bones[held & 31])) }));
    const feet = (t: number) => { const who = find(`${name}.walker`, look(begins(world) + t)); return soles.map(({ all }) => all.map(spot => moved(who, spot))); };
    for (let t = 0.05; t < lasts(world) - 0.05; t += 0.05) {
      const [before, after] = [feet(t), feet(t + FRAME)], way = wayIn(worlds[name], t);
      let down = 0;
      for (const [i, sole] of before.entries()) {
        const middle = sole.reduce((sum, [x]) => sum + x, 0) / sole.length, ground = way.ground(middle, soles[i].which as -1 | 1), [low, next] = [sole, after[i]].map(places => Math.min(...places.map(([, y]) => y)));
        if (low > ground + 0.01) continue;
        const there = [...sole.keys()].filter(k => sole[k][1] < low + 0.004), slides = there.reduce((sum, k) => sum + Math.hypot(after[i][k][0] - sole[k][0], after[i][k][2] - sole[k][2]), 0) / there.length / FRAME;
        // One that still comes down, or already goes up, isn't there yet, or not any more.
        if (next - low < 0.0003 && next - low > -0.0015) expect(slides, `after ${t} seconds`).toBeLessThan(0.1);
        if (slides < 0.1) down++;
      }
      // One of them always carries him.
      expect(down, `after ${t} seconds`).toBeGreaterThan(0);
    }
  });

  // He, his scarf and everything around him: whatever moves goes on like that in the next frame. Only a shell shakes all of it a little.
  test('has no jumps in it, not even where the film starts again', () => {
    const jumped = new Map<string, number>(), page = (shots: readonly Shot[]) => new Map(shots.flatMap(({ camera, things }) => things.filter(({ flock, name }) => !flock && !name.startsWith('storm.bolt')).map(thing => {
      const world = things.find(({ name }) => walkers.includes(name))?.name ?? 'all of them';
      return [`${thing.name} in the world of ${world}`, places.get(thing.name)!.filter((_, i) => !(i % 40)).map(spot => camera.project(...moved(thing, spot)))] as const;
    })));
    look(0);
    let [first, second] = [page(frame(FRAME)), page(frame(FRAME))];
    for (let t = FRAME * 3; t < ALL + 2; t += FRAME) {
      const third = page(frame(FRAME));
      for (const [name, now] of third) {
        const [a, b] = [first.get(name), second.get(name)];
        if (!a || !b) continue;
        now.forEach(({ x, y, far }, i) => {
          const jump = Math.hypot(x - 2 * b[i].x + a[i].x, y - 2 * b[i].y + a[i].y);
          if (far > 1.5 && Math.abs(x) < LAPTOP && Math.abs(y) < -BOTTOM && jump > 0.06) jumped.set(`${name}, after ${t.toFixed(1)} seconds`, Math.max(jump, jumped.get(`${name}, after ${t.toFixed(1)} seconds`) ?? 0));
        });
      }
      [first, second] = [second, third];
    }
    expect([...jumped].map(([what, much]) => `${what}: ${much.toFixed(3)}`)).toEqual([]);
  });

  test('is as long as his steps, whatever is in it', () => {
    names.forEach((name, i) => expect(wayIn(worlds[name], lasts(i)).x).toBeCloseTo(PACE * WORLDS[i].steps * CYCLE, 9));
  });
});

// More than three flashes a second can give somebody a seizure (WCAG 2.3.1).
test('nothing flashes more than three times a second', () => {
  /** How often it gets much brighter within one second, wherever that second begins. */
  const flashes = (light: (t: number) => number, all: number) => {
    const times: number[] = [];
    let low = light(0), high = low, rising = false;
    for (let t = 0; t < all; t += 1 / 120) {
      const now = light(t);
      if (rising ? now > high : now < low) [low, high] = rising ? [low, now] : [now, now];
      if (!rising && now > low + 0.1) { times.push(t); rising = true; high = now; }
      if (rising && now < high - 0.1) { rising = false; low = now; }
    }
    return Math.max(0, ...times.map(t => times.filter(other => other >= t && other < t + 1).length));
  };
  expect(flashes(flash, lasts(0))).toBeGreaterThan(0);
  expect(flashes(flash, lasts(0))).toBeLessThanOrEqual(3);
  // The light on everything else, from both sides.
  const lit = new Map<string, number[]>(), many = Math.floor(ALL * 120);
  look(1e-3);
  for (let i = 0; i < many; i++) {
    const [{ things }] = frame(1 / 120);
    for (const { name, front, behind, glow } of things) {
      if (!lit.has(name)) lit.set(name, Array(many).fill(1));
      lit.get(name)![i] = (front + behind) / 2 + glow;
    }
  }
  for (const [name, light] of lit) expect(flashes(t => light[Math.round(t * 120)] ?? light[many - 1], ALL), name).toBeLessThanOrEqual(3);
});

describe('the weather', () => {
  test('never needs more dots than there are, so nothing of it is ever left out', () => {
    for (const half of [1.4, LAPTOP]) {
      for (let t = 0; t < ALL; t += 0.05) {
        look(t, half);
        for (const side of [0, 1]) {
          const much = Array.from({ length: KINDS }, (_, i) => data[(SHARED + (side * KINDS + i) * ROWS + 1) * 4 + 3]).reduce((a, b) => a + b, 0);
          expect(much, `after ${t} seconds`).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  test('has a place for all of its numbers', () => {
    expect(data.length / 4).toBeLessThanOrEqual(MAX_ROWS);
  });

  // If they depended on the time, the shader would also have to know where they were a frame ago (see `ONCE` in shaders.ts).
  test('only depends on the numbers it gets for every frame', () => {
    const code = figureFor('onward').glsl.replace(/\/\/.*$/gm, ''), [, place] = code.split('Mark place(float t)');
    expect(code).toContain('#define ONCE');
    expect(code.match(/\b(u_time|u_dt|u_lived?|lived?|past_|number)\b/g)).toBeNull();
    expect(place.match(/\bt\b/g)).toBeNull();
  });

  test('comes in from beyond one edge of the picture, and leaves beyond the other', () => {
    for (const half of [1.4, LAPTOP, 5]) {
      for (const [i] of names.entries()) {
        const from = (begins(i) + ALL - FRONT) % ALL, to = begins(i) + FRONT;
        for (const [t, side] of [[from + 1e-3, 1], [to - 1e-3, -1]] as const) {
          const { front } = look(t, half)[0];
          for (const y of [BOTTOM, -BOTTOM]) expect((front.x + front.lean * y) * side - RAGGED, `${names[i]}`).toBeGreaterThan(half);
        }
      }
    }
  });
});

describe('the way over the wire', () => {
  const round = (megabits: number, options?: Parameters<typeof visit>[3]) => visit(megabits, walkers, ALL, options);

  // He never has to stand still: until then, every front brings the same world again.
  test.each(names.map((name, i) => [name, i] as const).slice(1))('he walks on until %s is here', (name, world) => {
    const early = film.reels.slice(0, world).flatMap(reel => Object.keys(reel.pieces)), few: Has = name => early.includes(name), used = new Set<string>();
    later(60);
    let stands = 0, last: readonly number[] = [];
    for (let t = 0; t < begins(world) + 30; t += 0.1) {
      const shots = frame(0.1, LAPTOP, few), feet = [...find(walkers[Math.max(0, walkers.findIndex(name => find(name, shots)))], shots)?.pose ?? []];
      shots.forEach(({ things }) => things.forEach(({ name }) => used.add(name)));
      if (feet.length && feet.every((n, i) => n === last[i])) stands++;
      last = feet;
    }
    expect(stands).toBe(0);
    // Nothing is asked for before it is here.
    expect([...used].filter(name => !few(name))).toEqual([]);
    expect(used).toContain(walkers[world - 1]);
    // Once it has arrived, the next front brings it.
    let t = 0;
    while (!find(`${name}.walker`, frame(0.1))) expect(t += 0.1).toBeLessThan(lasts(world - 1) + 0.2);
  });

  test.each([200, 50, 20, 10])('nobody waits in the middle of it with %i megabits a second', megabits => {
    // Only for the first of them.
    expect(round(megabits).waited).toBeLessThan(0.4 + sizes[0][0] / (megabits * 125_000));
  });

  test('all nine of them come on a phone with a very slow connection', () => {
    expect(round(1.6, { halves: 1 }).waited).toBeLessThan(30);
  });

  test('brings less than half of it to somebody who doesn’t stay', () => {
    for (const megabits of [200, 50, 20]) expect(round(megabits).soon).toBeLessThan(everything / 2);
  });

  test('brings all of it to somebody who does', () => {
    expect(round(50).bytes).toBe(everything);
  });
});
