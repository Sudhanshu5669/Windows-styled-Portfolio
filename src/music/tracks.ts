import fs from 'node:fs';
import path from 'node:path';
import type { Track } from '../config/profile';
import { inSteps, readMp3 } from './mp3';

/** How many columns of dots there are in the picture of a track. With 8 pixels for each, it's as wide as the text. */
export const COLUMNS = 84;

export interface Measured extends Track {
  seconds: number;
  /** From 0 to 1, for each column. */
  loudness: number[];
}

/** Finds out how long and how loud a track is. That happens while the site is being built, so none of it reaches visitors. */
export function measure(track: Track): Measured {
  try {
    const { seconds, loudness } = readMp3(fs.readFileSync(path.join(process.cwd(), 'public/music', track.file)));
    return { ...track, seconds, loudness: inSteps(loudness, COLUMNS) };
  } catch (error) {
    throw new Error(`public/music/${track.file}: ${(error as Error).message}`);
  }
}
