// The hall that the monkeys sit in: endless rows, one behind the other, that all look the same until you look closer.
//
// A monkey is measured in the units of the drawing as it would look in the first row. Its own place is on the floor, between it and
// its typewriter: x goes to its left, y up and z the way it looks. All of them are turned to the right by about YAW.

/** How many rows there are. After the first NEAR of them, only one in a while is worth a dot, up to the horizon. */
export const ROWS = 80, NEAR = 26;
/** From one monkey to the next, in a row. Every other row is moved by half of that. */
export const SPACING = 1.12;
/** From one row to the next, in distances from us to the first one. */
export const GAP = 0.25;
/** How high up we are above the floor, and how high up the horizon is in the picture. */
export const EYE = 2.05, HORIZON = 1.05;
/** Moves them over a little, so that in the middle there is a head, and not the gap between a monkey and its typewriter. */
export const ASIDE = 0.2;
/** Seen from further away, things look flatter: how much of their depth is left. */
export const DEEP = 0.7;
export const YAW = 0.92;
/** Something has to be this far behind a surface to be hidden by it. */
export const THIN = 0.03;

/** How many rows further back a row is than the first one. */
export const depthOf = (row: number) => row + 0.12 * Math.max(0, row - NEAR) ** 2;
/** How large things look there. */
export const sizeOf = (row: number) => 1 / (1 + GAP * depthOf(row));

/** For a shader: the same numbers. */
export const SPACE = /* glsl */ `
const float SPACING = ${SPACING.toFixed(3)}, ASIDE = ${ASIDE.toFixed(3)}, EYE = ${EYE.toFixed(3)}, HORIZON = ${HORIZON.toFixed(3)}, DEEP = ${DEEP.toFixed(3)}, YAW = ${YAW.toFixed(3)};
float depthOf(float row) { float more = max(0., row - ${NEAR.toFixed(1)}); return row + .12 * more * more; }
float sizeOf(float row) { return 1. / (1. + ${GAP.toFixed(3)} * depthOf(row)); }
`;
