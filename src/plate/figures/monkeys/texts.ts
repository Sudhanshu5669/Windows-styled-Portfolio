import { glyph } from '../monitor/font';

// What the monkeys type once it starts to make sense.

/** One of them types a word, and another one a whole sentence. Their typewriters have 26 letters and a space bar, and that's it. */
export const WORD = 'times', SENTENCE = 'it was the best of times';

/**
 * And in the end every one of them has the first page of a novel, whichever is your favourite. They go round and round, starting with
 * the one the sentence is from. The openings are quoted word for word, from the first editions or old translations, and a dash is two
 * hyphens, like on any typewriter. The Shadow of Elysium is my own, and has nothing but its title here.
 */
export const NOVELS = [
  ['A TALE OF', 'TWO CITIES', '', 'It was the', 'best of', 'times, it', 'was the'],
  ['MOBY-DICK', '', 'Call me', 'Ishmael.', 'Some years', 'ago--never', 'mind how'],
  ['PETER PAN', '', 'All', 'children,', 'except one,', 'grow up.'],
  ['THE SHADOW', 'OF ELYSIUM', '', 'a novel by', 'Sudhanshu'],
  ['JANE EYRE', '', 'There was', 'no possi-', 'bility of', 'taking a', 'walk that'],
  ['ANNA', 'KARENINA', '', 'Happy', 'families', 'are all', 'alike;'],
  ['ALICE IN', 'WONDERLAND', '', 'Alice was', 'beginning', 'to get very', 'tired of'],
  ['THE GREAT', 'GATSBY', '', 'In my', 'younger and', 'more vul-', 'nerable'],
  ['DRACULA', '', '3 May.', 'Bistritz.--', 'Left Munich', 'at 8:35'],
  ['THE WAR OF', 'THE WORLDS', '', 'No one', 'would have', 'believed in', 'the last'],
  ['DON QUIXOTE', '', 'In a', 'village of', 'La Mancha,', 'the name', 'of which'],
  ['CRIME AND', 'PUNISHMENT', '', 'On an ex-', 'ceptionally', 'hot evening', 'early in'],
  ['TREASURE', 'ISLAND', '', 'Squire Tre-', 'lawney, Dr.', 'Livesey,', 'and the'],
  ['ULYSSES', '', 'Stately,', 'plump Buck', 'Mulligan', 'came from', 'the stair-'],
  ['HUCKLEBERRY', 'FINN', '', 'You don\'t', 'know about', 'me without', 'you have'],
  ['THE TIME', 'MACHINE', '', 'The Time', 'Traveller', '(for so it', 'will be'],
  ['FRANKEN-', 'STEIN', '', 'You will', 'rejoice to', 'hear that', 'no disaster'],
  ['WUTHERING', 'HEIGHTS', '', 'I have just', 'returned', 'from a', 'visit to'],
  ['PRIDE AND', 'PREJUDICE', '', 'It is a', 'truth', 'universally', 'acknow-'],
] as const;

/** The widest line on a page, and the most lines. */
export const COLUMNS = 11, LINES = 7;

// The graphics card gets all of this as whole numbers of 32 bits. A letter has room for 20 dots, and a page for 56 letters.
export const DOTS = 20, LETTERS = 56;
const NOTHING = 63;

/** All the letters there are. The first 26 are what the monkeys hit most of the time. */
export const TYPES = [...new Set('abcdefghijklmnopqrstuvwxyz' + NOVELS.flat().join('').replaceAll(' ', ''))];
/** The novels, and after them the word and the sentence. */
export const PAGES: readonly (readonly string[])[] = [...NOVELS, [WORD], [SENTENCE]];

/** Four numbers for each letter, with the places of five dots in each: 8 times the column plus the row. */
export function packTypes(): Uint32Array {
  const packed = new Uint32Array(TYPES.length * 4);
  TYPES.forEach((character, i) => {
    const dots = glyph(character).map(([x, y]) => (x + 2) * 8 + 3 - y);
    for (let k = 0; k < DOTS; k++) packed[i * 4 + Math.floor(k / 5)] |= (dots[k] ?? NOTHING) << (6 * (k % 5));
  });
  return packed;
}

/** Every letter on a page, except for the spaces. Those that take the most dots come first. */
const lettersOf = (lines: readonly string[]) => lines
  .flatMap((words, line) => [...words].map((character, column) => ({ character, column, line, dots: glyph(character).length })))
  .filter(({ character }) => character !== ' ')
  .sort((a, b) => b.dots - a.dots);

/** 28 numbers for each page, with two letters in each: which one it is, in which column and on which line. */
export function packPages(): Uint32Array {
  const packed = new Uint32Array(PAGES.length * (LETTERS / 2)).fill(0xffffffff);
  PAGES.forEach((lines, page) => lettersOf(lines).forEach(({ character, column, line }, i) => {
    const at = page * (LETTERS / 2) + (i >> 1), shift = 16 * (i % 2);
    packed[at] = (packed[at] & ~(0xffff << shift)) | ((TYPES.indexOf(character) | (column << 7) | (line << 12)) << shift);
  }));
  return packed;
}

/** How many dots the first letter of any novel takes at most, the second one, and so on. */
export const MOST = Array.from({ length: LETTERS }, (_, i) => Math.max(0, ...NOVELS.map(lines => lettersOf(lines)[i]?.dots ?? 0)));
