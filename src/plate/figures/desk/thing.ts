import type { Frame, Pen } from './pieces';

/** What everything in the margins gets to know on every frame. */
export interface Now {
  /** Its place in the margin. A thing stands around (0, 0) in there. */
  seat: Frame;
  /** How large it is there: 1 is as large as it was drawn. */
  size: number;
  /** Seconds, all in all and since the dots came to the margins. */
  time: number;
  since: number;
  dt: number;
  /** How hard the page is pulling at it on its way past, from -1 to 1. */
  tug: number;
  /** How far down the page the visitor is. */
  scrolled: number;
  /** True where a group has to stand close together. */
  narrow: boolean;
  /** Where the pointer is on the page, or null. */
  pointer: { x: number; y: number } | null;
}

/**
 * Seconds until the dots of the last drawing have found their places here. Until then nothing may jump: whatever jumps is
 * put in its new place at once, and that would be somewhere else on the page while everything is still on its way.
 */
export const ARRIVED = 1.9;

/** Something in the margins. */
export interface Thing {
  /** How much room it needs from side to side, in a wide margin and in a narrow one. */
  wide: readonly [number, number];
  draw(pen: Pen): void;
  pose(now: Now): void;
}
