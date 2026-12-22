import { clamp } from '../../../maths';
import { ADVANCE, LINE } from '../font';
import { LEFT, type Act, type Add } from '../screen';
import { part } from './motion';

// What you see: a few lines of code, and a question. At the very end it gets its answer.

const LINES = [
  'const ask = async q => {',
  '  let pages = search(q);',
  '  return write(q, pages);',
  '};',
];
export const QUESTION = 'what\'s under here?';
const CALL = `> ask("${QUESTION}")`;
const ANSWER = 'switches, all the way down';
const TOP = 33, ASK = TOP - 5.5 * LINE, REPLY = ASK - 1.5 * LINE;

function terminal(add: Add) {
  const lines = LINES.map((line, i) => add(pen => pen.text(line, LEFT, TOP - i * LINE, { grows: true })));
  const ask = add(pen => pen.text(CALL, LEFT, ASK, { grows: true }));
  const reply = add(pen => pen.text(ANSWER, LEFT, REPLY, { grows: true }));
  const cursor = add(pen => pen.block(0, -4, 4, 4));

  /** How much has been typed of the code, the question and the answer, from 0 to 1. */
  return (code: number, asked: number, replied: number, t: number) => {
    lines.forEach((line, i) => line.put(0, 0, clamp(code * LINES.length - i, 0, 1)));
    ask.put(0, 0, asked);
    reply.put(0, 0, replied, 1);
    const typing = (asked > 0 && asked < 1) || (replied > 0 && replied < 1);
    const [words, done, y] = replied > 0 ? [ANSWER, replied, REPLY] : [CALL, asked, ASK];
    cursor.put(LEFT + Math.floor(done * words.length + 0.01) * ADVANCE + 1, y, typing || t % 0.9 < 0.5 ? 1 : 0, 1);
  };
}

export function code(add: Add): Act {
  const type = terminal(add);
  return {
    name: 'ask.js',
    note: 'It looks like a few lines of code.',
    long: 4.6,
    best: 3.9,
    pose: t => type(part(t, 0.1, 1.3), part(t, 1.7, 1.7), 0, t),
  };
}

export function answer(add: Add): Act {
  const type = terminal(add);
  return {
    name: 'ask.js',
    note: 'And that’s what you see.',
    long: 4.6,
    best: 3.9,
    pose: t => type(1, 1, part(t, 0.8, 1.5), t),
  };
}
