import { clamp, smooth } from '../../maths';
import { NOVELS, SENTENCE, WORD } from './texts';

// What happens, second by second. We walk along the first row, past one monkey after the other. Somebody has typed a word. A lot
// further on, it's a whole sentence. And after a very long way it's a novel, and then everybody has one.

/** Seconds for all of it. Then it goes on from there, past other monkeys. */
export const LOOP = 38;

/** How many monkeys we pass in all of it: about 190, but so many that the same novel comes first in the next round. */
export const FURTHER = Math.round(190 / NOVELS.length) * NOVELS.length;
/** Who has typed the word, the sentence, and the first novel. */
export const FOUND = [7, 38, FURTHER - 6] as const;
/** The walks to each of them, and one more past all the novels: when it starts and ends, and how many monkeys further that is. */
const WALKS = [[0, 4.4, FOUND[0]], [8.3, 10.9, FOUND[1] - FOUND[0]], [16.2, 19.6, FOUND[2] - FOUND[1]], [24.6, 33.4, FURTHER - FOUND[2]]] as const;
/**
 * A zoo in England tried this in 2002, with six macaques and a keyboard. They typed five pages, and most of that was the letter S.
 * So whoever sits next to the first word types nothing else. Like everybody, it goes by the number of its novel.
 */
export const ONLY_S = (((FOUND[0] + 1 - FOUND[2]) % NOVELS.length) + NOVELS.length) % NOVELS.length;

/** When they type the word and the sentence, and how long each letter takes. */
export const TYPING = [{ at: 5, each: 0.2, text: WORD }, { at: 11.2, each: 0.085, text: SENTENCE }] as const;
/** How long the others go on looking at it. */
const LOOKING = [8.4, 16.3] as const;
/** When the third one starts to hammer like mad, when it holds up its page, and when the pages go up in the air. */
const HURRY = 19.3, RAISE = 21.3, THROW = 33.6;

/** The moment to look at for whoever prefers it without motion. */
export const STILL = 24.4;

/** Starts slowly, ends slowly, and gets there without a bump. */
const ease = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);

/** How many monkeys we have walked past. */
export function walked(time: number): number {
  const loops = Math.floor(time / LOOP), t = time - loops * LOOP;
  return WALKS.reduce((sum, [from, to, far]) => sum + far * ease(clamp((t - from) / (to - from), 0, 1)), loops * FURTHER);
}

/** Longer than anything takes here. */
const AGES = 99;

/** Seconds of exposure: whatever moves is a blur that long, up to most of the way to the next monkey. */
const EXPOSURE = 1 / 40, SMEAR = 0.8;

/** Four numbers for each of these: see `Story` in shader.ts. */
export const NUMBERS = 5;

export interface Now {
  /** Where we are in the story, and how long the monkeys have been typing. */
  time: number;
  clock: number;
  /** What the pointer is at, and how much it counts, from 0 to 1. */
  pointer: { x: number; y: number };
  near: number;
}

/** Fills in the numbers for this moment. */
export function tell(out: Float32Array, { time, clock, pointer, near }: Now): void {
  const loops = Math.floor(time / LOOP), t = time - loops * LOOP, at = walked(time), column = Math.floor(at);
  /** Where one of those three is, seen from here. */
  const found = (i: number) => FOUND[i] + loops * FURTHER - column;
  const speed = (walked(time + 0.01) - walked(time - 0.01)) / 0.02;
  const which = t < WALKS[1][1] - 0.6 ? 0 : 1, { at: from, each, text } = TYPING[which];
  const typed = (t - from) / each, done = t - from - each * text.length;
  const fourth = (t - THROW > 0 ? t : 0) - THROW;

  out.set([column, at - column, Math.min(SMEAR, Math.max(0, Math.abs(speed) - 6) * EXPOSURE), clock], 0);
  // The letters in the air: who typed them, which text it is, how many there are already and for how long it has been finished.
  out.set([found(which), which + 1, Math.max(typed, 0), done], 4);
  // Who the others look at, since when, and since when they don't anymore.
  out.set([found(which), done, t - LOOKING[which], smooth(HURRY, HURRY + 0.5, t) * (1 - smooth(RAISE - 0.2, RAISE, t))], 8);
  // Who holds up a page first, since when, and since when they have thrown it away.
  out.set([found(2), t > RAISE ? t - RAISE : -AGES, fourth > 0 ? fourth : -AGES, 0], 12);
  out.set([pointer.x, pointer.y, near, 0], 16);
}
