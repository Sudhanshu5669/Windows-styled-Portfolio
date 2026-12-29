// Letters of five by seven dots, like the ones old printers and displays had, and one more
// row for the tails of g, j, p, q and y.
//
// Five columns for every character from the space to the tilde, in hexadecimal. The lowest
// bit of a column is the dot at its top.
const COLUMNS = `
  0000000000 00005f0000 0007000700 147f147f14 242a7f2a12 2313086462 3649552250 0005030000
  001c224100 0041221c00 14083e0814 08083e0808 0050300000 0808080808 0060600000 2010080402
  3e5149453e 00427f4000 4261514946 2141454b31 1814127f10 2745454539 3c4a494930 0171090503
  3649494936 064949291e 0036360000 0056360000 0814224100 1414141414 0041221408 0201510906
  324979413e 7e1111117e 7f49494936 3e41414122 7f4141221c 7f49494941 7f09090901 3e4149497a
  7f0808087f 00417f4100 2040413f01 7f08142241 7f40404040 7f020c027f 7f0408107f 3e4141413e
  7f09090906 3e4151215e 7f09192946 4649494931 01017f0101 3f4040403f 1f2040201f 3f4038403f
  6314081463 0708700807 6151494543 007f414100 0204081020 0041417f00 0402010204 4040404040
  0001020400 2054545478 7f48444438 3844444420 384444487f 3854545418 087e090102 18a4a4a47c
  7f08040478 00447d4000 4080847d00 7f10284400 00417f4000 7c04180478 7c08040478 3844444438
  fc24242418 18242424fc 7c08040408 4854545420 043f444020 3c4040207c 1c2040201c 3c4030403c
  4428102844 1ca0a0a07c 4464544c44 0008364100 00007f0000 0041360800 0804081008
`.trim().split(/\s+/);

/** How far apart characters are, and lines of them. */
export const ADVANCE = 6;
export const LINE = 11;

/** Dots, counted from the middle of a character: x to the right and y up. */
export type Dots = [x: number, y: number][];

/** The dots of a character. */
export function glyph(character: string): Dots {
  const columns = COLUMNS[character.charCodeAt(0) - 32];
  if (!columns) throw new Error(`There is no "${character}" in the font of the monitor`);
  return dotsIn(columns);
}

/** The dots in five columns, written like the ones above. */
export function dotsIn(columns: string): Dots {
  const dots: Dots = [];
  for (let x = 0; x < 5; x++) {
    const column = parseInt(columns.slice(x * 2, x * 2 + 2), 16);
    for (let y = 0; y < 8; y++) if (column & (1 << y)) dots.push([x - 2, 3 - y]);
  }
  return dots;
}

/** The most dots that a character has. */
export const MOST_DOTS = 20;
/** Where there is no dot. */
export const NO_DOT = 63;

/** For a shader: four whole numbers for each character, with the places of five dots in each. A place is 8 times the column plus the row. */
export function pack(characters: readonly Dots[]): Uint32Array {
  const packed = new Uint32Array(characters.length * 4);
  characters.forEach((dots, i) => {
    for (let k = 0; k < MOST_DOTS; k++) {
      const place = k < dots.length ? (dots[k][0] + 2) * 8 + 3 - dots[k][1] : NO_DOT;
      packed[i * 4 + Math.floor(k / 5)] |= place << (6 * (k % 5));
    }
  });
  return packed;
}
