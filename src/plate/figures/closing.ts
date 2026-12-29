// What the drawings have in common that close a page and are as wide as the window.

/** Half the width and half the height of what always has to fit into their box. */
export const FIT = [1.05, 1.15] as const;

/** Half of the widest window, in their units. The box is at least 17vw high (site.css). */
export const WIDEST = FIT[1] / 0.17;
