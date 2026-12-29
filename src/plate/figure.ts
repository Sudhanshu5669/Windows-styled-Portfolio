import type { Film } from './film';
import type { Stipple } from './stipple';

/** A colour, from 0 to 1. */
export type Rgb = readonly [number, number, number];

/** What the engine tells a figure on every frame. */
export interface Moment {
  /** Seconds the drawing has been watched. Stops while the tab is hidden. */
  time: number;
  dt: number;
  /** Seconds since this drawing came on. */
  since: number;
  /** True for visitors who prefer reduced motion. They only get one picture at a time. */
  still: boolean;
  /** Pointer in the drawing's own units, or null when it is elsewhere. */
  pointer: { x: number; y: number } | null;
  /** True while the visitor is pressing on the drawing. */
  pressed: boolean;
  /** True when there is a title in the top left corner of the drawing's box. */
  beside: boolean;
  /** How far down the page the visitor is, in the drawing's units. */
  scrolled: number;
  /** How high up you can see the drawing, in the same units as the pointer. What is above that is behind the menu. */
  top: number;
  /** Where the box of the drawing ends, in those units too. Below it there may be words. */
  bottom: number;
  /** How many CSS pixels one of those units is. */
  unit: number;
  /** Half the width of the canvas, and of the column of text in the middle of it. */
  half: number;
  column: number;
  /** Where a place in the drawing turns up, in the same units as the pointer, and how much larger things look there. */
  project(x: number, y: number, z: number): { x: number; y: number; zoom: number };
}

export interface Camera {
  yaw: number;
  pitch: number;
  /** Point the camera looks at. */
  at: readonly [number, number, number];
  /** Half-width and half-height that must stay in frame. */
  fit: readonly [number, number];
  /** Moves the picture right and down in its box, in the drawing's units. */
  shift?: readonly [number, number];
  /** How much the view leans with the pointer. 1 unless it says otherwise. The wider a drawing is, the sooner it looks tilted. */
  lean?: number;
}

export interface Figure {
  /**
   * GLSL that defines `Mark place(float t)`: where this dot is at time t.
   * See shaders.ts for the inputs it can read. The engine also asks where the dot was a frame ago, so all of this is
   * compiled twice. `#define ONCE` saves half of that. It's for drawings where both answers are the same, because `data` is all
   * they read, and for those that drag their dots along (`stiff` and `jump`).
   */
  glsl: string;
  /** Lay out every dot. Must use exactly `s.count` of them. */
  build(s: Stipple): void;
  camera: Camera;
  /** What is different when the drawing sits beside a title. */
  beside?: Partial<Camera>;
  /** Draws on the whole canvas and stays put while the page scrolls. */
  everywhere?: boolean;
  /**
   * How far from text its dots begin to shrink, in CSS pixels. 48 unless it says otherwise, which suits
   * soft drawings. One with hard edges would look bitten off, so it needs less.
   */
  room?: number;
  /** What it has instead of the accent colour of the site, in the light theme and in the dark one. */
  accent?: { light: Rgb; dark: Rgb };
  /** How large its largest dots are, in the drawing's units. 0.0044 unless it says otherwise. Small things need finer ones. */
  grain?: number;
  /** Something has to be this far behind a surface to be hidden by it. 0.045 unless it says otherwise. Thin things need less. */
  thin?: number;
  /** How far away from us it ends. Nothing further back than that gets drawn. 16.8 unless it says otherwise. */
  far?: number;
  /** More numbers for the shader, four at a time (read as `u_data`). The outline of a shadow, for example. */
  data?: Float32Array;
  /** The joints of a rig (see rig.ts). `live` moves the first half, and the engine keeps the frame before in the second. */
  joints?: Float32Array;
  /** For a drawing with several scenes in it: which variant to go on with. Asked on every frame, before `live`. */
  turn?(m: Moment): number;
  /** How many variants `turn` goes through. */
  variants?: number;
  /** Per-frame numbers for the shader, written into `out` (read as `live`). */
  live?(m: Moment, out: Float32Array): void;
  /** Somebody clicked on it. */
  tap?(): void;
  /** Something in the drawing that a real DOM element should sit on top of. */
  anchor?(time: number): Anchor;
  /** What a drawing that is as wide as the page has to its left and right. */
  sides?: Sides;
  /** Sculptures and a camera. The dots that all drawings share are what is behind them then. */
  film?: Film;
  /**
   * How far to the side each part of a wide drawing is, by the `order` of its dots. They are laid out as if they were in
   * the middle, and every part is seen from straight ahead. From one spot, the ones at the ends would look stretched.
   */
  aside?: Float32Array;
}

/** They have dots of their own, on top of the ones all drawings share. Only those that fit on the canvas get drawn. */
export interface Sides {
  /** Dots in all of it, in a full-size drawing. */
  dots: number;
  /** Lays them out, as `Figure.build` does. */
  build(s: Stipple): void;
}

export interface Anchor {
  p: readonly [number, number, number];
  /** Half-width in world units. */
  size: number;
  shown: boolean;
}
