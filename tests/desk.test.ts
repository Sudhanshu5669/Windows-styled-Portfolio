import { describe, expect, test } from 'vitest';
import type { Moment } from '../src/plate/figure';
import { figureFor } from '../src/plate/figures';
import { TALKS, WHO } from '../src/plate/figures/desk/agents';
import { BOOK } from '../src/plate/figures/desk/book';
import { KEYS, SCRIPT } from '../src/plate/figures/desk/keyboard';
import { sum, SUMS, think } from '../src/plate/figures/desk/network';
import { BUBBLE, HAND, LIT, PLAIN, SHADED, SPARE } from '../src/plate/figures/desk/parts';
import { Frame, numbers } from '../src/plate/figures/desk/pieces';
import { RANGE, Stipple, STRIDE } from '../src/plate/stipple';
import { marginOf, SCENES } from '../src/site/scenes';

const desk = figureFor('desk');

function layOut(dots = 16000) {
  const s = new Stipple(dots, 7);
  desk.build(s);
  const view = new DataView(s.finish());
  return Array.from({ length: dots }, (_, i) => {
    const at = i * STRIDE, place = (n: number) => (view.getInt16(at + n, true) / 32767) * RANGE;
    const part = view.getUint8(at + 12), row = view.getUint8(at + 15);
    return { x: place(0), y: place(2), z: place(4), a: place(6) / RANGE, part, row };
  });
}

// A drawing that runs out of dots leaves things out without a word.
test.each([16000, 12000])('everything in the margins has its dots, with %i of them', dots => {
  expect(layOut(dots).some(({ part }) => part === SPARE)).toBe(true);
});

test('the margins have no more numbers than every graphics card can take', () => {
  expect(numbers.byteLength).toBeLessThanOrEqual(16384);
});

const show = (moment: Partial<Moment>) => {
  desk.live!({ still: false, pointer: null, scrolled: 0, half: 1.6, column: 0.8, ...moment } as Moment, new Float32Array(4));
};
const windows = [[1120, 800], [1280, 720], [1280, 800], [1440, 900], [1920, 1080], [2560, 1300]];

test.each(windows)('nothing touches the text or the edge of a window of %i by %i', (wide, high) => {
  // Half the window's height is 1, and the column of text is 720 pixels wide.
  const half = wide / high, column = 720 / high, dots = layOut();
  let near = Infinity, far = 0;
  for (let time = 0; time < 60; time += 0.41) {
    show({ time, since: time, dt: 0.41, half, column });
    for (const { x, y, z, a, part, row } of dots) {
      const at = row * 4;
      let place: readonly number[];
      if (part === PLAIN || part === LIT || part === SHADED || part === BUBBLE) {
        const [show, , , more] = numbers.subarray(at + 12, at + 16);
        if (!show) continue;
        place = new Frame(numbers.subarray(at, at + 12)).find(part === BUBBLE ? x + a * more : x, y, z);
      } else if (part === HAND) {
        const size = numbers[at + 3], [px, py, pz] = numbers.subarray(at + 8, at + 11);
        place = [px + Math.hypot(x, y) * size * Math.sign(px), py, pz];
      } else continue;
      // The eye is 4.2 away from the page.
      const seen = Math.abs(place[0]) * (4.2 / (4.2 - place[2]));
      near = Math.min(near, seen);
      far = Math.max(far, seen);
    }
  }
  // In pixels. The last 28 of them are where dots fade out.
  expect(((near - column) * high) / 2).toBeGreaterThan(5);
  expect(((half - far) * high) / 2).toBeGreaterThan(27);
});

// Whatever jumps is put in its new place at once. While the dots are on their way that is somewhere else on the page.
test('nothing jumps before every dot has arrived', () => {
  const stiff = layOut().filter(({ part }) => [PLAIN, LIT, SHADED, BUBBLE].includes(part));
  const rows = [...new Set(stiff.map(({ row }) => row))];
  const look = () => ({
    places: rows.map(row => new Frame(numbers.slice(row * 4, row * 4 + 12)).find(0, 0, 0)),
    page: numbers[BOOK.turning * 4],
  });
  for (let start = 0; start < 60; start += 2.7) {
    let last: ReturnType<typeof look> | null = null;
    for (let since = 0; since < 1.8; since += 1 / 60) {
      show({ time: start + since, since, dt: 1 / 60, scrolled: start + since * 2 });
      const now = look();
      now.places.forEach(([x, y, z], i) => {
        const [px, py, pz] = last?.places[i] ?? [x, y, z];
        expect(Math.hypot(x - px, y - py, z - pz)).toBeLessThan(0.2);
      });
      expect(Math.abs(now.page - (last?.page ?? now.page))).toBeLessThan(0.5);
      last = now;
    }
  }
});

// Or you would see what the last one said in the bubble of the next.
test('a bubble has faded before the next one opens', () => {
  const { row } = layOut().find(({ part }) => part === BUBBLE)!, at = row * 4;
  let quiet = 0, place = NaN, moves = 0;
  for (let since = 0; since < 40; since += 1 / 60) {
    show({ time: since, since, dt: 1 / 60 });
    if (Math.abs(numbers[at + 3] - place) > 0.05) {
      expect(quiet, `at ${since.toFixed(1)}`).toBeGreaterThan(0.3);
      moves++;
    }
    place = numbers[at + 3];
    quiet = numbers[at + 12] ? 0 : quiet + 1 / 60;
  }
  expect(moves).toBeGreaterThan(5);
});

test('the solids stay on the projects page, and everyone else gets the desk', () => {
  expect(Object.keys(SCENES).filter(path => marginOf(path) === 'elements')).toEqual(['/projects']);
});

test('all three agents have something to say in every conversation', () => {
  for (const talk of TALKS) expect(talk.map(([who]) => who).sort()).toEqual([...WHO.keys()]);
});

// As with the monitor, none of it is made up.
describe('what stands in the margins is true', () => {
  test('the network knows how many of its three numbers are 1', () => {
    expect(new Set(SUMS.map(String)).size).toBe(8);
    for (const input of SUMS) {
      const said = think(input);
      expect(sum(said), String(input)).toBe(input[0] + input[1] + input[2]);
      // And it's sure of it.
      for (const answer of said[3]) expect(Math.abs(answer - Math.round(answer))).toBeLessThan(0.05);
    }
  });

  test('the keyboard types what you can read, with the right keys', () => {
    const shifted: Record<string, string> = { 1: '!', '/': '?' }, lines = new Set<string>();
    let typed = '', shift = false;
    for (const { key, at } of SCRIPT.presses) {
      const { name } = KEYS[key];
      if (name === 'back') typed = typed.slice(0, -1);
      else if (name !== 'shift') typed += name === 'space' ? ' ' : shift ? shifted[name] : name;
      shift = name === 'shift';

      const line = [...typed].map(() => ' ');
      for (const { slot, character, from, to } of SCRIPT.cells) if (from <= at && at < to) line[slot] = character;
      expect(line.join('')).toBe(typed);
      lines.add(typed);
    }
    expect(typed).toBe('');
    expect([...lines]).toEqual(expect.arrayContaining(['it works!', 'it works?', 'hello world']));
  });

  test('the keys lie next to each other, in rows of the same width', () => {
    const rows = Map.groupBy(KEYS, ({ y }) => y), ends = new Set<string>();
    expect(rows.size).toBe(5);
    for (const row of rows.values()) {
      row.slice(1).forEach(({ x, wide }, i) => expect(x - wide / 2).toBeCloseTo(row[i].x + row[i].wide / 2, 6));
      ends.add([row[0].x - row[0].wide / 2, row.at(-1)!.x + row.at(-1)!.wide / 2].map(x => x.toFixed(6)).join());
    }
    expect(ends.size).toBe(1);
  });
});
