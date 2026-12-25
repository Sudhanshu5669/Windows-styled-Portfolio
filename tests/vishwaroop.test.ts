import { readFileSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, test, vi } from 'vitest';
import type { Moment } from '../src/plate/figure';
import { fetchFigure, figureFor } from '../src/plate/figures';
import { jump, note } from '../src/plate/figures/vishwaroop';
import { HEADS, WEAPONS } from '../src/plate/figures/vishwaroop/crowd';
import { ball, SCENES, SHADOW } from '../src/plate/figures/vishwaroop/scenes';
import { SONG } from '../src/plate/figures/vishwaroop/scenes/desk';
import { sky } from '../src/plate/figures/vishwaroop/sky';
import { at, begins, BEST, INSIDE, lasts } from '../src/plate/figures/vishwaroop/story';
import { Take, Thing } from '../src/plate/film';
import { Queue } from '../src/plate/film/queue';
import { ROW, unpack } from '../src/plate/film/reel';
import { Camera, Place } from '../src/plate/film/space';
import { unit } from '../src/plate/maths';
import type { Vec3 } from '../src/plate/stipple';

await fetchFigure('vishwaroop');
const film = figureFor('vishwaroop').film!;
const pieces = new Set(film.reels.flatMap(reel => Object.keys(reel.pieces)));

const ALL = SCENES.map((_, i) => i), LONG = lasts(ALL), LAPTOP = 4.1;
/** When a scene begins. */
const starts = (scene: number) => INSIDE + SCENES.slice(0, scene).reduce((sum, { long }) => sum + long, 0);
/** The one that can't do without this sculpture. */
const sceneOf = (name: string) => SCENES.findIndex(({ needs }) => needs?.includes(name));
type Has = (name: string) => boolean;
const everything: Has = () => true, all = (but: string): Has => name => !name.startsWith(but);
const takes = [new Take(), new Take()] as const;
let watched = 0;

/** What there is to see at a moment of the story, in a window that is this wide (half of it, in units of about 187 pixels). */
function look(clock: number, half = LAPTOP, has: Has = everything, more: Partial<Moment> = {}) {
  let used = 0;
  // What there is in his mouth depends on who is there before he opens it.
  for (const moment of [0, clock]) {
    jump(moment);
    takes.forEach(take => take.clear());
    used = film.shoot({ time: watched += 0.01, dt: 0, still: false, pressed: false, half, bottom: -1.2, unit: 187, ...more } as Moment, has, takes);
  }
  return takes.slice(0, used).map(take => ({ take, things: [...take.things()].map(thing => thing.name) }));
}
/** Plays it from here to there, as if every frame took a tenth of a second. */
function play(from: number, seconds: number, has = everything): void {
  look(from, LAPTOP, has);
  for (let t = 0; t < seconds; t += 0.1) film.shoot({ time: watched += 0.1, dt: 0.1, half: LAPTOP, bottom: -1.2, unit: 187 } as Moment, has, [takes[0].clear(), takes[1].clear()]);
}

const told = { is: vi.spyOn(sky, 'is'), share: vi.spyOn(sky, 'share') };
/** And what all the dots behind it are: one or two pictures, how much of them belongs to the second one, and where the middle of the first one is. */
function backdrop(...when: Parameters<typeof look>) {
  Object.values(told).forEach(spy => spy.mockClear());
  const [{ take }] = look(...when), [one, two] = [0, 1].map(which => told.is.mock.calls.findLast(([picture]) => picture === which)), [share] = told.share.mock.lastCall!;
  const [, first, x, y] = one!;
  return { take, first, second: two?.[1] ?? first, share, middle: [x, y] };
}

const moments = Array.from({ length: Math.ceil(LONG * 20) }, (_, i) => i / 20);

describe('the story', () => {
  test('goes through all of it, and ends where it began', () => {
    const parts = moments.map(t => { const { part, scene } = at(t, ALL); return part === 'inside' ? scene : part; });
    expect(parts.filter((part, i) => part !== parts[i - 1])).toEqual(['calm', 'heads', 'arms', 'awe', 'fall', ...ALL, 'rise']);
    const seen = (t: number) => { const [{ take: { camera: { eye, target, lens, shift, far } }, things }] = look(t); return { places: [...eye, ...target, lens, ...shift, far], things }; };
    const first = seen(0), last = seen(LONG - 1e-4), again = seen(0);
    last.places.forEach((n, i) => expect(n).toBeCloseTo(first.places[i], 1));
    expect(last.things).toEqual(first.things);
    // The second time, it's all where it was the first time.
    again.places.forEach((n, i) => expect(n).toBeCloseTo(first.places[i], 1));
  });

  test('always has something to say', () => {
    const notes = [...new Set(moments.map(t => at(t, ALL).note))];
    // Five of them before we are inside, and one on the way out.
    expect(notes).toHaveLength(SCENES.length + 6);
    for (const text of notes) {
      expect(text).toMatch(/^[A-Z].*\.$/);
      // That's how much fits on one line on a phone. With another line the page would move.
      expect(text.length, text).toBeLessThanOrEqual(51);
    }
  });

  test('starts again for everybody who comes back to it', () => {
    // They have looked at another page, or it was off the screen for a while.
    for (const next of [{ time: watched + 1, since: 0.1 }, { time: watched + 100, since: 105 }]) {
      look(BEST, LAPTOP, everything, { since: 5 });
      expect(note()).toBe(at(BEST, ALL).note);
      film.shoot({ dt: 0.01, half: LAPTOP, ...next } as Moment, everything, takes);
      expect(note()).toBe(at(0, ALL).note);
      watched = next.time;
    }
  });

  test('waits until everybody is there', () => {
    const [last] = HEADS.slice(-1);
    for (const missing of ['arjun', last]) {
      play(0, 20, name => name !== missing);
      expect(note()).toBe(at(0, ALL).note);
    }
    play(0, begins('heads') + 0.5);
    expect(note()).toBe(at(begins('heads'), ALL).note);
  });

  test('leaves out whatever is still on its way', () => {
    const without = all('moon');
    const seen = new Set<string>();
    for (let t = begins('fall'); t < LONG; t += 0.05) look(t, LAPTOP, without).forEach(({ things }) => things.forEach(name => seen.add(name)));
    expect([...seen].filter(name => !without(name))).toEqual([]);
    expect(seen).toContain('stadium');
  });

  test('still has room for a scene that gets here in time', () => {
    /** Every line of a round in which this scene arrives at that moment. */
    const round = (scene: number, arrives: number) => {
      const said: string[] = [], without: Has = name => !SCENES[scene].needs!.includes(name);
      look(0, LAPTOP, without);
      for (let t = 0; t < LONG && !(said.length > 1 && note() === said[0]); t += 0.05) {
        film.shoot({ time: watched += 0.05, dt: 0.05, half: LAPTOP, bottom: -1.2, unit: 187 } as Moment, t < arrives ? without : everything, [takes[0].clear(), takes[1].clear()]);
        if (note() !== said.at(-1)) said.push(note());
      }
      return said;
    };
    const lines = [...new Set(moments.map(t => at(t, ALL).note))], again = lines[0], valley = sceneOf('valley'), last = SCENES.length - 1;
    // From the moment the one before it is on, the way out of that one leads somewhere else.
    for (const scene of [valley, last]) {
      expect(round(scene, starts(scene - 1) - 0.2)).toEqual([...lines, again]);
      expect(round(scene, starts(scene - 1) + 0.2)).toEqual([...lines.filter(line => line !== SCENES[scene].note), again]);
    }
    // And whoever is on the way out doesn't turn around.
    expect(round(last, starts(last) + 0.5)).toEqual([...lines.filter(line => line !== SCENES[last].note), again]);
  });

  test('shows everybody at once to whoever only gets one picture', () => {
    const [{ things }] = look(0, LAPTOP, everything, { still: true });
    for (const name of ['vishnu', 'arjun', ...HEADS, ...WEAPONS]) expect(things).toContain(name);
    // So that is all their browser has to fetch.
    const few = film.reels.slice(0, film.few).flatMap(reel => Object.keys(reel.pieces));
    expect(things.filter(name => !few.includes(name))).toEqual([]);
  });
});

describe.each([['a phone', 1.47], ['a laptop', LAPTOP], ['a very wide screen', 9.2]])('on %s', (_, half) => {
  // Somebody who isn't in any of the files would just not be there, and nothing would say so.
  test('everybody in the picture exists, and has a place', () => {
    for (const t of moments) {
      for (const { take, things } of look(t, half)) {
        expect(things.filter(name => !pieces.has(name)), `after ${t} seconds`).toEqual([]);
        const { eye, target, lens, shift, roll, look: matrix } = take.camera, numbers = [...eye, ...target, lens, ...shift, roll, ...matrix, ...take.drain, take.iris.x, take.iris.y, take.iris.w, take.iris.h];
        for (const thing of take.things()) numbers.push(...thing.at.m, thing.there, thing.finer, thing.drained, thing.front, thing.behind);
        expect(numbers.every(Number.isFinite), `after ${t} seconds`).toBe(true);
      }
    }
  });

  // Not every file has light in it. Whatever comes without it has to be lit on the page, or it would stay dark.
  test('nobody stays in the dark', () => {
    const dark = new Set(film.reels.flatMap(({ pieces }) => Object.keys(pieces).filter(name => !pieces[name].has.includes('f'))));
    expect(dark).toContain('vishnu.discus');
    for (const t of moments) {
      for (const { take } of look(t, half)) {
        const unlit = [...take.things()].filter(({ name, baked }) => dark.has(name) && baked > 0);
        expect(unlit.map(({ name }) => name), `after ${t} seconds`).toEqual([]);
      }
    }
  });

  test('all the arms together are as wide as the window', () => {
    const [{ take }] = look(begins('awe') - 0.05, half), held = new Set(WEAPONS);
    const places = [...take.things()].filter(({ name }) => held.has(name)).map(({ at }) => take.camera.project(...at.point(0, 0, 0)).x);
    // What a hand holds goes on from there.
    expect(Math.min(...places) / half).toBeLessThan(-0.8);
    expect(Math.max(...places) / half).toBeGreaterThan(0.8);
  });

  describe('the black hole', () => {
    const earth = sceneOf('earth'), begin = starts(earth) - SCENES[earth].from!.sooner;
    /** Its dots at a moment, how large the dark ball in the middle of it is, and how much of the planet is there. */
    const hole = (t: number) => {
      const { take, first, middle } = backdrop(t, half), planet = [...take.things()].find(({ name }) => name === 'earth');
      return { first: { strength: 1, ...first }, middle, ball: planet ? ball(take.camera) : first.size! * SHADOW, there: planet?.there ?? 0, sunny: planet?.behind, hides: planet?.hides };
    };

    test('is a planet before anybody notices', () => {
      const [before, after] = [begin - 1e-4, begin + 1e-4].map(hole);
      expect(before.first.dawn).toBeUndefined();
      // As long as nothing has gathered there, it doesn't matter where the sun will come up.
      for (const [what, n] of Object.entries(after.first.dawn!)) if (what !== 'sun') expect(n, what).toBeCloseTo(0, 3);
      expect(after.there).toBe(0);
      for (const what of ['t', 'size', 'strength', 'speed'] as const) expect(after.first[what], what).toBeCloseTo(before.first[what]!, 2);
      after.middle.forEach((n, i) => expect(n).toBeCloseTo(before.middle[i], 3));
    });

    test('grows evenly while it turns into one', () => {
      const sizes = Array.from({ length: 160 }, (_, i) => hole(begin - 0.5 + i / 60).ball), grown = sizes.slice(1).map((size, i) => size / sizes[i]);
      expect(Math.min(...grown)).toBeGreaterThan(1);
      expect(Math.max(...grown)).toBeLessThan(1.03);
      expect(Math.max(...grown.slice(1).map((now, i) => Math.abs(now - grown[i])))).toBeLessThan(0.002);
    });

    test('shows the lights of its cities before the sun comes up, and is all stars before it’s gone', () => {
      const frames = Array.from({ length: 150 }, (_, i) => hole(begin + 1e-4 + i / 60)), gone = frames.findIndex(({ first }) => first.kind === 'stars'), before = frames[gone - 1], after = frames[gone];
      for (const { there, sunny } of frames) if (there < 1) expect(sunny).toBe(0);
      const { disc, ring, shadow } = before.first.dawn!;
      expect(Math.min(disc, ring, shadow)).toBeGreaterThan(0.95);
      for (const what of ['strength', 'speed'] as const) expect(after.first[what], what).toBeCloseTo(before.first[what]!, 2);
      after.middle.forEach((n, i) => expect(n).toBeCloseTo(before.middle[i], 2));
      // The dots of a hole leave room for the ball, and some of them pass in front of it. Stars would shine through.
      frames.forEach(({ hides }, i) => expect(hides).toBe(i >= gone));
    });
  });
});

describe('the way over the wire', () => {
  const sizes = film.reels.map(reel => reel.files.map(name => statSync(`public/vishwaroop/${name}`).size)), everythingThereIs = sizes.flat().reduce((sum, size) => sum + size, 0);

  /** The first round for somebody with so many megabits a second: which scenes it has, how many bytes were there after a while, and how early every first half was. */
  function visit(megabits: number, { halves = 2, pressed = false, after = 5 } = {}) {
    const queue = new Queue(film.reels.length, halves), here = new Set<string>(), seen = new Set<string>(), early: number[] = [];
    let bytes = 0, soon = 0, next: { reel: number; half: number; asked: number; here: number } | undefined;
    look(0, LAPTOP, () => false);
    for (let t = 0; t < 120 && !seen.has(at(LONG, ALL).note); t += 1 / 60) {
      if (next && t >= next.here) {
        const { reel, half, asked } = next;
        queue.took(t - asked);
        bytes += sizes[reel][half];
        if (!half) early[reel] = film.due(reel);
        Object.keys(film.reels[reel].pieces).forEach(name => here.add(name));
        next = undefined;
      }
      const part = next ? undefined : queue.next(film.due);
      if (part) next = { ...part, asked: t, here: t + 0.15 + sizes[part.reel][part.half] / (megabits * 125_000) };
      film.shoot({ time: watched += 1 / 60, dt: 1 / 60, pressed, half: LAPTOP, bottom: -1.2, unit: 187 } as Moment, name => here.has(name), [takes[0].clear(), takes[1].clear()]);
      seen.add(note());
      if (t < after) soon = bytes;
    }
    return { scenes: SCENES.filter(scene => seen.has(scene.note)), soon, bytes, early };
  }

  test('needs a scene when the one before it begins, and everybody outside right away', () => {
    film.reels.forEach(({ pieces: own }, reel) => {
      const scene = SCENES.findIndex(({ needs = [] }) => needs.some(name => name in own)), needed = reel < film.few ? 0 : starts(scene - 1);
      look(0);
      expect(film.due(reel)).toBeCloseTo(needed, 6);
      look(5);
      expect(film.due(reel)).toBeCloseTo(needed - 5, 6);
      look(5, LAPTOP, everything, { pressed: true });
      expect(film.due(reel)).toBeCloseTo((needed - 5) / 3, 6);
    });
  });

  test.each([200, 50, 20, 10, 5, 3])('has every scene in the first round with %i megabits a second', megabits => {
    const { scenes, early } = visit(megabits);
    expect(scenes).toEqual(SCENES);
    // Two seconds are enough for a little trouble on the way. Whoever is outside is needed right away.
    early.slice(film.few).forEach(seconds => expect(seconds).toBeGreaterThan(2));
  });

  test('has every scene even if somebody is in a hurry', () => {
    expect(visit(20, { pressed: true }).scenes).toEqual(SCENES);
  });

  test('has most of the scenes on a phone with a very slow connection', () => {
    expect(visit(1.6, { halves: 1 }).scenes.length).toBeGreaterThanOrEqual(6);
  });

  test('brings less than half of it to somebody who doesn’t stay', () => {
    for (const megabits of [200, 50, 20]) expect(visit(megabits).soon).toBeLessThan(everythingThereIs / 2);
  });

  test('brings all of it to somebody who does', () => {
    expect(visit(50).bytes).toBe(everythingThereIs);
  });
});

describe('somebody on the moon', () => {
  const desk = sceneOf('desk'), begin = starts(desk) - SCENES[desk].from!.sooner, WHO = ['desk.producer', 'desk.head'], PLACES = Object.assign({}, ...film.reels.map(reel => reel.pieces)) as (typeof film.reels)[number]['pieces'];
  /** Copies of everything in the picture, because all of it is used again for the next one. */
  const at = (t: number, has = everything, half = LAPTOP) => {
    const { take, first } = backdrop(t, half, has), camera = Object.assign(new Camera(), take.camera, { look: take.camera.look.slice() });
    const things = [...take.things()].map(thing => Object.assign(new Thing(), thing, { at: new Place().copy(thing.at) }));
    return { take: { ...take, camera, exposure: { ...take.exposure }, air: { ...take.air } }, things: new Map(things.map(thing => [thing.name, thing])), song: first.song };
  };
  /** Where a place in the world is for a thing that stands somewhere, as long as that hasn't changed its size. */
  const inside = ({ at: { m } }: Thing, p: Vec3) => {
    const from = p.map((n, i) => n - m[12 + i]);
    return [0, 4, 8].map(i => from[0] * m[i] + from[1] * m[i + 1] + from[2] * m[i + 2]) as unknown as Vec3;
  };
  /** The corners of the box around a sculpture, and how much of it is left there: it's gone from 0 on, and whole from 1 on. */
  const corners = (name: string) => Array.from({ length: 8 }, (_, i) => PLACES[name].at.map((n, axis) => n + ((i >> axis) & 1) * PLACES[name].size) as unknown as Vec3);
  const left = ({ fade }: Thing, [x, y, z]: Vec3) => fade[0] * x + fade[1] * y + fade[2] * z + fade[3];
  /** Everything that decides how something looks, and where a few of its places are on the page. */
  const seen = ({ take }: ReturnType<typeof at>, thing: Thing) => {
    const { at: place, there, scattered, baked, front, behind, glow, pale, finer, haze, gap, room, outline, solid } = thing, dots = corners(thing.name).map(p => take.camera.project(...place.point(...p)));
    return [there, scattered, baked, front, behind, glow, pale, finer, haze, gap, room, outline, solid, ...dots.flatMap(({ x, y, far }) => (far > 0.5 ? [x, y, far] : []))];
  };

  test('is still an astronaut when it all begins', () => {
    const [before, after] = [begin - 1e-4, begin + 1e-4].map(t => at(t));
    for (const name of ['moon', 'moon.astronaut']) seen(after, after.things.get(name)!).forEach((n, i) => expect(n, `${name}: ${i}`).toBeCloseTo(seen(before, before.things.get(name)!)[i], 1));
    for (const what of ['exposure', 'air'] as const) for (const [k, n] of Object.entries(after.take[what])) expect(n, k).toBeCloseTo((before.take[what] as unknown as Record<string, number>)[k], 2);
    // Whoever sits at the desk is already there, but nobody can see it.
    expect([...after.things.keys()].filter(name => !before.things.has(name))).toEqual(WHO);
    for (const name of WHO) for (const p of corners(name)) expect(left(after.things.get(name)!, p)).toBeLessThan(0);
    expect(after.song!.lined).toBe(0);
  });

  test('makes music as soon as they have turned around', () => {
    const { things } = at(starts(desk) + 1e-4);
    expect([...things.keys()]).toEqual(WHO);
    for (const thing of things.values()) expect(thing.cut).toBe(false);
    // They sit in front of the screen now, exactly where they were sculpted, and only the head moves to the music.
    expect([...things.get('desk.producer')!.at.m].map(n => +n.toFixed(4) + 0)).toEqual([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    expect(things.get('desk.head')!.at.m[10]).toBeGreaterThan(0.9);
  });

  test('is never in two pieces, and never there twice', () => {
    for (let t = begin + 1e-3; t < starts(desk) - 0.46; t += 0.02) {
      const { things } = at(t), [astronaut, ...who] = ['moon.astronaut', ...WHO].map(name => things.get(name)!);
      // Wherever the suit ends, the other half of them begins: a place in the world belongs to one of the two.
      for (const own of corners('moon.astronaut')) {
        const p = astronaut.at.point(...own);
        for (const thing of who) expect(left(astronaut, own) + left(thing, inside(thing, p)), `after ${t} seconds`).toBeCloseTo(1, 1);
      }
      // What is cut off doesn't hide the other half either, and where the two don't fit together, it isn't empty behind.
      for (const thing of [astronaut, ...who]) {
        expect(thing.cut).toBe(true);
        expect(thing.inside).toBeGreaterThan(0);
      }
    }
  });

  // Otherwise a hole in the shape of a suit would stand there among the stars, and close all at once.
  test('can be looked through bit by bit while the suit falls apart', () => {
    const solid = Array.from({ length: 70 }, (_, i) => at(begin + 1e-4 + i / 60).things.get('moon.astronaut')?.solid ?? 0);
    expect(solid[0]).toBe(1);
    expect(solid[solid.length - 1]).toBe(0);
    for (const [i, now] of solid.slice(1).entries()) {
      expect(now).toBeLessThanOrEqual(solid[i]);
      expect(solid[i] - now).toBeLessThan(0.15);
    }
  });

  test('sees the studio wherever the song has been played, on every screen', () => {
    for (const half of [1.47, LAPTOP, 9.2]) {
      const frames = Array.from({ length: 140 }, (_, i) => at(starts(desk) - 0.8 + i / 60, everything, half)), play = frames.findIndex(({ things }) => things.has('desk')), done = frames.findIndex(({ song }) => !song);
      // First the stars are in line. Only then somebody presses play.
      expect(frames[play - 1].song!.lined).toBeGreaterThan(0.9);
      const line = ({ take, song }: (typeof frames)[number]) => take.camera.project(song!.played, SONG.at[1], SONG.at[2]).x, edge = Math.min(half, frames[0].take.reach);
      // The line comes from outside of the picture, and only leaves it on the other side.
      expect(line(frames[play])).toBeLessThan(-edge);
      expect(line(frames[done - 1])).toBeGreaterThan(edge);
      for (const { take, things, song } of frames.slice(play, done)) {
        const x = line({ take, song } as (typeof frames)[number]), room = things.get('desk')!, { eye } = take.camera;
        // On the page, the studio ends right at the line, no matter how far away something is.
        for (const far of [0.4, 0.8, 1.1]) {
          const p = [song!.played, SONG.at[1], SONG.at[2]].map((n, i) => eye[i] + (n - eye[i]) * far) as unknown as Vec3;
          expect(take.camera.project(...p).x).toBeCloseTo(x, 5);
          for (const thing of [room, things.get('desk.record')!, things.get('desk.cone')!]) expect(left(thing, inside(thing, p))).toBeCloseTo(0.5, 2);
          // It's cut along our line of sight, so there is no way to look into it. Everything would change once more when the line is gone.
          for (const { inside: light, name } of things.values()) if (!WHO.includes(name)) expect(light, name).toBe(0);
          expect(left(room, [p[0] - 0.3, p[1], p[2]])).toBeGreaterThan(1);
          expect(left(room, [p[0] + 0.3, p[1], p[2]])).toBeLessThan(0);
        }
      }
      expect([...frames[done].things.values()].filter(({ cut }) => cut)).toEqual([]);
    }
  });

  test('doesn’t turn into anybody as long as one of the two is on the way', () => {
    for (let t = INSIDE; t < LONG; t += 0.05) {
      for (const [missing, other] of [['moon', 'desk'], ['desk', 'moon']]) {
        for (const { take, things } of look(t, LAPTOP, all(missing))) {
          expect(things.filter(name => name.startsWith(missing))).toEqual([]);
          for (const thing of take.things()) if (thing.name.startsWith(other)) for (const p of corners(thing.name)) expect(left(thing, p), `${thing.name}, after ${t} seconds`).toBeGreaterThanOrEqual(1);
        }
      }
    }
  });

  // The stars know where the screen is, and the screen was sculpted.
  test('has a screen right where the stars line up', () => {
    const reel = film.reels.find(({ pieces }) => pieces.desk)!, { at: corner, size } = reel.pieces.desk, [x, y, z] = SONG.at, orange: Vec3[] = [];
    const { rows } = [...unpack(new Uint8Array(gunzipSync(readFileSync(`public/vishwaroop/${reel.files[0]}`))), reel, 0)].find(piece => piece?.name === 'desk')!, words = new Uint16Array(rows.buffer);
    for (let i = 0; i < rows.length; i += ROW) if (rows[i + 11] > 128) orange.push([0, 1, 2].map(axis => corner[axis] + (words[i / 2 + axis] / 65535) * size) as unknown as Vec3);
    // The second track is orange.
    const track = orange.filter(p => Math.abs(p[2] - z) < 0.02 && Math.abs(p[1] - y - SONG.track) < SONG.track / 2 && p[0] > x - 0.02), along = track.map(p => p[0]);
    expect(track.length).toBeGreaterThan(200);
    expect(track.reduce((sum, p) => sum + p[1], 0) / track.length).toBeCloseTo(y + SONG.track, 2);
    expect(Math.min(...along)).toBeCloseTo(x, 1);
    expect(Math.max(...along)).toBeCloseTo(x + SONG.bars * SONG.bar, 1);
  });
});

describe('whatever turns', () => {
  /** Two sculptures at a moment of the story, wherever both of them are in the picture. */
  const together = (t: number, ...names: readonly string[]) => look(t).map(({ take }) => names.map(name => [...take.things()].find(thing => thing.name === name)?.at)).filter(places => places.every(at => at));
  const apart = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const family = ['kid', 'mum', 'dad', 'gran'].map(who => `parlour.${who}`);

  // The file of a sculpture knows where that is. If it moves when somebody works on it again, the code has to move with it.
  test.each([
    ['vishnu.head', 'vishnu'], ['vishnu.discus', 'vishnu'], ['atelier.arm', 'atelier.painter'], ['atelier.vase', 'atelier'],
    ['desk.head', 'desk.producer'], ['desk.record', 'desk'], ...family.map(who => [`${who}.head`, who]),
  ])('%s turns around its own joint', (name, on) => {
    const joint = film.reels.flatMap(reel => reel.pieces[name]?.pivot ?? []) as unknown as Vec3;
    expect(joint).toHaveLength(3);
    let seen = 0;
    for (const t of moments) {
      for (const [one, other] of together(t, name, on)) {
        // They breathe and laugh, so it's not a matter of millimetres.
        expect(apart(one!.point(...joint), other!.point(...joint)), `after ${t} seconds`).toBeLessThan(0.01);
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(20);
  });

  describe('his discus', () => {
    const reel = film.reels.find(({ pieces }) => pieces['vishnu.discus'])!, { at: corner, size, pivot } = reel.pieces['vishnu.discus'], hub = pivot as unknown as Vec3;
    const wheel = [...unpack(new Uint8Array(gunzipSync(readFileSync(`public/vishwaroop/${reel.files[0]}`))), reel, 0)].find(piece => piece?.name === 'vishnu.discus')!;
    const from = (p: Vec3, q = hub): Vec3 => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
    /** Where its dots are, or the corners of its hull. There are so many numbers in a row, and the first three are a place. */
    const places = (numbers: Uint16Array, row: number) => Array.from({ length: numbers.length / row }, (_, i) => [0, 1, 2].map(axis => corner[axis] + (numbers[i * row + axis] / 65535) * size) as unknown as Vec3);

    test('spins on his finger, and doesn’t wobble', () => {
      const corners = places(wheel.hull!.corners, 4), along = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      // The plane that fits best through all of it says which way the wheel looks.
      const sum = (a: 0 | 1 | 2, b: 0 | 1 | 2) => corners.reduce((total, p) => total + from(p)[a] * from(p)[b], 0), [xx, xy, yy, xz, yz] = [sum(0, 0), sum(0, 1), sum(1, 1), sum(0, 2), sum(1, 2)];
      const axis = unit([yz * xy - xz * yy, xz * xy - yz * xx, xx * yy - xy * xy]), turned = new Set<string>();
      for (const t of moments.filter(moment => moment < begins('heads'))) {
        const [[body, discus]] = together(t, 'vishnu', 'vishnu.discus'), middle = body!.point(...hub), out = unit(from(body!.point(hub[0] + axis[0], hub[1] + axis[1], hub[2] + axis[2]), middle));
        for (const p of corners) {
          const now = from(discus!.point(...p), middle), was = from(p);
          // Every corner goes around in a circle: it stays as far from the hub as it was, and in the same plane.
          expect(Math.hypot(...now) / body!.size, `after ${t} seconds`).toBeCloseTo(Math.hypot(...was), 2);
          expect(along(now, out) / body!.size, `after ${t} seconds`).toBeCloseTo(along(was, axis), 2);
        }
        turned.add(discus!.point(...corners[0]).map(n => n.toFixed(3)).join());
      }
      expect(turned.size).toBeGreaterThan(50);
    });

    // The shadow of his finger would go around with it.
    test('looks the same all around', () => {
      const PARTS = 8, dots = Array.from({ length: PARTS }, () => ({ light: 0, open: 0, many: 0 }));
      places(new Uint16Array(wheel.rows.buffer), ROW / 2).forEach((p, i) => {
        const [x, y] = from(p), part = dots[Math.floor((Math.atan2(y, x) / (2 * Math.PI) + 1) * PARTS) % PARTS];
        part.light += wheel.rows[i * ROW + 10] / 255;
        part.open += wheel.rows[i * ROW + 14] / 255;
        part.many++;
      });
      for (const [what, most] of [['light', 0.02], ['open', 0.04]] as const) {
        const parts = dots.map(part => part[what] / part.many);
        expect(Math.max(...parts) - Math.min(...parts), what).toBeLessThan(most);
      }
    });

    test('stays whole beside the title, and makes room for words when it’s anywhere else', () => {
      const room = (t: number) => [...look(t)[0].take.things()].find(({ name }) => name === 'vishnu.discus')!.room;
      for (const t of [0, 2, begins('heads') - 1e-3, LONG - 1e-3]) expect(room(t), `after ${t} seconds`).toBeCloseTo(0, 2);
      expect(room(begins('fall') + 0.3)).toBe(1);
    });
  });
});

describe('inside of him', () => {
  /** How far a place on the page is from the edge of a window, as in film/shaders.ts. It's below 0 inside. */
  const beyond = (x: number, y: number, { x: left, y: up, w, h, corner }: Take['iris']) => {
    const [a, b] = [Math.abs(x - left) - w + corner, Math.abs(y - up) - h + corner];
    return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - corner;
  };
  /** However wide the window is, a scene ends here. */
  const WIDE = 6.9, [{ take: { reach } }] = look(INSIDE + 0.3, WIDE);
  const corners = [[-reach, 1.75], [reach, 1.75], [-reach, -1.25], [reach, -1.25]];

  /** Where the camera is, and what it sees. Without anything in the picture, that makes no difference. */
  const view = (t: number, i: number) => { const { take: { camera: { eye, look: matrix, lens, shift } }, things } = look(t, WIDE)[i]; return { things, places: things.length ? [...eye, ...matrix, lens, ...shift] : [] }; };

  // Some of them turn into the next one without any of this (see above).
  test.each(SCENES.slice(1).map((scene, i) => [scene.note, i + 1] as const).filter(([, i]) => !SCENES[i].from))('nothing jumps when this begins: %s', (_, i) => {
    // The one before it either has a window to it, or turns out to be a picture in it.
    const { picture, early = 0 } = SCENES[i], now = starts(i) - early;
    const { iris } = look(picture ? now + 1e-4 : now - 1e-4, WIDE)[picture ? 0 : 1].take;
    // At that moment, the hole between them is as large as all we can see.
    for (const [x, y] of corners) expect(beyond(x, y, iris), `${x}, ${y}`).toBeLessThan(0.02);
    // And whoever goes on being there doesn't notice.
    const [before, after] = picture ? [view(now - 1e-4, 0), view(now + 1e-4, 0)] : [view(now - 1e-4, 1), view(now + 1e-4, 0)];
    expect(after.things).toEqual(before.things);
    after.places.forEach((n, k) => expect(n).toBeCloseTo(before.places[k], 1));
  });

  const few = film.reels.slice(0, film.few).flatMap(reel => Object.keys(reel.pieces));
  describe.each<[string, Has, number]>([
    ['everybody is there', everything, 5],
    ['the earth is still on its way', all('earth'), 5],
    ['the moon is still on its way', all('moon'), 5],
    ['the music is still on its way', all('desk'), 5],
    ['only the first few files come', name => few.includes(name), 2],
  ])('when %s', (_, has, windows) => {
    const long = lasts(ALL.filter(i => (SCENES[i].needs ?? []).every(has))), frames = (from: number) => Array.from({ length: Math.floor((long - from) * 60) }, (_, i) => from + i / 60);

    // Or whatever is behind it would come out of nowhere.
    test('every window begins as a point', () => {
      const irises = frames(INSIDE).map(t => ({ ...look(t, LAPTOP, has)[0].take.iris })), opening = irises.filter(({ side }, i) => side < 0 && irises[i - 1]?.side >= 0);
      expect(opening).toHaveLength(windows);
      for (const { w, h } of opening) expect(Math.max(w, h)).toBeLessThan(0.05);
    });

    test('the dots behind everybody turn into something else one by one', () => {
      let last = new Map<string, number>();
      for (const t of frames(begins('fall'))) {
        const { first, second, share } = backdrop(t, LAPTOP, has), now = new Map<string, number>();
        const add = (kind: string, much: number) => { if (kind !== 'none' && much > 0.01) now.set(kind, (now.get(kind) ?? 0) + much); };
        for (const [{ kind, strength = 1, dawn }, part] of [[first, 1 - share], [second, share]] as const) {
          // So much of a black hole is already stars.
          const stars = dawn ? Math.min(dawn.disc, dawn.ring, dawn.shadow) : 0;
          add(kind, part * strength * (1 - stars));
          add('stars', part * strength * stars);
        }
        // If there weren't any, all of them can be behind the next window as soon as it opens.
        if (last.size && now.size) for (const kind of new Set([...last.keys(), ...now.keys()])) expect(Math.abs((now.get(kind) ?? 0) - (last.get(kind) ?? 0)), `${kind}, after ${t} seconds`).toBeLessThan(0.2);
        last = now;
      }
    });
  });
});

test('whatever is outside of a window has dissolved before the next window opens', () => {
  const studio = SCENES.findIndex(({ late }) => late);
  const outside = (t: number) => { const [{ take }] = look(starts(studio) + t); return [...take.things()].map(({ haze }) => haze); };
  expect(outside(0)).toEqual([0, 0]);
  outside(SCENES[studio].late! - 1e-3).forEach(haze => expect(haze).toBeCloseTo(1, 3));
});

test('what is on television stays clear until the camera has turned away', () => {
  const next = SCENES.findIndex(({ early, late }) => early && !late);
  for (const before of [SCENES[next].early! - 1e-3, 0.4, 0.15, 1e-3]) {
    const [{ take }] = look(starts(next) - before);
    expect(Math.max(...[...take.things()].map(({ haze }) => haze)), `${before} seconds before`).toBe(0);
  }
});

test('the canvas has room for all of the picture', () => {
  const css = readFileSync('src/site/site.css', 'utf8'), rule = css.slice(css.indexOf("[data-figure='vishwaroop'] canvas"));
  const room = (name: string) => Number(rule.match(new RegExp(`--${name}: ([\\d.]+)%`))![1]) / 100;
  expect(room('above')).toBeGreaterThanOrEqual(film.beyond[0]);
  expect(room('below')).toBeGreaterThanOrEqual(film.beyond[1]);
});

// If they depended on the time, the shader would also have to know where they were a frame ago (see `ONCE` in shaders.ts).
test('the dots behind everybody only depend on the numbers they get for every frame', () => {
  const code = figureFor('vishwaroop').glsl.replace(/\/\/.*$/gm, ''), [, place] = code.split('Mark place(float t)');
  expect(code).toContain('#define ONCE');
  expect(code.match(/\b(u_time|u_dt|u_lived?|lived?|past|row|number)\b/g)).toBeNull();
  expect(place.match(/\bt\b/g)).toBeNull();
});
