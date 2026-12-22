import { describe, expect, test } from 'vitest';
import { figureFor, type FigureName } from '../src/plate/figures';
import { MAX_FACES } from '../src/plate/figures/cave';
import { solid, SOLIDS } from '../src/plate/figures/solids';
import { Stipple, STRIDE } from '../src/plate/stipple';

// The browser can't tell you that a drawing used one dot too many: it just stays
// blank. So every drawing is laid out here, at both of the sizes Plate.tsx asks for.
const drawings: [FigureName, number][] = [
  ['ship', 0], ['sisyphus', 0], ['river', 0], ['abyss', 0], ['elements', 0],
  ...Array.from({ length: SOLIDS }, (_, i): [FigureName, number] => ['cave', i]),
];

function layOut(name: FigureName, variant: number, dots: number): Int16Array {
  const s = new Stipple(dots, 7);
  figureFor(name, variant).build(s);
  return new Int16Array(s.finish()); // throws unless every dot was used
}

describe.each([16000, 9000])('with %i dots', dots => {
  test.each(drawings)('%s %i uses every dot and stays in bounds', (name, variant) => {
    const words = layOut(name, variant, dots);
    expect(words.byteLength).toBe(dots * STRIDE);
    for (let i = 0; i < words.length; i += STRIDE / 2) {
      // A coordinate at the very end of the range has been cut off.
      if (Math.max(...words.subarray(i, i + 3).map(Math.abs)) >= 32767) {
        throw new Error(`dot ${i / (STRIDE / 2)} is outside the space dots can be stored in`);
      }
    }
  });
});

test('a drawing comes out the same every time', () => {
  expect(layOut('ship', 0, 9000)).toEqual(layOut('ship', 0, 9000));
});

test('the solids are the five Platonic ones', () => {
  const shapes = Array.from({ length: SOLIDS }, (_, i) => {
    const { corners, edges, faces } = solid(i, 1);
    return [corners.length, edges.length, faces.length];
  });
  expect(shapes).toEqual([[8, 12, 6], [6, 12, 8], [12, 30, 20], [20, 30, 12], [4, 6, 4]]);
  expect(Math.max(...shapes.map(([, , faces]) => faces))).toBeLessThanOrEqual(MAX_FACES);
});
