import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { profile } from '../src/config/profile';
import { inSteps, readMp3 } from '../src/music/mp3';
import { COLUMNS, measure } from '../src/music/tracks';

/** A frame of an MP3 with nothing in it but how loud it is: 128 kilobits and 44,100 samples a second, for two ears. */
function frame(gain: number): Uint8Array {
  const bytes = new Uint8Array(417);
  bytes.set([0xff, 0xfb, 0x90, 0x00]);
  const write = (from: number, many: number, n: number) => {
    for (let i = 0; i < many; i++) if ((n >> (many - 1 - i)) & 1) bytes[4 + ((from + i) >> 3)] |= 0x80 >> ((from + i) & 7);
  };
  for (let half = 0; half < 4; half++) {
    write(20 + 59 * half + 21, 8, gain);
    write(20 + 59 * half + 34, 5, 1);
  }
  return bytes;
}
const join = (...parts: Uint8Array[]) => new Uint8Array(parts.flatMap(part => [...part]));

describe('reading an MP3', () => {
  test('finds out how long it is', () => {
    expect(readMp3(join(...Array.from({ length: 100 }, () => frame(200)))).seconds).toBeCloseTo((100 * 1152) / 44100, 6);
  });

  test('finds out where it is loud', () => {
    const { loudness: [quiet, loud] } = readMp3(join(frame(180), frame(184), frame(180)));
    // Four steps of gain are twice as loud.
    expect(loud / quiet).toBeCloseTo(2, 6);
  });

  test('skips what comes before the music', () => {
    // 200 bytes about who made it, and some of those look like music.
    const about = new Uint8Array(210).fill(0xff);
    about.set([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 1, 72]);
    expect(readMp3(join(about, frame(200), frame(200))).loudness).toHaveLength(2);
  });

  test('says so if it is something else', () => {
    expect(() => readMp3(new TextEncoder().encode('This is not music. '.repeat(20)))).toThrow('is not an MP3');
    expect(() => measure({ title: 'x', by: 'x', year: 2023, file: '../robots.txt' })).toThrow('public/music/../robots.txt: ');
  });
});

test('a picture of it goes from the first to the last second', () => {
  expect(inSteps([1, 1, 4, 4, 2, 2], 3)).toEqual([0.25, 1, 0.5]);
  expect(inSteps([2, 4], 4)).toEqual([0.5, 0.5, 1, 1]);
  expect(inSteps([0, 0], 2)).toEqual([0, 0]);
});

const tracks = profile.stories.flatMap(({ music = [] }) => music);

test.each(tracks.map(track => [track.title, track] as const))('%s is there, and has a picture', (_, track) => {
  const { seconds, loudness } = measure(track);
  expect(seconds).toBeGreaterThan(30);
  expect(loudness).toHaveLength(COLUMNS);
  expect(Math.max(...loudness)).toBe(1);
  expect(Math.min(...loudness)).toBeGreaterThanOrEqual(0);
});

// Everybody can listen to whatever is in that folder, even if no page mentions it.
test('there is no other music on the site', () => {
  expect(fs.readdirSync('public/music').sort()).toEqual([...new Set(tracks.map(({ file }) => file))].sort());
});

// A browser says the same.
test('Reggaeton takes 3 minutes and 38 seconds', () => {
  expect(measure(tracks[0]).seconds).toBeCloseTo(218.2, 1);
});
