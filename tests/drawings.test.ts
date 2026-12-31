import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { fetchFigure, figureFor, type FigureName } from '../src/plate/figures';
import { DIAMONDS, LOOPS, loops, PITCH, rig, RIVER } from '../src/plate/figures/krishna/dance';
import { WATER } from '../src/plate/figures/krishna/parts';
import { ACTS } from '../src/plate/figures/monitor/acts';
import { SHAPES } from '../src/plate/figures/projects/shapes';
import { LONG } from '../src/plate/rig';
import { MAX_PARTS } from '../src/plate/shaders';
import { FULL_SIZE, outwards, RANGE, Stipple, STRIDE } from '../src/plate/stipple';

await Promise.all([fetchFigure('vishwaroop'), fetchFigure('monkeys'), fetchFigure('matrix'), fetchFigure('warriors'), fetchFigure('onward')]);

// The browser can't tell you that a drawing used one dot too many: it just stays
// blank. So every drawing is laid out here, at both of the sizes Plate.tsx asks for.
const drawings: [FigureName, number][] = [
  ['krishna', 0], ['ship', 0], ['banyan', 0], ['river', 0], ['abyss', 0], ['projects', 0], ['desk', 0], ['vishwaroop', 0], ['monkeys', 0], ['matrix', 0], ['warriors', 0], ['onward', 0],
  ...SHAPES.map((_, i): [FigureName, number] => ['cave', i]),
  ...ACTS.map((_, i): [FigureName, number] => ['monitor', i]),
];

/** The ones that are as wide as the page. */
const WIDE: FigureName[] = ['krishna', 'monkeys', 'matrix'];

function layOut(name: FigureName, variant: number, dots: number): Int16Array {
  const s = new Stipple(dots, 7);
  figureFor(name, variant).build(s);
  return new Int16Array(s.finish()); // throws unless every dot was used
}

/** The sides of a drawing that is as wide as the page, laid out as engine.ts does it. */
function layOutSides(name: FigureName, dots: number): Int16Array {
  const { sides } = figureFor(name), scale = dots / FULL_SIZE;
  const s = new Stipple(Math.round(sides!.dots * scale), 7, scale, outwards);
  sides!.build(s);
  return new Int16Array(s.finish());
}

function staysInBounds(words: Int16Array): void {
  for (let i = 0; i < words.length; i += STRIDE / 2) {
    // A coordinate at the very end of the range has been cut off.
    if (Math.max(...words.subarray(i, i + 3).map(Math.abs)) >= 32767) {
      throw new Error(`dot ${i / (STRIDE / 2)} is outside the space dots can be stored in`);
    }
  }
}

/** The numbers of every dot that a test may want to look at. */
function read(words: Int16Array) {
  const bytes = new Uint8Array(words.buffer);
  return Array.from({ length: bytes.length / STRIDE }, (_, i) => {
    const [x, y, z] = words.subarray(i * STRIDE / 2, i * STRIDE / 2 + 3), at = i * STRIDE;
    const unpack = (n: number) => (n / 32767) * RANGE;
    return { x: unpack(x), y: unpack(y), z: unpack(z), outline: bytes[at + 11] !== 0, part: bytes[at + 12], tone: bytes[at + 13], order: bytes[at + 15] };
  });
}

describe.each([16000, 12000])('with %i dots', dots => {
  test.each(drawings)('%s %i uses every dot and stays in bounds', (name, variant) => {
    const words = layOut(name, variant, dots);
    expect(words.byteLength).toBe(dots * STRIDE);
    staysInBounds(words);
  });

  test.each(WIDE)('so do the sides of %s', name => {
    staysInBounds(layOutSides(name, dots));
  });

  // The river gets whatever Krishna and Kaliya leave over. If they used everything it would just be gone, and with
  // much more or less of it in the middle than at the sides you would see where one ends and the other begins.
  test('the river under Kaliya is the same from one end to the other', () => {
    const rows = new Map<string, number>();
    for (const words of [layOut('krishna', 0, dots), layOutSides('krishna', dots)]) {
      for (const { part, tone, order, z } of read(words)) {
        if (part === WATER && !tone) rows.set(`${order} ${z}`, (rows.get(`${order} ${z}`) ?? 0) + 1);
      }
    }
    const each = [...rows.values()];
    expect(Math.min(...each)).toBeGreaterThan(40);
    expect(Math.max(...each) / Math.min(...each)).toBeLessThan(4 / 3);
  });

  // His skin slides along by one diamond and then starts again. Any difference between two of them would show.
  test('every diamond on Kaliya looks the same', () => {
    const all = [...read(layOut('krishna', 0, dots)), ...read(layOutSides('krishna', dots))];
    LOOPS.forEach((_, i) => {
      const skin = all.filter(({ part, order, outline }) => part === 0 && order === loops[i].id && !outline);
      const counts = Array.from({ length: DIAMONDS[i] }, () => 0);
      const sums = Array.from({ length: DIAMONDS[i] }, () => [0, 0]);
      for (const { x, y } of skin) {
        // Scales sit right on the line between two of them, so look a little to the side.
        const u = (y * LONG) / PITCH[i] + 0.01, k = Math.floor(u);
        counts[k]++;
        sums[k][0] += x;
        sums[k][1] += u - k;
      }
      expect(counts[0]).toBe(0); // the first one is always under water
      expect(new Set(counts.slice(1)).size).toBe(1);
      for (const [x, u] of sums.slice(2)) {
        expect(x / counts[1]).toBeCloseTo(sums[1][0] / counts[1], 3);
        expect(u / counts[1]).toBeCloseTo(sums[1][1] / counts[1], 2);
      }
    });
  });
});

describe('a drawing as wide as the page', () => {
  test('has no gap in Kaliya, from one edge of the widest window to the other', () => {
    // Its box is at least 17vw high (site.css), so no window shows more of it than this.
    const edge = figureFor('krishna').camera.fit[1] / 0.17, seen = new Set<number>();
    LOOPS.forEach(({ x, thick }, i) => {
      for (let u = 0; u <= loops[i].last - loops[i].first; u += 0.02) {
        const [px, py] = rig.find(loops[i], 0, u, 0);
        if (py + thick / 2 > RIVER) seen.add(Math.floor((x + px) * 4));
      }
    });
    for (let x = Math.floor(-edge * 4); x < edge * 4; x++) expect(seen, `at ${x / 4}`).toContain(x);
  });

  test.each(WIDE)('has a place for each part of %s', name => {
    expect(figureFor(name).aside).toHaveLength(MAX_PARTS);
    for (const words of [layOut(name, 0, 16000), layOutSides(name, 16000)]) {
      const orders = new Uint8Array(words.buffer).filter((_, i) => i % STRIDE === 15);
      expect(orders.reduce((most, order) => Math.max(most, order))).toBeLessThan(MAX_PARTS);
    }
  });

  test.each(WIDE)('has as many dots as the README and the blog say: %s', name => {
    const dots = figureFor(name).sides!.dots.toLocaleString('en');
    for (const file of ['README.md', 'content/blog/drawing-with-dots.md']) expect(fs.readFileSync(file, 'utf8')).toMatch(new RegExp(`\\b${dots}\\b`));
  });

  test.each(WIDE)('has no more joints than every graphics card can take: %s', name => {
    expect(figureFor(name).joints!.byteLength).toBeLessThanOrEqual(16384);
  });

  test('only draws as much of the sides as there is room for', () => {
    const s = new Stipple(4, 1, 1, outwards);
    for (const x of [0.5, -2, 1, -0.1]) s.dot(0, [x, 0, 0]);
    s.finish();
    expect([0, 0.3, 0.7, 1.5, 9].map(x => s.before(x))).toEqual([0, 1, 2, 3, 4]);
  });

  test('can put down the same thing many times', () => {
    const one = new Stipple(2, 1, 1), all = new Stipple(5, 1, 1, outwards), each = new Stipple(5, 1, 1, outwards);
    one.dot(3, [0.1, 0.2, 0.3], { n: [0, 1, 0], b: 0.5, tone: 1 });
    one.dot(4, [-0.4, 0, 0], { hide: 0.1 });
    all.dot(9, [3, 0, 0]);
    each.dot(9, [3, 0, 0]);
    for (const [order, a, x] of [[7, 0.25, 2], [8, -0.5, 1]]) {
      all.repeat(one, x, order, a);
      each.dot(3, [x, 0, 0], { store: [0.1, 0.2, 0.3], n: [0, 1, 0], b: 0.5, tone: 1, order, a });
      each.dot(4, [x, 0, 0], { store: [-0.4, 0, 0], hide: 0.1, order, a });
    }
    const [mine, theirs] = [all.finish(), each.finish()];
    expect(new Uint8Array(mine)).toEqual(new Uint8Array(theirs));
    // Only these have a part in the first draw call.
    expect([...Stipple.hiding(mine)]).toEqual([1, 3]);
  });
});

test('a drawing comes out the same every time', () => {
  expect(layOut('ship', 0, 12000)).toEqual(layOut('ship', 0, 12000));
});
