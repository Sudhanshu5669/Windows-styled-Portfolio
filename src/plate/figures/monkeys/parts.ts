/** What a dot is part of. The shader knows how each of them moves (see shader.ts). */

/** Stands still: the crate, the stool, the typewriter and the monkey's legs. */
export const STILL = 0;
/** Moves to the side while it types, and back at the end of a line. */
export const CARRIAGE = 1;
/** Goes down when somebody hits it. */
export const KEY = 2;
export const BODY = 3;
export const HEAD = 4;
/** Opens when it has something to be proud of. */
export const MOUTH = 5;
export const EYE = 6;
/** The outlines of round things. Those are the same circle, wherever the thing has turned to. */
export const OUTLINE = 7;
/** With a hand at its end. */
export const ARM = 8;
export const TAIL = 9;
/** The sheet of paper, and what is written on it. */
export const PAGE = 10;
export const TEXT = 11;
/** The letters that jump out of a typewriter. */
export const LETTER = 12;
/** Those that make sense, and stay in the air. */
export const WORDS = 13;
