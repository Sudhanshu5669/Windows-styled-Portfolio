import { mix } from '../../../maths';
import type { Act, Add } from '../screen';
import { bump, glide, pop } from './motion';

// Eight switches, on or off, make a letter. This is how a computer writes your name.

export const NAME = 'SUDHANSHU';
/** Seconds for a letter. */
const LETTER = 0.52, START = 0.45;
const ROW = 14, THROW = 8.5;

/** Whether a switch is on for a letter of the name. Before the first one they are all off. */
export const bit = (letter: number, i: number) => letter < 0 ? 0 : (NAME.charCodeAt(letter) >> (7 - i)) & 1;

export function switches(add: Add): Act {
  const x = (i: number) => (i - 3.5) * 20.4;
  const frames = Array.from({ length: 8 }, () => add(pen => pen.box(15, 33, {}, 7.5)));
  const knobs = frames.map(() => add(pen => {
    pen.cover(5.5);
    pen.disc(5);
  }, 1));
  const digits = frames.map(() => [0, 1].map(n => add(pen => pen.label(String(n), 0, 0))));
  const letters = [...NAME].map(letter => add(pen => pen.label(letter, 0, 0, {}, 2)));
  const line = add(pen => pen.line([[-72, -58], [72, -58]], { gap: 3, tone: 0.5 }));

  return {
    name: 'switches',
    note: 'And a gate is a few switches. Everything on this page is on or off.',
    long: START + NAME.length * LETTER + 1,
    best: START + 4.6 * LETTER,
    pose(t) {
      const n = Math.min(NAME.length - 1, Math.floor((t - START) / LETTER)), since = t - START - n * LETTER;
      for (let i = 0; i < 8; i++) {
        const before = bit(n - 1, i), now = t < START ? 0 : bit(n, i);
        // They don't all flip at once, and they swing a little when they get there.
        const flip = pop(since, i * 0.018), on = mix(before, now, flip);
        frames[i].put(x(i), ROW, 1, 0);
        knobs[i].put(x(i), ROW + (on * 2 - 1) * THROW, 1, now, before === now ? 1 : 1 + 0.12 * bump(since, i * 0.018, 0.2));
        digits[i].forEach((digit, d) => digit.put(x(i), -13, now === d ? 1 : 0, now));
      }
      letters.forEach((letter, i) => {
        const at = START + i * LETTER + 0.2, there = pop(t, at);
        letter.put((i - (NAME.length - 1) / 2) * 16.4, -42 + 5 * (1 - glide(t, at, 0.2)), t > at ? 1 : 0, 1 - glide(t, at + LETTER, 0.3), Math.max(0.01, there));
      });
      line.put(0, 0);
    },
  };
}
