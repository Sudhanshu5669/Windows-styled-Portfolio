import type { Part } from '../story';
import type { Stage } from '../cast';
import { achilles } from './achilles';
import { archer } from './archer';
import { hanuman } from './hanuman';
import { lancelot } from './lancelot';
import { musashi } from './musashi';

/** Each of them fills in one take, and says if it needed the second one. */
export const scenes: Readonly<Record<Part, (stage: Stage, other: Stage['take']) => number | void>> = { musashi, archer, achilles, hanuman, lancelot };
