// How Auto-Slop rolls a day. `pickSources` and `randomMinutes` are the functions pick_sources and random_minutes in its
// uploads_manager.py. Chance comes in as a function, so that the same dice always give the same day.

type Random = () => number;

/** Dice that always fall the same way for the same seed (mulberry32). */
export function dice(seed: number): Random {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const upTo = (most: number, random: Random) => Math.floor(random() * (most + 1));

/** Nothing comes twice before everything has been picked once. */
export function pickSources(candidates: readonly string[], count: number, random: Random): string[] {
  const picks: string[] = [];
  while (candidates.length && picks.length < count) {
    const shuffled = [...candidates];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = upTo(i, random);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    picks.push(...shuffled.slice(0, count - picks.length));
  }
  return picks;
}

/** Minutes of the day, at least `gap` apart: it takes the gaps out, rolls the times, and puts the gaps back in between. */
export function randomMinutes(count: number, first: number, last: number, gap: number, random: Random): number[] {
  if (count <= 0 || last < first) return [];
  if (count > 1) gap = Math.max(1, Math.min(gap, Math.floor((last - first) / (count - 1))));
  const slack = Math.max(0, last - first - (count - 1) * gap);
  const offsets = Array.from({ length: count }, () => upTo(slack, random)).sort((a, b) => a - b);
  return offsets.map((offset, i) => first + offset + i * gap).filter(minute => minute <= last);
}

export const DAY = 24 * 60;

export const clock = (minute: number) => [Math.floor(minute / 60), minute % 60].map(n => String(n).padStart(2, '0')).join(':');
