import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { figureFor, fetchFigure } from '../src/plate/figures';
import { DRAWN, layMiddle, laySides, need, SEATS, sketchOf, WIDEST } from '../src/plate/figures/monkeys/crowd';
import { LETTER, PAGE, TEXT } from '../src/plate/figures/monkeys/parts';
import { ASIDE, ROWS, sizeOf, SPACING, YAW } from '../src/plate/figures/monkeys/space';
import { FOUND, FURTHER, LOOP, NUMBERS, ONLY_S, STILL, tell, TYPING, walked } from '../src/plate/figures/monkeys/story';
import { COLUMNS, DOTS, LETTERS, LINES, MOST, NOVELS, packPages, packTypes, PAGES, SENTENCE, TYPES, WORD } from '../src/plate/figures/monkeys/texts';
import { COVERS, SHEET, TYPED } from '../src/plate/figures/monkeys/typewriter';
import { FULL_SIZE, outwards, Stipple, STRIDE } from '../src/plate/stipple';

await fetchFigure('monkeys');
const { sides, joints } = figureFor('monkeys');

/** What the shader is told at this moment. */
function at(time: number): number[] {
  const out = new Float32Array(NUMBERS * 4);
  tell(out, { time, clock: time, pointer: { x: 0, y: 0 }, near: 0 });
  return [...out];
}
const steps = (from: number, to: number, count = 400) => Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);

describe('what the monkeys type', () => {
  test('a word, then the sentence that it is in, and then the novel that begins with that', () => {
    expect(SENTENCE).toContain(WORD);
    expect(NOVELS[0].slice(3).join(' ').toLowerCase().replace(',', '')).toContain(SENTENCE);
    // There are 26 letters on their typewriters, and a space bar.
    expect(WORD).toMatch(/^[a-z]+$/);
    expect(SENTENCE).toMatch(/^[a-z ]+$/);
  });

  test.each(NOVELS.map(lines => [lines.join(' '), lines]))('fits on a page: %s', (_, lines) => {
    expect(lines.length).toBeLessThanOrEqual(LINES);
    expect(Math.max(...lines.map(line => line.length))).toBeLessThanOrEqual(COLUMNS);
    expect(lines.join('').replaceAll(' ', '').length).toBeLessThanOrEqual(LETTERS);
  });

  /** Reads the texts back, the way the shader does. */
  function read() {
    const types = packTypes(), pages = packPages();
    const dots = TYPES.map((_, i) => Array.from({ length: DOTS }, (_, k) => (types[i * 4 + Math.floor(k / 5)] >>> (6 * (k % 5))) & 63).filter(spot => spot < 40));
    return PAGES.map((_, page) => Array.from({ length: LETTERS }, (_, i) => (pages[(page * LETTERS) / 2 + (i >> 1)] >>> (16 * (i % 2))) & 65535)
      .map(one => (one === 65535 ? null : { character: TYPES[one & 127], column: (one >> 7) & 31, line: one >> 12, dots: dots[one & 127] })));
  }

  test('gets to the graphics card in one piece', () => {
    read().forEach((letters, page) => {
      const lines = PAGES[page].map(line => [...line].map(() => ' '));
      for (const letter of letters) if (letter) lines[letter.line][letter.column] = letter.character;
      expect(lines.map(line => line.join(''))).toEqual([...PAGES[page]]);
    });
  });

  test('has a dot for each dot of its letters', () => {
    expect(TYPES.slice(0, 26).join('')).toBe('abcdefghijklmnopqrstuvwxyz');
    for (const letters of read()) {
      letters.forEach((letter, i) => { if (letter && i < MOST.length) expect(letter.dots.length, letter.character).toBeGreaterThan(0); });
    }
    read().slice(0, NOVELS.length).forEach(letters => letters.forEach((letter, i) => expect(letter?.dots.length ?? 0).toBeLessThanOrEqual(MOST[i])));
    const front = sketchOf(0, 1), of = (part: number) => front.filter(dot => dot.part === part);
    expect(of(TEXT)).toHaveLength(MOST.reduce((sum, dots) => sum + dots));
    // Three of these are in the air at any time.
    const large = Math.max(...read().flat().filter(letter => letter && /[a-z]/.test(letter.character)).map(letter => letter!.dots.length));
    expect(of(LETTER).length / 3).toBeGreaterThanOrEqual(large);
  });
});

describe('their story', () => {
  test('goes on from where it ended, and the first novel comes around again', () => {
    expect(walked(LOOP) - walked(0)).toBe(FURTHER);
    expect(walked(LOOP * 3 + 12.5) - walked(12.5)).toBeCloseTo(3 * FURTHER, 6);
    expect(FURTHER % NOVELS.length).toBe(0);
    // The way to the third one is long enough that it goes past in a blur, however many novels there are.
    expect(FOUND[2] - FOUND[1]).toBeGreaterThan(100);
  });

  test('only ever goes forward, without a jump', () => {
    const all = steps(0, 2 * LOOP, 2 * LOOP * 60).map(walked);
    all.slice(1).forEach((far, i) => {
      expect(far).toBeGreaterThanOrEqual(all[i]);
      expect(far - all[i]).toBeLessThan(2); // even the fastest walk is less than two monkeys a frame
    });
  });

  test('stands still in front of whoever types something', () => {
    TYPING.forEach(({ at: from, each, text }, i) => {
      for (const time of steps(from, from + each * text.length + 1.5)) expect(walked(time)).toBe(FOUND[i]);
      // Its letters come one after the other, and the first one is there when it's time for that.
      const [who, which, first] = at(from + each / 2).slice(4), typed = at(from + each * text.length + 0.01);
      expect([who, which]).toEqual([0, i + 1]);
      expect(first).toBeCloseTo(0.5);
      expect(typed[6]).toBeGreaterThan(text.length);
      expect(typed[7]).toBeCloseTo(0.01);
    });
  });

  test('has a word first, then a sentence, and then the novels', () => {
    const raised = steps(0, LOOP).find(time => at(time)[13] > 0)!, thrown = steps(0, LOOP).find(time => at(time)[14] > 0)!;
    expect(walked(raised)).toBe(FOUND[2]);
    const [word, sentence] = TYPING.map(({ at: from, each, text }) => [from, from + each * text.length]);
    expect(word[1]).toBeLessThan(sentence[0]);
    expect(sentence[1]).toBeLessThan(raised);
    // Without motion, it shows them all.
    expect(STILL).toBeGreaterThan(raised + 2);
    expect(STILL).toBeLessThan(thrown);
  });

  test('has somebody next to the first word who only types the letter s', () => {
    const novelOf = (column: number) => (((column - FOUND[2]) % NOVELS.length) + NOVELS.length) % NOVELS.length;
    expect(novelOf(FOUND[0] + 1)).toBe(ONLY_S);
    expect(novelOf(FOUND[0])).not.toBe(ONLY_S);
    expect(novelOf(FOUND[1])).not.toBe(ONLY_S);
    expect(novelOf(FOUND[2])).toBe(0);
  });
});

describe('the hall', () => {
  // A monkey takes up less room than this to either side, whatever it does.
  const HALF = 0.6;

  test('has no gap in it, from one edge of the widest window to the other', () => {
    for (let row = 0; row < DRAWN; row++) {
      const slots = SEATS.filter(seat => seat.row === row).map(({ slot }) => slot).sort((a, b) => a - b);
      slots.slice(1).forEach((slot, i) => expect(slot).toBe(slots[i] + 1));
      // Just before the next one takes its place, a row has moved by almost one place.
      for (const moved of [0, 0.999]) {
        const place = (slot: number) => ((slot + (row % 2) / 2 - moved) * SPACING + ASIDE) * sizeOf(row), reach = (SPACING - HALF) * sizeOf(row);
        expect(place(slots[0]) - reach, `left of row ${row}`).toBeLessThanOrEqual(-WIDEST);
        expect(place(slots.at(-1)!) + reach, `right of row ${row}`).toBeGreaterThanOrEqual(WIDEST);
      }
    }
  });

  test.each([1, 0.75])('has enough dots for all of them at %f of the full size', scale => {
    expect(need(scale)).toBeLessThan(sides!.dots * scale);
  });

  test.each([1, 0.75])('has everybody in it exactly once at %f of the full size', scale => {
    const middle = new Stipple(FULL_SIZE * scale, 7), rest = new Stipple(sides!.dots * scale, 7, scale, outwards);
    layMiddle(middle);
    laySides(rest);
    const seen = new Map<string, number>();
    for (const s of [middle, rest]) {
      const view = new DataView(s.finish());
      for (let i = 0; i < view.byteLength; i += STRIDE) {
        if (view.getUint8(i + 12) !== PAGE || view.getUint8(i + 15) >= DRAWN) continue;
        const who = `${view.getUint8(i + 15)} ${Math.round((view.getInt16(i + 6, true) / 32767) * 1000)}`;
        seen.set(who, (seen.get(who) ?? 0) + 1);
      }
    }
    expect([...seen.keys()].sort()).toEqual(SEATS.map(({ row, slot }) => `${row} ${slot}`).sort());
    const pages = Array.from({ length: DRAWN }, (_, row) => sketchOf(row, scale).filter(({ part }) => part === PAGE).length);
    for (const [who, dots] of seen) expect(dots, who).toBe(pages[Number(who.split(' ')[0])]);
  });

  test('goes on to the horizon', () => {
    const sizes = Array.from({ length: ROWS }, (_, row) => sizeOf(row));
    sizes.slice(1).forEach((size, i) => expect(size).toBeLessThan(sizes[i]));
    expect(sizes[ROWS - 1]).toBeLessThan(0.02);
  });
});

test.each([['up in the air', COVERS[0], SHEET], ['in the typewriter', COVERS[1], TYPED]] as const)('nothing shows through a page %s', (_, { hide, lines, from, across }, { wide, high }) => {
  const discs = Array.from({ length: lines }, (_, k) => {
    const [count, far] = across[k % 2];
    return Array.from({ length: count }, (_, i) => [((2 * i) / (count - 1) - 1) * far * wide, (from + ((1 - 2 * from) * k) / (lines - 1)) * high]);
  }).flat();
  // Right at its edge there are the dots of its outline.
  const EDGE = 0.012;
  for (const x of steps(-wide + EDGE, wide - EDGE, 60)) {
    for (const y of steps(EDGE, high - EDGE, 80)) expect(Math.min(...discs.map(([a, b]) => Math.hypot(x - a, y - b))), `${x} ${y}`).toBeLessThanOrEqual(hide / 2);
  }
});

test('the letters come after the numbers that change, in both halves of what the graphics card gets', () => {
  const half = joints!.length / 2, whole = new Uint32Array(joints!.buffer);
  for (const from of [0, half]) {
    expect([...whole.subarray(from + NUMBERS * 4, from + NUMBERS * 4 + TYPES.length * 4)]).toEqual([...packTypes()]);
    expect([...whole.subarray(from + NUMBERS * 4 + TYPES.length * 4, from + half)]).toEqual([...packPages()]);
  }
});

test('the blog post about the drawings has the right number of dots', () => {
  const post = fs.readFileSync('content/blog/drawing-with-dots.md', 'utf8');
  for (const name of ['krishna', 'monkeys'] as const) expect(post).toContain(` ${figureFor(name).sides!.dots.toLocaleString('en')} `);
});

test('a monkey is no wider than its place', () => {
  for (const row of [0, 3, 9]) {
    for (const { p: [x, , z], hide = 0 } of sketchOf(row, 1).filter(({ part, store }) => part < 3 && !store)) {
      expect(Math.abs(x * Math.cos(YAW) + z * Math.sin(YAW)) + hide / 2).toBeLessThan(0.6);
    }
  }
});
