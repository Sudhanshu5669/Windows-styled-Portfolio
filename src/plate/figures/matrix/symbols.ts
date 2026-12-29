import { dotsIn, glyph, pack } from '../monitor/font';
import { NAMES } from './city';
import { LONGEST } from './parts';

// The symbols that rain down. In the film they are Japanese letters, mirrored, and the one who made them said that he had scanned his
// wife's cookbooks. Whether anybody can read a recipe in there is another question. In here you can.

/** Five columns for every letter, like in ../monitor/font.ts. */
const KANA = new Map(`
  ア01413d0907 イ1008047e01 ウ0e4243221e オ22124a7f02 カ423f02423e キ0a0a1f6a0a ケ0443221e02 コ414141417f サ024f221f02 シ454540201e ス4121112947 セ023f424a46 タ444325190f チ0a4a3e0908 ツ434023100f
  テ04453d0504 ト007f040810 ニ4042424240 ネ22127b1622 ノ4040201807 ハ700e000678 マ0911314907 ミ2929495252 メ6014081423
  ヨ004949497f ラ044545251c ル403f007f20 ワ074141211f ヲ454525150f ン414120100e ゛0102010200
  ・0000181800 :0000360000
`.trim().split(/\s+/).map(entry => [entry[0], entry.slice(1)]));

/**
 * What every column says, from top to bottom: "Sushi rice: wash 2 gō of rice, cook it in water, mix 3 tablespoons of vinegar, 2 of sugar and a
 * teaspoon of salt, pour that over the hot rice, mix it as if you were cutting it, cool it down with a fan, and put something on top."
 */
export const RECIPE = 'スシメシ:コメ2コ゛ウヲアライ・ミス゛テ゛タキ・スオオサシ゛3・サトウオオサシ゛2・シオコサシ゛1ヲマセ゛・アツイコ゛ハンニカケ・キルヨウニマセ゛・ウチワテ゛サマシ・ネタヲノセル・';

/** All symbols there are: first the ones from the recipe, and then the letters of the names on the houses. */
export const RAINING = [...new Set(RECIPE)];
export const SYMBOLS = [...RAINING, ...new Set(NAMES.join('').replaceAll(' ', ''))];

/** Those of the rain are mirrored. */
const dotsOf = (symbol: string, i: number) => {
  if (i >= RAINING.length) return glyph(symbol);
  const kana = KANA.get(symbol);
  return (kana ? dotsIn(kana) : glyph(symbol)).map(([x, y]): [number, number] => [-x, y]);
};

export const packSymbols = (): Uint32Array => pack(SYMBOLS.map(dotsOf));

/** A gap between two words. */
export const SPACE = 255;

/** Where the names begin in the list below. */
export const FIRST_NAME = RECIPE.length;
/** The recipe and then each name, as the numbers of its symbols: one byte each, and 16 of them in four whole numbers. */
export function packTexts(): Uint32Array {
  const bytes = new Uint8Array(Math.ceil((FIRST_NAME + NAMES.length * LONGEST) / 16) * 16).fill(SPACE);
  [...RECIPE].forEach((symbol, i) => { bytes[i] = RAINING.indexOf(symbol); });
  NAMES.forEach((name, n) => [...name].forEach((symbol, i) => { if (symbol !== ' ') bytes[FIRST_NAME + n * LONGEST + i] = SYMBOLS.indexOf(symbol, RAINING.length); }));
  return new Uint32Array(bytes.buffer);
}

