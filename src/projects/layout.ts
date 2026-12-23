import type { Box, Spec } from './diagrams';

// Works out where the boxes and lines of a diagram go. A box takes the places its name has in the grid, and its rows are as
// high as their text needs. Lines are straight where they can be, and otherwise turn one corner.

export interface Rect { x: number; y: number; w: number; h: number }

export interface Placed extends Box, Rect {
  id: string;
  /** Its name and text, one item for every line. */
  title: string[];
  body: string[];
}

export interface Line {
  from: string;
  to: string;
  /** Where it goes, corner by corner. */
  points: [number, number][];
  label?: { text: string; x: number; y: number; anchor: 'start' | 'middle' | 'end' };
}

export interface Plan { width: number; height: number; boxes: Placed[]; lines: Line[] }

export const TITLE = { size: 17, line: 21 }, BODY = { size: 14.5, line: 19 }, LABEL = 14;
const PAD = 13, LID = 7;

// How wide letters are in Mukta, as a share of the size. Being a little too wide does no harm.
const NARROW = /[iljtfrI.,:;'’!|()/]/, WIDE = /[mwMW@]/, LARGE = /[A-Z0-9_]/;
const widthOf = (char: string) => (char === ' ' ? 0.24 : NARROW.test(char) ? 0.33 : WIDE.test(char) ? 0.86 : LARGE.test(char) ? 0.64 : 0.56);
export const textWidth = (text: string, size: number) => [...text].reduce((sum, char) => sum + widthOf(char), 0) * size;

/** Breaks a text into lines that fit. */
export function wrap(text: string | undefined, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const word of text?.split(' ') ?? []) {
    const longer = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && textWidth(longer, size) <= width) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

const cellsOf = (rows: string[]) => rows.map(row => row.trim().split(/\s+/));

/** The first and last row and column of every box. */
function spansOf(rows: string[]): Map<string, { top: number; bottom: number; left: number; right: number }> {
  const spans = new Map<string, { top: number; bottom: number; left: number; right: number }>();
  cellsOf(rows).forEach((cells, row) => cells.forEach((id, column) => {
    if (id === '.') return;
    const span = spans.get(id) ?? { top: row, bottom: row, left: column, right: column };
    spans.set(id, { top: Math.min(span.top, row), bottom: Math.max(span.bottom, row), left: Math.min(span.left, column), right: Math.max(span.right, column) });
  }));
  return spans;
}

/** Where two stretches overlap, or undefined if they don't. */
function middle(a: number, aLength: number, b: number, bLength: number): number | undefined {
  const from = Math.max(a, b), to = Math.min(a + aLength, b + bLength);
  return to > from ? (from + to) / 2 : undefined;
}

/** From the edge of one box to the edge of the other. `aside` moves it over, for two lines between the same boxes. */
export function route(a: Rect, b: Rect, aside = 0): [number, number][] {
  const x = middle(a.x, a.w, b.x, b.w), y = middle(a.y, a.h, b.y, b.h);
  const down = b.y > a.y, right = b.x > a.x;
  if (x !== undefined) return [[x + aside, down ? a.y + a.h : a.y], [x + aside, down ? b.y : b.y + b.h]];
  if (y !== undefined) return [[right ? a.x + a.w : a.x, y + aside], [right ? b.x : b.x + b.w, y + aside]];
  const corner: [number, number] = [b.x + b.w / 2, a.y + a.h / 2];
  return [[right ? a.x + a.w : a.x, corner[1]], corner, [corner[0], down ? b.y : b.y + b.h]];
}

export function plan(spec: Spec, rows: string[], width: number): Plan {
  const grid = cellsOf(rows), columns = grid[0].length, spans = spansOf(rows);
  // Three in a row leaves space for words on the lines, but not on a phone.
  const gapX = columns !== 3 ? 40 : width > 500 ? 78 : 14, gapY = 42;
  const cell = (width - gapX * (columns - 1)) / columns;

  const texts = new Map([...spans].map(([id, { left, right }]) => {
    const box = spec.boxes[id], room = (right - left + 1) * (cell + gapX) - gapX - 2 * PAD;
    const title = wrap(box.name, TITLE.size, room), body = wrap(box.text, BODY.size, room);
    return [id, { title, body, needs: 2 * PAD - 4 + title.length * TITLE.line + body.length * BODY.line + (box.kind === 'store' ? LID : 0) }];
  }));
  const heights = grid.map((_, row) => Math.max(48, ...[...spans].filter(([, s]) => s.top === row && s.bottom === row).map(([id]) => texts.get(id)!.needs)));
  // One that spans several rows may still need more than those have.
  for (const [id, { top, bottom }] of spans) {
    const has = heights.slice(top, bottom + 1).reduce((sum, h) => sum + h, 0) + gapY * (bottom - top);
    heights[bottom] += Math.max(0, texts.get(id)!.needs - has);
  }
  const tops = heights.map((_, row) => heights.slice(0, row).reduce((sum, h) => sum + h + gapY, 0));

  const boxes = [...spans].map(([id, { top, bottom, left, right }]): Placed => ({
    ...spec.boxes[id], id, title: texts.get(id)!.title, body: texts.get(id)!.body,
    x: left * (cell + gapX), y: tops[top], w: (right - left + 1) * (cell + gapX) - gapX, h: tops[bottom] + heights[bottom] - tops[top],
  }));

  const at = (id: string) => boxes.find(box => box.id === id)!;
  const lines = spec.lines.map(([from, to, text]): Line => {
    const back = spec.lines.some(([a, b]) => a === to && b === from), first = from < to;
    const points = route(at(from), at(to), back ? (first ? -11 : 11) : 0);
    if (!text) return { from, to, points };
    const [[ax, ay], [bx, by]] = points.slice(-2), upright = ax === bx;
    const left = back && first;
    return {
      from, to, points,
      label: upright
        ? { text, x: ax + (left ? -10 : 10), y: (ay + by) / 2 + 5, anchor: left ? 'end' : 'start' }
        : { text, x: (ax + bx) / 2, y: ay + (back && !first ? 19 : -9), anchor: 'middle' },
    };
  });

  return { width, height: tops.at(-1)! + heights.at(-1)!, boxes, lines };
}

/** The small picture in the list of projects: the same diagram without any words. */
export function sketch({ boxes: about, lines, wide }: Spec, width: number, height: number, margin: number): Plan {
  const columns = cellsOf(wide)[0].length, gap = columns > 3 ? 12 : 17, rowGap = 12;
  const cell = (width - 2 * margin - gap * (columns - 1)) / columns;
  const row = Math.min(26, (height - 2 * margin - rowGap * (wide.length - 1)) / wide.length);
  const top = (height - row * wide.length - rowGap * (wide.length - 1)) / 2;
  const boxes = [...spansOf(wide)].map(([id, s]): Placed => ({
    ...about[id], id, title: [], body: [],
    x: margin + s.left * (cell + gap), y: top + s.top * (row + rowGap),
    w: (s.right - s.left + 1) * (cell + gap) - gap, h: (s.bottom - s.top + 1) * (row + rowGap) - rowGap,
  }));
  const at = (id: string) => boxes.find(box => box.id === id)!;
  return {
    width, height, boxes,
    lines: lines.map(([from, to]) => {
      const back = lines.some(([a, b]) => a === to && b === from);
      return { from, to, points: route(at(from), at(to), back ? (from < to ? -3 : 3) : 0) };
    }),
  };
}

/** The same diagram for someone who can't see it. */
export function inWords({ boxes, lines }: Spec): string {
  const name = (id: string) => boxes[id].name;
  const about = Object.values(boxes).map(box => (box.text ? `${box.name} (${box.text})` : box.name));
  return `${about.join(', ')}. ${lines.map(([from, to, label]) => `${name(from)} → ${name(to)}${label ? ` (${label})` : ''}`).join(', ')}.`;
}
