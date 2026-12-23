import { clamp } from '../../maths';
import { ADVANCE } from '../monitor/font';
import { KEY, LIT, TYPED } from './parts';
import { numbers, Piece, reserve, rounded, type Pen } from './pieces';
import type { Now, Thing } from './thing';

// A keyboard that types by itself. Every letter comes from the key it's on, and what it can't type without shift, it
// types with shift.

/** The keys from left to right, with their widths. One without a width is as wide as a letter. */
const LAYOUT = [
  '` 1 2 3 4 5 6 7 8 9 0 - = back:2',
  'tab:1.5 q w e r t y u i o p [ ] \\:1.5',
  'caps:1.75 a s d f g h j k l ; \' enter:2.25',
  'shift:2.25 z x c v b n m , . / shift:2.75',
  'ctrl:1.25 win:1.25 alt:1.25 space:6.25 alt:1.25 fn:1.25 menu:1.25 ctrl:1.25',
];
const UNIT = 0.0405;

interface Key {
  name: string;
  x: number;
  y: number;
  wide: number;
}

export const KEYS: Key[] = LAYOUT.flatMap((row, i) => {
  let x = -7.5;
  return row.split(' ').map((key): Key => {
    const [, name, wide = '1'] = /^(.+?)(?::([\d.]+))?$/.exec(key)!;
    x += Number(wide);
    return { name, x: (x - Number(wide) / 2) * UNIT, y: (2 - i) * UNIT, wide: Number(wide) * UNIT };
  });
});
const keyFor = (name: string) => KEYS.findIndex(key => key.name === name);

/** What needs shift, and the key it's on. */
const SHIFTED: Record<string, string> = { '!': '1', '?': '/' };

/** A letter on the line above the keyboard: where it is, and from when until when. */
interface Cell {
  slot: number;
  character: string;
  from: number;
  to: number;
}

/** What it types, over and over: which keys go down and when, and what you can read because of it. */
export const SCRIPT = (() => {
  const presses: { key: number; at: number }[] = [], cells: Cell[] = [], line: Cell[] = [];
  let time = 0.7;
  const press = (name: string) => presses.push({ key: keyFor(name), at: time });
  const wait = (seconds: number) => { time += seconds; };
  const type = (words: string) => [...words].forEach((character, i) => {
    if (SHIFTED[character]) {
      press('shift');
      wait(0.07);
    }
    press(character === ' ' ? 'space' : SHIFTED[character] ?? character);
    const cell = { slot: line.length, character, from: time, to: Infinity };
    line.push(cell);
    cells.push(cell);
    wait(0.13 + 0.05 * ((i * 3) % 4));
  });
  const erase = (count: number) => {
    for (let i = 0; i < count; i++) {
      press('back');
      line.pop()!.to = time;
      wait(0.1);
    }
  };
  type('it works!');
  wait(1.3);
  erase(1);
  wait(0.5);
  type('?');
  wait(1.6);
  erase(9);
  wait(0.5);
  type('hello world');
  wait(2.2);
  erase(11);
  return { presses, cells: cells.filter(cell => cell.character !== ' '), long: time + 0.6 };
})();

/** How large a dot of the font is, and where the line starts. */
const LETTER = 0.0058, LEFT = (-11 * ADVANCE * LETTER) / 2;

const board = new Piece(), line = new Piece(), cursor = new Piece();
const down = reserve(Math.ceil(KEYS.length / 4)), shown = reserve(Math.ceil(SCRIPT.cells.length / 4));

function draw(pen: Pen): void {
  const wide = 15 * UNIT + 0.022, high = 5 * UNIT + 0.022;
  pen.box(board.row, wide, high, 0.03, 0.014);
  pen.cover(board.row, wide, high, 0.03, 0);

  KEYS.forEach(({ name, x, y, wide }, order) => {
    const w = wide - 0.0068, h = UNIT - 0.0068, edge = rounded(w, h, 0.006);
    pen.line(KEY, t => {
      const [ex, ey] = edge(t);
      return [x + ex, y + ey, 0.027];
    }, { order, b: 1 }, 0.006);
    // The front of the cap, which gets lower when the key goes down.
    const front = y - h / 2 - 0.0022, size = 0.0029;
    pen.path(KEY, [[x - w / 2, front, 0.0165], [x + w / 2, front, 0.0165]], { order, tone: 0.75 }, 0.0072);
    if (pen.fine && /^[a-z]$/.test(name)) {
      pen.text(KEY, name.toUpperCase(), x - 2 * size, y, 0.027, size, { order, b: 1, tone: 0.55 });
    }
  });

  SCRIPT.cells.forEach(({ slot, character }, order) => {
    pen.text(TYPED, character, LEFT + slot * ADVANCE * LETTER, 0, 0, LETTER, { order });
  });
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 9; j++) pen.dot(LIT, [i * LETTER, (j - 4) * LETTER, 0], { order: cursor.row }, [0, 0.16, 0]);
  }
}

function pose({ seat, time, tug }: Now): void {
  const now = time % SCRIPT.long;
  const yaw = 0.12 * Math.sin(time * 0.4) + tug * 0.5, sway = 0.02 * Math.sin(time * 0.31);
  board.put(0, -0.035, 0, 1, yaw, -0.78 + 0.05 * Math.sin(time * 0.53), 0.06 + sway).inside(seat).look(1);
  line.put(0, 0.155, 0.02, 1, 0, 0, sway).inside(seat).look(1);

  // Down quickly, and up again a little slower.
  numbers.fill(0, down * 4, down * 4 + KEYS.length);
  for (const { key, at } of SCRIPT.presses) {
    const i = down * 4 + key, since = now - at + 0.045;
    numbers[i] = Math.max(numbers[i], clamp(Math.min(since / 0.045, (0.24 - since) / 0.12), 0, 1));
  }
  SCRIPT.cells.forEach(({ from, to }, i) => { numbers[shown * 4 + i] = now >= from && now < to ? 1 : 0; });

  // The cursor stands behind the last letter. It blinks as soon as nobody types.
  const done = SCRIPT.presses.filter(({ at }) => at <= now), idle = now - (done.at(-1)?.at ?? 0);
  const slot = done.reduce((sum, { key }) => sum + ({ back: -1, shift: 0 }[KEYS[key].name] ?? 1), 0);
  cursor.put(LEFT + slot * ADVANCE * LETTER, 0, 0).inside(line).look(idle % 1 < 0.5 ? 1 : 0);
}

export const keyboard: Thing = { wide: [0.7, 0.7], draw, pose };
export const KEYBOARD = { row: board.row, line: line.row, down, shown };
