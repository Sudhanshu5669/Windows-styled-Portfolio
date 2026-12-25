import { atelier } from './atelier';
import { desk } from './desk';
import { earth } from './earth';
import { moon } from './moon';
import { parlour } from './parlour';
import type { Scene } from './scene';
import { galaxy, hole } from './space';
import { stadium } from './stadium';
import { valley } from './valley';

/** What is in his mouth, in this order. */
export const SCENES: readonly Scene[] = [galaxy, hole, earth, valley, atelier, moon, desk, stadium, parlour];
export { ball, REACH } from './scene';
export { GALAXY, MIDDLE, SHADOW } from './space';
export type { Backdrop, Scene, Window } from './scene';
