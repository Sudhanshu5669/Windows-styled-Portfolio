import { beforeEach, describe, expect, test } from 'vitest';
import { profile } from '../src/config/profile';
import type { Figure, Moment } from '../src/plate/figure';
import { figureFor } from '../src/plate/figures';
import { HAND, LIT, PLAIN, SHADED, SPARE } from '../src/plate/figures/desk/parts';
import { Frame, numbers } from '../src/plate/figures/desk/pieces';
import { ARRIVED } from '../src/plate/figures/desk/thing';
import { ALWAYS, MOST } from '../src/plate/figures/projects/cluster';
import { tip } from '../src/plate/figures/projects/form';
import { LESSONS } from '../src/plate/figures/projects/lesson';
import { DRAWN, shapeOf } from '../src/plate/figures/projects/names';
import { BAR, CHALK, FLESH, GLOW, HALO, INK, LAMP, SKIN } from '../src/plate/figures/projects/parts';
import { hold, SHAPES } from '../src/plate/figures/projects/shapes';
import { slugOf } from '../src/projects/slug';
import { dotsOf, seenAt, seenFrom, WINDOWS } from './dots';

const margins = figureFor('projects');
const CLAIMS = 0, VOICEBOT = 1, APPLIER = 2;

const show = (moment: Partial<Moment>) => {
  margins.live!({ still: false, pointer: null, scrolled: 0, half: 1.6, column: 0.8, project: seenFrom(), ...moment } as Moment, new Float32Array(4));
};
let time = 100;
/** Lets some time go by, and looks at every picture. */
const watch = (seconds: number, look = () => {}, moment: Partial<Moment> = {}) => {
  for (const end = time + seconds; time < end; time += 1 / 60) {
    show({ time, since: time, dt: 1 / 60, ...moment });
    look();
  }
};
/** The four numbers that a piece has besides its place. */
const looksOf = (row: number) => numbers.subarray(row * 4 + 12, row * 4 + 16);

/** Dots that go wherever their piece goes. */
const STIFF = [PLAIN, LIT, SHADED, LAMP, BAR, FLESH, SKIN, INK, CHALK, GLOW, HALO];

beforeEach(() => hold(-1));

test('every shape belongs to a project', () => {
  const slugs = profile.projects.map(project => slugOf(project.name));
  expect(DRAWN.filter(slug => !slugs.includes(slug))).toEqual([]);
  expect(SHAPES).toHaveLength(DRAWN.length);
  expect(DRAWN.map(shapeOf)).toEqual(SHAPES.map((_, i) => i));
  // A project without one is fine too. Pointing at it does nothing.
  expect(shapeOf('something-new')).toBeUndefined();
});

// A drawing that runs out of dots leaves things out without a word.
test.each([16000, 12000])('every shape has its dots, with %i of them', dots => {
  for (const figure of [margins, ...SHAPES.map((_, i) => figureFor('cave', i))]) {
    expect(dotsOf(figure, dots).some(({ part }) => part === SPARE)).toBe(true);
  }
});

test('no shadow needs more numbers than the engine takes', () => {
  for (const { data } of SHAPES) expect(data?.length ?? 0).toBeLessThanOrEqual(80);
});

describe('in the margins', () => {
  const dots = dotsOf(margins).filter(({ part, a }) => STIFF.includes(part) && !(part === HALO && a > 0.8)); // that far out, the light is too faint to see
  const shapeAt = (row: number) => SHAPES.findIndex(({ rows: [from, to] }) => row >= from && row < to);

  test.each(WINDOWS)('nothing touches the text, the edge or another shape in a window of %i by %i', (wide, high) => {
    // Half the window's height is 1, and the column of text is 720 pixels wide.
    const half = wide / high, column = 720 / high;
    let near = Infinity, far = 0;
    for (const held of [-1, ...SHAPES.keys()]) {
      hold(held);
      watch(1.5, undefined, { half, column });
      for (let i = 0; i < 12; i++) {
        watch(0.37, undefined, { half, column });
        const lows = SHAPES.map(() => Infinity), highs = SHAPES.map(() => -Infinity);
        for (const { x, y, z, row } of dots) {
          const shown = looksOf(row)[0], shape = shapeAt(row);
          if (shown < 0.02) continue;
          const place = new Frame(numbers.subarray(row * 4, row * 4 + 12)).find(x, y, z), seen = seenAt(place);
          near = Math.min(near, seen);
          // A finished form flies off to the side, and has faded by the time it gets there.
          if (shown < 0.9) continue;
          far = Math.max(far, seen);
          lows[shape] = Math.min(lows[shape], place[1]);
          highs[shape] = Math.max(highs[shape], place[1]);
        }
        // From top to bottom, on the left and on the right.
        for (const [above, below] of [[0, 3], [1, 2], [2, 4]]) expect(lows[above], `${DRAWN[above]} and ${DRAWN[below]}`).toBeGreaterThan(highs[below]);
      }
    }
    // In pixels. The last 28 of them are where dots fade out.
    expect(((near - column) * high) / 2).toBeGreaterThan(5);
    expect(((half - far) * high) / 2).toBeGreaterThan(25);
  });

  // Whatever jumps is put in its new place at once. While the dots are on their way that is somewhere else on the page.
  test('nothing jumps before every dot has arrived, even if somebody points at it', () => {
    const rows = [...new Set(dots.map(({ row }) => row))];
    for (const held of [-1, ...SHAPES.keys()]) {
      hold(held);
      let last: number[][] | null = null;
      for (let since = 0; since < ARRIVED - 0.05; since += 1 / 60) {
        show({ time: time + since, since, dt: 1 / 60, scrolled: since * 2 });
        const now = rows.map(row => new Frame(numbers.subarray(row * 4, row * 4 + 12)).find(0, 0, 0));
        now.forEach(([x, y, z], i) => {
          const [px, py, pz] = last?.[i] ?? [x, y, z];
          expect(Math.hypot(x - px, y - py, z - pz)).toBeLessThan(0.1);
        });
        last = now.map(place => [...place]);
      }
    }
  });
});

describe('in the cave', () => {
  test('only the shape is different from one project to the next, so nothing else has to move', () => {
    const [first, ...others] = SHAPES.map((_, i) => dotsOf(figureFor('cave', i)));
    // The wall and the prisoners count on from the parts of the shapes.
    const same = [...first.entries()].filter(([, { part }]) => part >= 40);
    expect(same.length).toBeGreaterThan(12000);
    for (const other of others) {
      expect(other.filter(({ part }) => part >= 40)).toHaveLength(same.length);
      expect(same.filter(([i, dot]) => JSON.stringify(other[i]) !== JSON.stringify(dot))).toEqual([]);
    }
  });

  // There it's as wide as the screen, and half of that is 1.24, however large the phone is.
  test.each(DRAWN.map((name, i) => [name, i] as const))('%s keeps clear of the edge of a phone', (_, index) => {
    const figure = figureFor('cave', index), { yaw, pitch, at } = figure.camera, project = seenFrom(yaw, pitch, at), half = 1.24;
    const dots = dotsOf(figure).filter(({ part, a }) => part === HAND || (STIFF.includes(part) && !(part === HALO && a > 0.8)));
    let far = 0;
    for (let i = 0; i < 60; i++, time += 0.29) {
      figure.live!({ time, since: time, dt: 0.29, still: false, beside: false, pointer: null, scrolled: 0, top: Infinity, half, column: 1, project } as Moment, new Float32Array(4));
      for (const { x, y, z, part, row } of dots) {
        // A finished form flies off to the side, and has faded by the time it gets there.
        if (part !== HAND && looksOf(row)[0] < 0.9) continue;
        const [px, py, pz] = numbers.subarray(row * 4 + 8, row * 4 + 11);
        const place = part === HAND ? [px + Math.hypot(x, y) * numbers[row * 4 + 3], py, pz] as const : new Frame(numbers.subarray(row * 4, row * 4 + 12)).find(x, y, z);
        far = Math.max(far, project(...place).x);
      }
    }
    // 16 pixels on a phone that is 390 wide.
    expect(half - far).toBeGreaterThan(0.1);
    expect(far).toBeGreaterThan(0.5);
  });

  // The box of the cave starts 150 pixels down the page and is 448 high. Below it is the caption, and the menu ends at 88.
  describe('with the page scrolled', () => {
    const { camera, beside } = figureFor('cave'), { fit, shift, yaw, pitch, at } = { shift: [0, 0], ...camera, ...beside };
    const unit = 224 / fit[1], middle = 150 + 224 + shift[1] * unit, project = seenFrom(yaw, pitch, at), out = new Float32Array(4);
    const scrollTo = (figure: Figure, scrolled: number) => {
      for (let i = 0; i < 60; i++, time += 1 / 30) {
        figure.live!({
          time, since: time, dt: 1 / 30, still: false, beside: true, pointer: null, scrolled: scrolled / unit, top: (middle - scrolled - 88) / unit, half: 720 / unit, column: 360 / unit, project,
        } as Moment, out);
      }
    };

    // Beyond 284 the dots are in the margins, because less than 70% of the box is left.
    test.each(DRAWN.map((name, i) => [name, i] as const))('you still see %s when you point at it', (_, index) => {
      const figure = figureFor('cave', index), dots = dotsOf(figure).filter(({ part }) => STIFF.includes(part) && part !== HALO);
      hold(index);
      for (const scrolled of [0, 70, 140, 210, 284, 100, 0]) {
        scrollTo(figure, scrolled);
        const heights = dots.filter(({ row }) => looksOf(row)[0] >= 0.9).map(({ x, y, z, row }) => {
          return middle - scrolled - project(...new Frame(numbers.subarray(row * 4, row * 4 + 12)).find(x, y, z)).y * unit;
        });
        // The pen may stick out for a moment, on its way to the next form.
        const seen = heights.filter(height => height > 70 && height < 150 + 448 - scrolled - 12);
        expect(seen.length / heights.length, `after ${scrolled} pixels`).toBeGreaterThan(0.95);
      }
      expect(out[3]).toBe(0);
    });

    test('its shape scrolls away with everything else while nobody points at it', () => {
      scrollTo(figureFor('cave'), 284);
      expect(out[3]).toBe(0);
    });
  });
});

describe('what the shapes do', () => {
  const dots = dotsOf(margins);
  const rowsOf = (kind: number) => [...new Set(dots.filter(({ part }) => part === kind).map(({ row }) => row))].sort((a, b) => a - b);

  test('Claims Automation gets more workers while somebody points at it', () => {
    const workers = rowsOf(BAR), here = () => workers.filter(row => looksOf(row)[0]);
    expect(workers).toHaveLength(MOST);
    watch(3);
    expect(here()).toHaveLength(ALWAYS);
    hold(CLAIMS);
    watch(3);
    expect(here()).toHaveLength(MOST);
    // They're numbered from left to right.
    const places = workers.map(row => numbers[row * 4 + 3]);
    expect(places).toEqual(places.toSorted((a, b) => a - b));
    hold(-1);
    watch(3);
    expect(here()).toHaveLength(ALWAYS);
  });

  // The head has an outline, and a face on the side that you see. Turned too far, the face would stick out in front.
  describe('Voicebot Pipeline: you see the head from its side', () => {
    const { camera, beside } = figureFor('cave', VOICEBOT);
    const { yaw, pitch, at } = { ...camera, ...beside };
    // The pointer makes the camera lean by up to 0.126 to either side.
    test.each([
      ['in the margins', margins, seenFrom()], ['with the pointer on the left', margins, seenFrom(0.126)], ['with the pointer on the right', margins, seenFrom(-0.126)],
      ['in the cave', figureFor('cave', VOICEBOT), seenFrom(yaw, pitch, at)], ['in the cave, with the pointer on the left', figureFor('cave', VOICEBOT), seenFrom(yaw + 0.126, pitch, at)],
    ])('%s', (_, figure, project) => {
      const head = dotsOf(figure).filter(({ part }) => part === FLESH || part === SKIN), [{ row }] = head;
      for (let i = 0; i < 40; i++, time += 0.43) {
        figure.live!({ time, since: time, dt: 0.43, still: false, beside: true, pointer: null, scrolled: 0, top: Infinity, half: 1.6, column: 0.8, project } as Moment, new Float32Array(4));
        const frame = new Frame(numbers.subarray(row * 4, row * 4 + 12)), size = Math.hypot(frame.m[0], frame.m[4], frame.m[8]);
        const seen = head.map(({ x, y, z }) => ({ ...project(...frame.find(x, y, z)), outline: z < 0.002 }));
        // The face is on the right, so in every strip the outline is what's furthest to the right.
        const strip = (y: number) => Math.floor(y / (0.012 * size)), front = new Map<number, number>();
        for (const { x, y, outline } of seen) if (outline) front.set(strip(y), Math.max(front.get(strip(y)) ?? -Infinity, x));
        const out = seen.map(({ x, y, outline }) => (outline ? 0 : x - Math.max(...[-1, 0, 1].map(k => front.get(strip(y) + k) ?? -Infinity)))).filter(Number.isFinite);
        expect(Math.max(...out) / size).toBeLessThan(0.002);
      }
    });
  });

  test('Applier-2 writes exactly where its pen is, from the first line to the signature', () => {
    const ink = dots.filter(({ part }) => part === INK);
    expect(ink.length).toBeGreaterThan(300);
    for (const { x, y, a } of ink) {
      const [px, py, up] = tip(a);
      expect(Math.hypot(x - px, y - py)).toBeLessThan(0.002);
      expect(up).toBeLessThan(0.005);
    }
  });

  test('Applier-2 fills in forms faster and faster while somebody points at it', () => {
    const [row] = rowsOf(INK);
    const forms = (seconds: number) => {
      let done = 0, last = looksOf(row)[1];
      watch(seconds, () => {
        const written = looksOf(row)[1];
        if (written < last) done++;
        last = written;
      });
      return done;
    };
    expect(forms(10)).toBeLessThanOrEqual(2);
    hold(APPLIER);
    const first = forms(2);
    forms(3);
    expect(forms(2)).toBeGreaterThan(first);
    hold(-1);
    forms(2);
    expect(forms(10)).toBeLessThanOrEqual(2);
  });

  // As with the monitor, none of it is made up.
  test('devstory: what Claude teaches is true, and fits on the blackboard', () => {
    const [[sum, not], why, [, exercise, answer]] = LESSONS;
    const add = (words: string) => words.split(' + ').map(Number).reduce((a, b) => a + b);
    expect(not).toBe('is not 0.3');
    expect(add(sum)).not.toBe(0.3);
    expect(answer).toBe(`is ${add(exercise)}. why?`);
    // A tenth has an end in binary if 10 divides a power of two. Their last digits go round in a circle: 2, 4, 8, 6.
    expect(why.join(' ')).toBe('why? 0.1 has no end in binary');
    expect(new Set(Array.from({ length: 52 }, (_, i) => 2 ** (i + 1) % 10))).toEqual(new Set([2, 4, 8, 6]));

    const chalk = dots.filter(({ part }) => part === CHALK);
    // The frame around it is 0.424 wide and 0.259 high.
    expect(Math.max(...chalk.map(({ x }) => Math.abs(x)))).toBeLessThan(0.424 / 2 - 0.005);
    expect(Math.max(...chalk.map(({ y }) => Math.abs(y)))).toBeLessThan(0.259 / 2 - 0.005);
  });
});
