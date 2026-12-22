// How things on the screen move. Everything follows from the time alone.

import { clamp, smooth } from '../../../maths';

/** How far along something is that starts at `from` and takes `long`, from 0 to 1. */
export const part = (t: number, from: number, long: number) => clamp((t - from) / long, 0, 1);

/** The same, but it sets off gently and arrives gently. */
export const glide = (t: number, from: number, long: number) => smooth(from, from + long, t);

/** From 0 to 1 with a swing past it, like something that is caught by a spring. */
export const pop = (t: number, from = 0) => (t <= from ? 0 : 1 - Math.exp(-11 * (t - from)) * Math.cos(16 * (t - from)));

/** Up and down again, once. */
export const bump = (t: number, from: number, long: number) => Math.sin(part(t, from, long) * Math.PI);
