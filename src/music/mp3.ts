// Reads how long a piece of music is, and how loud, straight from the MP3. Nothing has to be decoded for that. An MP3 is a
// row of short frames, and at the start of each of them it says how large the numbers in it can get.

/** Kilobits per second, by the number in the header. The first one means "whatever fits", and nobody uses that. */
const RATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
/** Samples per second, by the number in the header, and samples in a frame. */
const HERTZ = [44100, 48000, 32000], SAMPLES = 1152;
/** The numbers in a frame are written in one of these codes, and this is the largest one that each of them has. */
const LARGEST = [0, 1, 2, 2, 0, 3, 3, 5, 5, 5, 7, 7, 7, 15, 0, 15, ...[1, 2, 3, 4, 6, 8, 10, 13, 4, 5, 6, 7, 8, 9, 11, 13].map(more => 14 + 2 ** more)];

export interface Sound {
  seconds: number;
  /** How loud each frame is. Only makes sense compared to the others. */
  loudness: number[];
}

export function readMp3(file: Uint8Array): Sound {
  /** Some bits, as a number. */
  const bits = (byte: number, from: number, many: number) => {
    let n = 0;
    for (let i = from; i < from + many; i++) n = n * 2 + ((file[byte + (i >> 3)] >> (7 - (i & 7))) & 1);
    return n;
  };

  const loudness: number[] = [];
  let seconds = 0, at = 0;
  // First comes who made it, a picture of the cover, and so on. How much there is of that is written down in sevens of bits.
  if (String.fromCharCode(...file.subarray(0, 3)) === 'ID3') at = 10 + file.subarray(6, 10).reduce((sum, n) => sum * 128 + n, 0);
  while (at + 40 < file.length) {
    const rate = RATES[bits(at, 16, 4)], hertz = HERTZ[bits(at, 20, 2)];
    // A frame starts with eleven ones, and then the numbers for MPEG 1 and layer 3.
    if (bits(at, 0, 15) !== 0b111_1111_1111_1101 || !rate || !hertz) {
      at++;
      continue;
    }
    const channels = bits(at, 24, 2) === 3 ? 1 : 2, about = at + (bits(at, 15, 1) ? 4 : 6), first = channels === 1 ? 18 : 20;
    let sum = 0;
    // It has two halves, with 59 bits about every channel in each.
    for (let i = 0; i < 2 * channels; i++) {
      const from = first + 59 * i, codes = bits(about, from + 33, 1) ? [37, 42] : [34, 39, 44];
      const largest = Math.max(...codes.map(code => LARGEST[bits(about, from + code, 5)]));
      sum += (largest ** (4 / 3) * 2 ** (bits(about, from + 21, 8) / 4)) ** 2;
    }
    loudness.push(Math.sqrt(sum));
    seconds += SAMPLES / hertz;
    at += Math.floor((SAMPLES / 8) * 1000 * rate / hertz) + bits(at, 22, 1);
  }
  if (!loudness.length) throw new Error('is not an MP3 of the usual kind (MPEG 1, layer 3)');
  return { seconds, loudness };
}

/** The same in fewer steps, from 0 to 1, where 1 is the loudest one. */
export function inSteps(loudness: readonly number[], many: number): number[] {
  const steps = Array.from({ length: many }, (_, i) => {
    const from = Math.floor((i / many) * loudness.length), part = loudness.slice(from, Math.max(from + 1, Math.floor(((i + 1) / many) * loudness.length)));
    return part.reduce((sum, n) => sum + n, 0) / part.length;
  });
  const most = Math.max(...steps) || 1;
  return steps.map(step => step / most);
}
