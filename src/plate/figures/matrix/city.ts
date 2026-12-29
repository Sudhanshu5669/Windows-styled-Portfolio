import { profile } from '../../../config/profile';

// The city: a street with a house for every project, and its name on the roof. The walls are made of code, so everything here is
// counted in symbols.
//
// x goes along the street, y is up and z comes towards us. The fronts of the houses are at 0, and behind them are the roofs.

/** The room one symbol takes up, and between its dots. */
export const WIDE = 0.08, HIGH = 0.115, PITCH = 0.0132;
/** How many symbols deep a house is. */
export const DEEP = 14;
/** They run this far behind the front of the houses, and the signs stand behind that. */
export const LANE = -0.42, SIGN = -0.8;
/** The room a letter on a sign takes up. It has as many dots as any other symbol, so they are further apart. */
export const LETTER = 0.118;

interface House {
  /** Its first column, and how many there are. */
  from: number;
  wide: number;
  /** Its first row. More is further down. */
  roof: number;
  name: string;
}

/** Everybody's first words. That's where it starts. */
const START = 'hello, world';
export const NAMES: readonly string[] = [START, ...profile.projects.map(({ name }) => name)];

/** Between two houses, and where their roofs are. They go round, however many projects there will be. */
const GAPS = [15, 17, 14, 18, 16], ROOFS = [0, 1, -1, 2, 0, 3, 1, -1];
/** The first gap is wider. Nobody makes it across that one the first time. */
export const FIRST_GAP = 26;
/** Some more houses on the left and on the right, where nobody ever goes. */
const OTHERS = [{ gap: 16, wide: 30, roof: 2 }, { gap: 14, wide: 26, roof: -1 }, { gap: 18, wide: 34, roof: 1 }, { gap: 15, wide: 28, roof: 3 }];

function build(): House[] {
  const houses: House[] = [{ from: -44, wide: 44, roof: 0, name: START }];
  let end = FIRST_GAP;
  NAMES.slice(1).forEach((name, i) => {
    const wide = Math.max(28, Math.ceil((name.length * LETTER) / WIDE) + 4);
    houses.push({ from: end, wide, roof: ROOFS[i % ROOFS.length], name });
    end += wide + GAPS[i % GAPS.length];
  });
  for (const { gap, wide, roof } of OTHERS) {
    houses.push({ from: end, wide, roof, name: '' });
    end += wide + gap;
  }
  let start = houses[0].from;
  for (const { gap, wide, roof } of OTHERS) {
    start -= gap + wide;
    houses.unshift({ from: start, wide, roof, name: '' });
  }
  return houses;
}

/** From left to right. */
export const HOUSES = build();
/** The one it starts on, and the last project. */
export const HOME = OTHERS.length, LAST = HOME + NAMES.length - 1;

export const leftOf = (house: House) => house.from * WIDE;
export const rightOf = (house: House) => (house.from + house.wide) * WIDE;
export const topOf = (house: House) => -house.roof * HIGH;

/** The first column that is in the list below. */
export const EDGE = HOUSES[0].from;
/** Which house a column belongs to, counted from 1. 0 is a gap. One byte for each column. */
export function packColumns(): Uint32Array {
  const last = HOUSES[HOUSES.length - 1], bytes = new Uint8Array(Math.ceil((last.from + last.wide - EDGE) / 16) * 16);
  HOUSES.forEach(({ from, wide }, i) => bytes.fill(i + 1, from - EDGE, from - EDGE + wide));
  return new Uint32Array(bytes.buffer);
}
