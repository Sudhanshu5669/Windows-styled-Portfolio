import { mix } from '../../../maths';
import { glyph } from '../font';
import type { Act, Add } from '../screen';
import { glide, pop } from './motion';

// A neural network that reads digits. It's a small one, but it's real: these are the 401
// numbers it learned, and it works out for itself what it sees.

const SIZES = [35, 6, 7, 7, 10];
/** One byte each, layer by layer: for every neuron how much it listens to each one before it, and then their thresholds. */
const LEARNED = [
  'B/8M6esXBgDq7PMN/g7/9wn6C/IG9/QUA/4O6usaBfvg9Q30+w4XFg347gMEDgkCBesh8vMS+xLj/QDwBO3lCgrr+uvo+vUeAPwG7fkR',
  '/wbmEd0RAQXh+w7kCPoVGOf19OYH/CHs8AgIEQ3iAeYd8h8I4u3k+t/2Gvj/FALq+wsAGd0M8xL6CxML9fAGCP8MB+YB/vb2IfX/BvTz',
  'ABcA+v4W8g0DBw733uAB/AkCHvT+BvX2ChH4/g0R/hAE9gj4C/v3+BP1IQH5DgQECRH2/QoV3hAlAgMXEi/DAx038AjrHsioCQvr+TC0',
  'FMnk40MSxffU4sj7KRT4/1Mw2yYV8/veEN/rDRcW/CGyJ0YfIOA9EbK09SEZ1RfUNiYZueATITL2oDU4IR3XgRbqCL1E2PT1Rc84KeQK',
  'yzH9BuQoB/z8IMmoFCw2HuUvk7Beur4Qm2uaQEkHsydrhyi7+TAimRcYG2QxgyCOKftQWaHBu+Nt96tJ57o5KrQ0Oa/YTeg/kLUz6LEv',
  'KQYE+PL19RAA/Q0=',
].join('');
const SCALE = 18.78;

interface Layer {
  /** `weights[from][to]` */
  weights: number[][];
  thresholds: number[];
}

const layers: Layer[] = (() => {
  const numbers = Int8Array.from(atob(LEARNED), c => c.charCodeAt(0));
  let at = 0;
  const take = (n: number) => Array.from(numbers.subarray(at, (at += n)), x => x / SCALE);
  return SIZES.slice(1).map((to, i) => ({ weights: Array.from({ length: SIZES[i] }, () => take(to)), thresholds: take(to) }));
})();

/** How bright every neuron gets when it sees these 35 pixels, layer by layer. The last ones say how sure it is of each digit. */
export function read(pixels: readonly number[]): number[][] {
  const seen = [[...pixels]];
  layers.forEach(({ weights, thresholds }, i) => {
    const sums = thresholds.map((threshold, to) => seen[i].reduce((sum, x, from) => sum + x * weights[from][to], threshold));
    if (i < layers.length - 1) return seen.push(sums.map(sum => 1 / (1 + Math.exp(-sum))));
    const each = sums.map(sum => Math.exp(sum - Math.max(...sums))), all = each.reduce((a, b) => a + b);
    return seen.push(each.map(x => x / all));
  });
  return seen;
}

/** The pixels of a digit, row by row from the top. */
export function pixels(digit: string): number[] {
  const all = new Array<number>(35).fill(0);
  for (const [x, y] of glyph(digit)) all[(3 - y) * 5 + x + 2] = 1;
  return all;
}

const DIGITS = [...'1995'];
/** Seconds for a digit, and for the signal to get from one layer to the next. */
const EACH = 1.5, HOP = 0.17, START = 0.35;

const MIDDLE = -7;
const COLUMNS = [{ x: -31, gap: 14.5 }, { x: 1, gap: 13 }, { x: 33, gap: 13 }, { x: 61, gap: 9.7 }];
const place = (column: number, i: number) => {
  const { x, gap } = COLUMNS[column], n = SIZES[column + 1];
  return [x, MIDDLE + ((n - 1) / 2 - i) * gap] as const;
};

export function network(add: Add): Act {
  const digits = [...new Set(DIGITS)];
  const pictures = digits.map(digit => add(pen => {
    for (const [x, y] of glyph(digit)) pen.block(x * 6 - 2, y * 6 - 2, x * 6 + 2, y * 6 + 2, { gap: 1.3 });
  }));
  const frame = add(pen => {
    pen.box(36, 48, { tone: 0.8 }, 2, -66, MIDDLE);
    for (let i = 0; i < COLUMNS.length; i++) {
      for (let k = 0; k < SIZES[i + 1]; k++) pen.ring(3.3, { tone: 0.8 }, ...place(i, k));
    }
    for (let k = 0; k < 10; k++) pen.label(String(k), 74, place(3, k)[1]);
  });
  const chosen = add(pen => pen.box(11, 11, {}, 3));
  const cells = COLUMNS.map((_, i) => Array.from({ length: SIZES[i + 1] }, () => add(pen => pen.disc(3))));
  // The first links come from the seven rows of the picture.
  const links = COLUMNS.map((_, i) => Array.from({ length: i ? SIZES[i] : 7 }, () => (
    Array.from({ length: SIZES[i + 1] }, () => add(pen => pen.link({ gap: 2.4, runs: true })))
  )));

  // What goes through every link for each digit, compared to the strongest in that layer.
  const signals = digits.map(digit => {
    const seen = read(pixels(digit));
    const strengths = links.map((from, i) => from.map((to, a) => to.map((_, b) => {
      if (i) return seen[i][a] * layers[i].weights[a][b];
      return [0, 1, 2, 3, 4].reduce((sum, x) => sum + seen[0][a * 5 + x] * layers[0].weights[a * 5 + x][b], 0);
    })));
    return { seen, strengths: strengths.map(layer => {
      const most = Math.max(...layer.flat());
      return layer.map(row => row.map(x => Math.max(0, x / most)));
    }) };
  });

  return {
    name: 'neural network',
    note: 'A neural network does the reading. This one is real.',
    long: START + DIGITS.length * EACH + 0.2,
    best: START + EACH + 1.2,
    pose(t) {
      const n = Math.min(DIGITS.length - 1, Math.max(0, Math.floor((t - START) / EACH))), u = t - START - n * EACH;
      const which = digits.indexOf(DIGITS[n]), { seen, strengths } = signals[which];
      const off = 1 - glide(u, EACH - 0.18, 0.16);
      pictures.forEach((picture, i) => picture.put(-66, MIDDLE, i === which && u > 0 ? off : 0, 1, mix(0.6, 1, pop(u, 0))));
      frame.put(0, 0);
      cells.forEach((column, i) => column.forEach((cell, k) => {
        const lit = seen[i + 1][k] * glide(u, 0.36 + i * HOP, 0.1) * off;
        cell.put(...place(i, k), lit > 0.05 ? 1 : 0, 1, Math.max(0.05, Math.sqrt(lit)));
      }));
      links.forEach((from, i) => from.forEach((to, a) => to.forEach((link, b) => {
        const strength = strengths[i][a][b], strong = strength > 0.22;
        const run = glide(u, 0.16 + i * HOP, 0.2);
        const [x1, y1] = i ? place(i - 1, a) : [-47, MIDDLE + (3 - a) * 6], [x2, y2] = place(i, b);
        link.join(x1, y1, x2, y2, mix(0.24, 1, strong ? Math.sqrt(strength) * run * off : 0), strong ? run * off : 0, i ? 4.4 : 0, 4.4);
      })));
      const sure = pop(u, 0.36 + 3 * HOP + 0.12);
      chosen.put(74.5, place(3, Number(DIGITS[n]))[1], u > 0.36 + 3 * HOP + 0.12 ? off : 0, 1, Math.max(0.01, sure));
    },
  };
}
