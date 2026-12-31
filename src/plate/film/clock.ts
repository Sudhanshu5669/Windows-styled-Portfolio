// The clock of a film that goes on for as long as somebody watches, and starts again at the end.

import type { Moment } from '../figure';

export interface Story {
  /** How many seconds all of it takes. */
  all: number;
  /** When it looks its best, for whoever only sees one picture. */
  best: number;
  /** Where it begins the first time, if there is something in front of what begins again and again: so many seconds below 0. */
  from?: number;
  /** Whether the first scene has all it needs, and how far the clock may go with the files that are here. */
  ready(): boolean;
  latest(now: number): number;
}

/** After this many seconds of something else, it starts again. */
const FORGOTTEN = 8;

export class Clock {
  now: number;
  /** Whoever is in a hurry can press on it. */
  speed = 1;
  /** When the first scene appeared, or came back, and how often it has come back. */
  came = Infinity;
  rounds = 0;
  /** When anybody has last seen it, and how long it had been on by then. */
  private seen = 0;
  private on = 0;

  constructor(private readonly story: Story) {
    this.now = story.from ?? 0;
  }

  /** Goes on with another moment, as if it had been on for a while. */
  jump(to: number): void {
    this.now = to;
    this.rounds = 1;
  }

  /** Has to be called on every frame. */
  advance({ time, dt, since, still, pressed }: Moment): void {
    const { story } = this, { from = 0 } = story, again = since < this.on || time > this.seen + FORGOTTEN, here = story.ready();
    if (again || !here) this.came = Infinity;
    if (here) this.came = Math.min(this.came, time);
    if (again) [this.now, this.rounds] = [from, 0];
    this.seen = time;
    this.on = since;
    this.speed = pressed ? 3 : 1;
    if (still) this.now = story.best;
    else if (this.now > from || here) this.now = Math.min(this.now + dt * this.speed, Math.max(this.now, story.latest(this.now)));
    if (this.now >= story.all) {
      [this.now, this.came] = [this.now % story.all, time];
      this.rounds++;
    }
  }
}
