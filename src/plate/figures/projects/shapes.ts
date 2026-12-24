import { call } from './call';
import { cluster } from './cluster';
import { applier } from './form';
import { lesson } from './lesson';
import type { Shape } from './shape';
import { video } from './video';

/** What every project looks like, in the order of names.ts. */
export const SHAPES: readonly Shape[] = [cluster, call, applier, lesson, video];

let held = -1;
/** Somebody is pointing at a project. -1 is for none, or for one without a shape. */
export const hold = (index: number) => { held = index; };
export const isHeld = (index: number) => index === held;
