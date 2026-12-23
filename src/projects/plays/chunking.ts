// How DocChat cuts up a document. `split` is the same as splitTextIntoChunks in its PDFService.js.

export interface Chunk {
  text: string;
  /** How much of its beginning was already in the one before. */
  shared: number;
}

export function split(text: string, size: number, overlap: number): Chunk[] {
  const chunks: Chunk[] = [];
  let start = 0, before = 0;
  while (start < text.length) {
    let end = start + size;
    if (end < text.length) {
      const sentence = Math.max(text.lastIndexOf('.', end), text.lastIndexOf('?', end), text.lastIndexOf('!', end));
      if (sentence > start + size / 2) end = sentence + 1;
    }
    const piece = text.substring(start, end), chunk = piece.trim();
    if (chunk) chunks.push({ text: chunk, shared: Math.max(0, Math.min(before, end) - start - (piece.length - piece.trimStart().length)) });
    before = end;
    start = end - overlap;
  }
  return chunks;
}

const COMMON = new Set('a an and are as at be by can do does for from has have how i if in is it its my of on or that the then this to was what when who will with you your'.split(' '));
const wordsOf = (text: string) => (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(word => !COMMON.has(word)).map(word => word.replace(/(ing|ed|s)$/, ''));

/**
 * How alike a question and a chunk are: the cosine between how often each word is in them. The real thing compares the
 * vectors of an embedding model, so it also finds a chunk that says the same in other words. This one can't.
 */
export function alike(question: string, chunk: string): number {
  const count = (words: string[]) => words.reduce((map, word) => map.set(word, (map.get(word) ?? 0) + 1), new Map<string, number>());
  const a = count(wordsOf(question)), b = count(wordsOf(chunk));
  const size = (map: Map<string, number>) => Math.hypot(...map.values());
  let dot = 0;
  for (const [word, n] of a) dot += n * (b.get(word) ?? 0);
  return dot ? dot / (size(a) * size(b)) : 0;
}

export const DOCUMENT =
  'The library is open from nine to six, except on Sundays. You can borrow up to five books at a time. A book can stay with you for three weeks. ' +
  'If nobody else is waiting for it, you can renew it twice, at the desk or on the website. A late book costs two rupees a day. ' +
  'The fine never gets higher than the price of the book. Lost books have to be paid for, and there is no fine on top of that. ' +
  'The reading room is upstairs. It has forty seats and it is quiet up there, so please take phone calls outside. ' +
  'Laptops are welcome, and every seat has a socket. Members can bring one guest. Membership is free for students. ' +
  'Everyone else pays three hundred rupees a year. To join, bring a photo and something that shows where you live.';

export const QUESTIONS = ['What does a late book cost?', 'Where can I use my laptop?', 'Is membership free for students?'];
