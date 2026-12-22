import { mix } from '../../../maths';
import { seeded } from '../../../stipple';
import type { Act, Add } from '../screen';
import { bump, glide } from './motion';

// Merge sort. Two sorted halves are easy to zip together, so it starts with single numbers
// and doubles the size of the sorted runs with every pass.

const BARS = 32;
const PASSES = Math.log2(BARS);
const FLOOR = -58, TALLEST = 94;
/** Seconds for a pass, and before the first one. */
const PASS = 0.9, START = 0.5;

/** Where every number is after each pass: `slots[pass][number]`. */
export function passes(shuffled: readonly number[]): number[][] {
  const slots: number[][] = [];
  for (let run = 1; run <= shuffled.length; run *= 2) {
    const row: number[] = [];
    for (let from = 0; from < shuffled.length; from += run) {
      shuffled.slice(from, from + run).sort((a, b) => a - b).forEach((n, i) => { row[n] = from + i; });
    }
    slots.push(row);
  }
  return slots;
}

function shuffle(): number[] {
  const random = seeded(12), all = Array.from({ length: BARS }, (_, i) => i);
  for (let i = BARS - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

export function sort(add: Add): Act {
  const slots = passes(shuffle());
  const bars = Array.from({ length: BARS }, (_, n) => add(pen => pen.block(-1, 0, 1, (TALLEST * (n + 1)) / BARS, { gap: 1.2 })));
  const sorted = START + PASSES * PASS;
  return {
    name: 'merge sort',
    note: 'A tree only works if everything is in order, so something has to sort it.',
    long: 6.4,
    best: START + 3.5 * PASS,
    pose(t) {
      bars.forEach((bar, n) => {
        const pass = Math.min(PASSES - 1, Math.max(0, Math.floor((t - START) / PASS)));
        const run = 2 << pass, from = slots[pass][n], to = slots[pass + 1][n];
        // The front of the merge runs through all pairs of runs at the same time.
        const begin = START + pass * PASS + ((to % run) / run) * 0.42, long = 0.34;
        const x = mix(from, to, glide(t, begin, long));
        const moving = from === to ? 0 : bump(t, begin, long);
        const cheer = bump(t, sorted + 0.1 + n * 0.018, 0.35);
        bar.put((x - (BARS - 1) / 2) * 5.1, FLOOR + 5 * moving + 4 * cheer, 1, moving > 0.05 || cheer > 0.3 ? 1 : 0);
      });
    },
  };
}
