// What a dot belongs to. The first ones are alive, or worn by somebody, and the ones in the middle are on a house.
export const BODY = 0, CLOTH = 1, CAT = 2, CELL = 3, SIDE = 4, NAME = 5, LINE = 6, FAR = 7, DROP = 8, NOTHING = 9;

/** What a dot on the runner or on the cat is, by its tone. The first ones are only there to hide what is behind them, and an outline is always there. */
export const GAP = 0, GLASSES = 0.15, SKIN = 0.3, HAIR = 0.45, SHADED = 0.6, BLACK = 0.75, OUTLINE = 1;

/** Dots for one symbol, and another two that hide what is behind it. */
export const DOTS = 16, HIDING = 2;
/** There are only so many rows of symbols, and so many houses with sides, signs and roofs. The ones out of sight are used again further on. */
export const ROWS = 23, STREET = 7;
/** Rows on the side of a house. */
export const SIDE_ROWS = 18;
/** The most letters on a sign, and how many dots a dot of them is made of. */
export const LONGEST = 20, FOUR = 4;
/** Two more streets behind this one: how far away, how wide a column of them is, and how many there are on each side of the middle. */
export const STREETS = [{ z: -3.6, wide: 0.13, most: 74 }, { z: -7, wide: 0.2, most: 64 }] as const;
/** Drops that hang in the air while time stands still. */
export const HANGING = 150;
