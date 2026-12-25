// How many dots a computer can draw in time. Nobody can ask it, so this watches how long the frames take. As soon as most of them
// come late, there have to be fewer dots. Those get larger instead, so that the picture stays as dark as it was.

/** A frame that takes longer than this is late, in milliseconds. */
const LATE = 21;
/** And this is so long that it may have nothing to do with the dots. */
const AGES = 200;
/** This many frames say how it's going, or this many milliseconds of them. */
const ENOUGH = 24, LONG = 1200;
/** Fewer dots than this don't help anybody. */
const FEWEST = 350_000;

export class Pace {
  /** The most dots there should be on a frame. */
  budget = Infinity;
  private frames = 0;
  private late = 0;
  private time = 0;
  private dots = 0;
  /** How long the frame before took. */
  private last = 0;
  /** How long frames took the last time there had to be fewer dots, and how often that was in vain. */
  private took = Infinity;
  private vain = 0;

  /** Another frame: how long it took, and how many dots there were on it. */
  count(elapsed: number, dots: number): void {
    // Somebody was in another window. But if it goes on like that, the computer really is that slow.
    const away = elapsed > AGES && this.last <= AGES;
    this.last = elapsed;
    if (away || this.vain > 1) return;
    this.frames++;
    this.time += elapsed;
    this.dots += dots;
    if (elapsed > LATE) this.late++;
    if (this.frames < ENOUGH && this.time < LONG) return;

    const took = this.time / this.frames, had = this.dots / this.frames;
    if (this.late * 2 > this.frames && had > FEWEST) {
      // Some screens only show 30 frames a second, and then it's nobody's fault.
      this.vain = took > this.took * 0.93 ? this.vain + 1 : 0;
      this.took = took;
      this.budget = this.vain > 1 ? Infinity : Math.max(FEWEST, Math.min(this.budget, had) * Math.max(0.5, Math.min(0.85, 15 / took)));
    }
    this.frames = this.late = this.time = this.dots = 0;
  }
}
