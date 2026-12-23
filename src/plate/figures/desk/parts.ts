// The kinds of dots in the margins. The shader in index.ts has its own way with each of them.

export const DUST = 0;
export const SPARE = 1;
/** Belongs to a piece and goes where that goes. LIT ones have the accent colour. */
export const PLAIN = 2;
export const LIT = 3;
/** The same, but it depends on the light how strong it is. */
export const SHADED = 4;
/** The two lines where the round corners of a box bend away from you. The shader works out where that is. */
export const RIM = 5;
/** Arms and legs, and what is at the end of them. */
export const LIMB = 6;
export const HAND = 7;
export const EYE = 8;
export const MOUTH = 9;
/** What somebody says, and the bubble around it. */
export const BUBBLE = 10;
export const WORD = 11;
export const KEY = 12;
export const TYPED = 13;
/** What runs along the lines of the network, how strongly a node answers, and the numbers it adds. */
export const PULSE = 14;
export const NODE = 15;
export const DIGIT = 16;
/** The page that is being turned. */
export const PAGE = 17;
/** What you see of the disk in the floppy, through the window in its shutter. */
export const DISK = 18;
