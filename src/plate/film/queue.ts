// Which file of a film comes next, and when. All of them together are larger than the rest of this site, and not everybody
// stays until the end. So it's like with a video: a file only comes when the film is about to need it. How early that is
// depends on how long the others took, and with a slow connection there is no break at all.

/** A file gets at least this many seconds to arrive, and this many times as long as the slowest one so far. */
const AHEAD = 8, TIMES = 4;

/** One half of the dots of a reel. */
export interface Part {
  reel: number;
  half: number;
}

export class Queue {
  /** What isn't here yet: first one half of the dots of everything, and then the other half. */
  private readonly parts: Part[];
  private slowest = 0;

  constructor(reels: number, halves: number) {
    this.parts = Array.from({ length: reels * halves }, (_, i) => ({ reel: i % reels, half: Math.floor(i / reels) }));
  }

  /** The next one, unless all of them can wait. `due` says in how many seconds the film needs a reel. */
  next(due: (reel: number) => number): Part | undefined {
    const i = this.parts.findIndex(({ reel }) => due(reel) < AHEAD + TIMES * this.slowest);
    return i < 0 ? undefined : this.parts.splice(i, 1)[0];
  }

  /** So many seconds after somebody has asked for a file, all of it was there. */
  took(seconds: number): void {
    this.slowest = Math.max(this.slowest, seconds);
  }

  /** This one didn't come. */
  again(part: Part): void {
    this.parts.unshift(part);
  }
}
