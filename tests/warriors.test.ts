import { readFileSync } from 'node:fs';
import { describe, expect, test, vi } from 'vitest';
import { figureFor } from '../src/plate/figures';
import { jump } from '../src/plate/figures/warriors';
import { bonesOf, DISC } from '../src/plate/figures/warriors/cast';
import { PENDANT, ROUND } from '../src/plate/figures/warriors/scenes/hanuman';
import { RINGS, sky } from '../src/plate/figures/warriors/sky';
import { ALL, at, begins, BEST, EARLY, SCENES, type Part } from '../src/plate/figures/warriors/story';
import type { Thing } from '../src/plate/film';
import type { Vec3 } from '../src/plate/stipple';
import { BOTTOM, everybody, FRAME, LAPTOP, moved, watch, type Has } from './watch';

const { film, pieces, places, sizes, frame, look, visit, everything, later } = await watch('warriors', jump);

/** Whether any of it is in the picture, and not behind the shield that somebody holds up. */
function inside(thing: Thing, { camera, things }: ReturnType<typeof look>[number], half: number): boolean {
  const shield = things.find(({ name }) => name === 'achilles.shield'), cover = shield && thing !== shield ? camera.project(...shield.at.point(0, 0, 0)) : null, wide = shield ? 0.47 * shield.at.size : 0;
  for (const place of places.get(thing.name)!) {
    const { x, y, far, zoom } = camera.project(...moved(thing, place));
    if (far > 0.02 && Math.abs(x) < half && Math.abs(y) < -BOTTOM && !(cover && far > cover.far && Math.hypot(x - cover.x, y - cover.y) < wide * cover.zoom) && zoom) return true;
  }
  return false;
}
const find = (name: string, [{ things }]: ReturnType<typeof look>) => things.find(thing => thing.name === name)!;
/** What the sky was told last, while something was on. */
function told<K extends 'disc' | 'eyes' | 'water' | 'ring' | 'dust'>(what: K, clock: number) {
  const spy = vi.spyOn(sky, what);
  look(clock);
  const calls = spy.mock.calls.slice(-RINGS) as Parameters<(typeof sky)[K]>[];
  spy.mockRestore();
  return calls;
}
const near = (a: readonly number[], b: readonly number[], digits = 2, what = '') => a.forEach((n, i) => expect(n, `${what} ${i}`).toBeCloseTo(b[i], digits));
/** Right before one scene ends, and right after the next one has begun. */
const seam = (part: Part) => [begins(part) - 1e-4 + (begins(part) ? 0 : ALL), begins(part) + 1e-4];

describe('the story', () => {
  test('has all five of them, one after the other', () => {
    expect(SCENES.map(({ name }) => name)).toEqual(['musashi', 'archer', 'achilles', 'hanuman', 'lancelot']);
    expect(SCENES.map(({ name }) => at(begins(name) + 0.01).scene)).toEqual([0, 1, 2, 3, 4]);
    expect(at(ALL - 0.01).scene).toBe(4);
  });

  test('starts again when it’s over, and for everybody who comes back to it', () => {
    const scene = () => { const [{ things }] = frame(FRAME); return things[0].name; };
    look(ALL - FRAME / 2);
    expect(scene()).toBe('musashi');
    look(begins('hanuman') + 1);
    expect(scene()).toBe('hanuman');
    // They have looked at something else for a while.
    later(20);
    expect(scene()).toBe('musashi');
  });

  test('shows whoever wants no motion one picture, which takes only one file', () => {
    const shown = [0, 1, 30].map(seconds => { later(seconds); return frame(FRAME, LAPTOP, everybody, { still: true }); });
    for (const [{ things, camera }] of shown) {
      const few = film.reels.slice(0, film.few).flatMap(reel => Object.keys(reel.pieces));
      expect(things.map(({ name }) => name)).toContain('musashi');
      expect(things.filter(({ name }) => !few.includes(name))).toEqual([]);
      expect(camera.eye).toEqual(look(BEST)[0].camera.eye);
    }
  });
});

describe.each([['a phone', 1.4], ['a laptop', LAPTOP], ['a very wide screen', 5]])('on %s', (_, half) => {
  // Somebody who isn't in any of the files would just not be there, and nothing would say so.
  test('everybody in the picture exists, and has a place', () => {
    for (let t = 0; t < ALL; t += 0.05) {
      for (const { camera, exposure, things } of look(t, half)) {
        const numbers = [...camera.eye, ...camera.target, camera.lens, ...camera.shift, camera.roll, ...camera.look, exposure.white, exposure.black];
        for (const thing of things) {
          expect(Object.keys(pieces), `after ${t} seconds`).toContain(thing.name);
          // Whoever has bones needs a pose, and whoever has none can't follow one.
          expect(!!thing.pose && !pieces[thing.name].joints, `${thing.name}, after ${t} seconds`).toBe(false);
          numbers.push(...thing.at.m, thing.there, thing.scattered, thing.finer, thing.largest, thing.front, thing.behind, thing.bright, ...(thing.pose ?? []));
        }
        expect(numbers.every(Number.isFinite), `after ${t} seconds`).toBe(true);
      }
    }
  });

  // One thing always becomes the next one here. That goes for the way back to the beginning, too.
  test('nobody pops up out of nowhere, and nobody is gone all of a sudden', () => {
    /** How much of everybody there is, and whether that is in the picture, and not beside it. */
    const visible = (shots: ReturnType<typeof look>) => {
      const seen = new Map<string, { much: number; here(): boolean }>();
      for (const [i, shot] of shots.entries()) {
        for (const thing of shot.things) {
          // Petals that fall grow one by one.
          if (thing.flock && typeof thing.flock !== 'string') continue;
          const much = thing.there * (1 - thing.haze), key = `${thing.name}${i ? ' in the water' : ''}`;
          if (much > (seen.get(key)?.much ?? -1)) seen.set(key, { much, here: () => inside(thing, shot, half) });
        }
      }
      return seen;
    };
    const popped = new Set<string>();
    let last = visible(look(0, half));
    for (let t = FRAME; t < ALL + 2; t += FRAME) {
      const now = visible(frame(FRAME, half));
      for (const name of new Set([...last.keys(), ...now.keys()])) {
        const [a, b] = [last.get(name), now.get(name)], jumps = Math.abs((a?.much ?? 0) - (b?.much ?? 0)) > 0.15;
        if (jumps && (a?.here() || b?.here())) popped.add(`${name}, after ${t.toFixed(2)} seconds: ${a?.much.toFixed(2)} and then ${b?.much.toFixed(2)}`);
      }
      last = now;
    }
    expect([...popped]).toEqual([]);
  });
});



// A circle stays in the picture all the time, and turns into something else whenever somebody else comes.
describe('the circle', () => {
  test('is the sun again as soon as the moon has set', () => {
    const [moon, sun] = seam('musashi').map(t => told('disc', t).at(-1)!), [[before], [after]] = seam('musashi').map(t => look(t));
    near(sun.slice(0, 4) as number[], [DISC.x, DISC.y, DISC.r, 0.95]);
    near(moon.slice(0, 4) as number[], sun.slice(0, 4) as number[]);
    for (const what of ['gold', 'moon', 'glow', 'mist'] as const) expect(moon[4]![what] ?? 0, what).toBeCloseTo(sun[4]![what] ?? 0, 2);
    // Nobody else is there while that happens.
    expect(Math.max(...before.things.filter(({ flock }) => typeof flock === 'string' || !flock).map(({ there }) => there))).toBeLessThan(0.01);
    expect(after.camera.lens).toBe(before.camera.lens);
  });

  test('is a ring on the water, and then the rim of a pool', () => {
    const [before, after] = seam('archer').map(t => {
      const [{ camera }] = look(t), [x, y, z] = told('water', t).at(-1)!, rings = told('ring', t), golden = rings.findIndex(([, , , gold]) => gold === 1), { zoom } = camera.project(x, y, z);
      return { golden: [rings[golden][1] * zoom, rings[golden][2]], others: rings.filter((_, i) => i !== golden).map(([, , strength]) => strength), camera: [...camera.eye, ...camera.target, camera.lens] };
    });
    near(before.golden, after.golden, 1);
    near(before.camera, after.camera);
    expect(Math.max(...before.others, ...after.others)).toBeLessThan(0.02);
    // The stone rim has the same radius, and takes its place.
    expect(find('archer.pool', look(begins('archer') + 1e-4)).there).toBeLessThan(0.01);
    expect(find('archer.pool', look(begins('archer') + 1)).there).toBe(1);
  });

  // Arjun's arrow flies through the eye of a fish into another world, which is almost eight times as large.
  test.each(['archer.arrow', 'achilles.shield'])('is a shield that an arrow flies to: %s', name => {
    const [before, after] = seam('achilles').map(t => {
      const shots = look(t), { at: place, there } = find(name, shots), [{ camera, exposure }] = shots;
      const on = ([[0, 0, 0], [0.3, 0, 0], [0, 0.3, 0], [0, 0, 0.3]] as Vec3[]).flatMap(p => { const { x, y } = camera.project(...place.point(...p)); return [x, y]; });
      return [...on, there, exposure.white, exposure.black];
    });
    near(before, after);
  });

  test('is two eyes for a moment, which close as his and open as somebody else’s', () => {
    const [before, after] = seam('hanuman').map(t => told('eyes', t).at(-1)! as number[]), begin = begins('hanuman');
    near(before, after);
    expect(before[3]).toBeGreaterThan(1);
    // That's how far open they are.
    expect(before[4]).toBe(0);
    for (const t of [begin - 0.5, begin + 0.4]) expect(told('eyes', t).at(-1)![4]).toBe(1);
  });

  test('is his pendant, and then the moon', () => {
    const [before, after] = seam('lancelot').map(t => told('disc', t).at(-1)!);
    near(before.slice(0, 4) as number[], [DISC.x, DISC.y, DISC.r, 0.95]);
    near(after.slice(0, 4) as number[], before.slice(0, 4) as number[]);
    for (const what of ['gold', 'moon', 'glow', 'mist'] as const) expect(before[4]![what] ?? 0, what).toBeCloseTo(after[4]![what] ?? 0, 2);
    // It fills the same place on the page before the moon comes up.
    for (const sooner of [0.3, 0.15, 1e-3]) {
      const shots = look(begins('lancelot') - sooner), { x, y, zoom } = shots[0].camera.project(...on(find('hanuman', shots), 'hanuman', 'beads', PENDANT));
      near([x, y, ROUND * zoom], [DISC.x, DISC.y, DISC.r]);
    }
  });
});

/** Where a place on somebody is now that follows one of their bones. */
function on({ at: place, pose }: Thing, reel: Parameters<typeof bonesOf>[0], bone: string, [x, y, z]: Vec3): Vec3 {
  const row = Object.keys(pieces[reel].joints!).indexOf(bone) * 12, [a, b, c] = [0, 4, 8].map(k => pose![row + k] * x + pose![row + k + 1] * y + pose![row + k + 2] * z + pose![row + k + 3]);
  return place.point(a, b, c);
}

describe('Hanuman', () => {
  const begin = begins('hanuman'), names = Object.keys(pieces.hanuman.joints!);
  /** The soles of both of his feet, with the toes. */
  const soles = ['R', 'L'].map(side => places.get('hanuman')!.filter(({ p: [, y], held }) => y < 0.06 && [`foot.${side}`, `toes.${side}`].includes(names[held & 31])));
  /** Where they are, and the dust that the last step has left. */
  const feet = (t: number) => { const who = find('hanuman', look(t)); return { soles: soles.map(sole => sole.map(place => moved(who, place))), dust: told('dust', t).at(-1) }; };

  test('rolls over his feet from the heel to the toes, and they neither slide nor sink in', () => {
    let steps = 0;
    const touched = new Set<number>();
    for (let t = begin + 3; t < begin + 14; t += 0.05) {
      const [before, after] = [feet(t), feet(t + FRAME)];
      let down = 0;
      for (const [i, sole] of before.soles.entries()) {
        const [low, next] = [sole, after.soles[i]].map(places => Math.min(...places.map(([, y]) => y)));
        expect(low, `after ${t} seconds`).toBeGreaterThan(-0.005);
        // A foot that still comes down, or already goes up, isn't on the ground.
        if (low > 0.013 || Math.abs(next - low) > 0.002) continue;
        down++;
        // Whatever is on the ground now goes back as fast as he comes forward.
        const there = [...sole.keys()].filter(k => sole[k][1] < low + 0.004), speed = (axis: 0 | 2) => there.reduce((sum, k) => sum + after.soles[i][k][axis] - sole[k][axis], 0) / there.length / FRAME;
        expect(speed(2), `after ${t} seconds`).toBeCloseTo(-0.44, 1);
        expect(Math.abs(speed(0)), `after ${t} seconds`).toBeLessThan(0.05);

        there.forEach(k => touched.add(Math.round(soles[i][k].p[2] * 10)));
      }
      // One of them always carries him.
      expect(down, `after ${t} seconds`).toBeGreaterThan(0);
      if (before.dust && after.dust && after.dust[3] > before.dust[3]) {
        expect((after.dust[2] - before.dust[2]) / FRAME).toBeCloseTo(-0.44, 2);
        steps++;
      }
    }
    // His heels are behind his ankles, then come the balls of his feet, and the toes are right in front.
    expect([...touched]).toEqual(expect.arrayContaining([-1, 2, 3]));
    expect(steps).toBeGreaterThan(100);
  });

  test('holds his mace, wherever his arm swings', () => {
    const grip = (t: number) => { const shots = look(t), hand = on(find('hanuman', shots), 'hanuman', 'hand.R', [-0.5332, 0.7515, 0.1666]), mace = find('hanuman.gada', shots).at.point(0, 0, 0); return Math.hypot(...hand.map((n, i) => n - mace[i])); };
    for (let t = begin; t < begins('lancelot'); t += 0.1) expect(grip(t), `after ${t} seconds`).toBeLessThan(1e-3);
  });
});

describe('the way over the wire', () => {
  test.each(SCENES.map(({ name }, i) => [name, i] as const).slice(1))('waits for %s, and goes on once they’re here', (part, scene) => {
    const early = film.reels.slice(0, scene).flatMap(reel => Object.keys(reel.pieces)), few: Has = name => early.includes(name), used = new Set<string>();
    look(0, LAPTOP, few);
    for (let t = 0; t < begins(part) + 30; t += 0.1) frame(0.1, LAPTOP, few).forEach(({ things }) => things.forEach(({ name }) => used.add(name)));
    // Nobody is asked for before they are here.
    expect([...used].filter(name => !few(name))).toEqual([]);
    const first = SCENES[scene].needs[0];
    expect(used).toContain(SCENES[scene - 1].needs[0]);
    for (let t = 0; t < EARLY - 0.1; t += 0.1) expect(find(first, frame(0.1))).toBeUndefined();
    for (let t = 0; t < 0.3; t += 0.1) frame(0.1);
    expect(find(first, frame(0.1))).toBeDefined();
  });

  const round = (megabits: number, options?: Parameters<typeof visit>[3]) => visit(megabits, SCENES.map(({ needs }) => needs[0]), ALL, options);

  test.each([200, 50, 20, 10])('nobody waits in the middle of it with %i megabits a second', megabits => {
    // Only for the first of them.
    expect(round(megabits).waited).toBeLessThan(0.4 + sizes[0][0] / (megabits * 125_000));
  });

  test('all five of them come on a phone with a very slow connection', () => {
    expect(round(1.6, { halves: 1 }).waited).toBeLessThan(30);
  });

  test('brings less than half of it to somebody who doesn’t stay', () => {
    for (const megabits of [200, 50, 20]) expect(round(megabits).soon).toBeLessThan(everything / 2);
  });

  test('brings all of it to somebody who does', () => {
    expect(round(50).bytes).toBe(everything);
  });
});

test('is what the README and the blog say it is', () => {
  const [readme, post] = ['README.md', 'content/blog/drawing-with-dots.md'].map(name => readFileSync(name, 'utf8')), flowers = pieces['lancelot.tree'].spots!.many.toLocaleString('en');
  expect(readme).toContain(`a film of ${Math.round(ALL)} seconds, and one of them always turns into the next`);
  for (const text of [readme, post]) expect(text).toContain(flowers);
  expect(post).toContain(`the ${(Math.floor(pieces.hanuman.dots / 1e5) * 1e5).toLocaleString('en')} dots on him`);
});

// If they depended on the time, the shader would also have to know where they were a frame ago (see `ONCE` in shaders.ts).
test('the dots behind everybody only depend on the numbers they get for every frame', () => {
  const code = figureFor('warriors').glsl.replace(/\/\/.*$/gm, ''), [, place] = code.split('Mark place(float t)');
  expect(code).toContain('#define ONCE');
  expect(code.match(/\b(u_time|u_dt|u_lived?|lived?|past|row|number)\b/g)).toBeNull();
  expect(place.match(/\bt\b/g)).toBeNull();
});
