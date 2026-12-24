import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { minutesOf } from '../src/blog/markdown';
import { articleText } from '../src/config/agentsText';
import { shownProjects } from '../src/config/profile';
import { allArticles, hiddenArticles, partsOf, plainText } from '../src/projects/articles';
import { DIAGRAMS } from '../src/projects/diagrams';
import { BODY, LABEL, plan, type Plan, type Rect, sketch, textWidth, TITLE } from '../src/projects/layout';
import { AGENTS, columnOf, reduce, SAMPLE, tierOf } from '../src/projects/plays/board';
import { joinRoom, roomMessage, START } from '../src/projects/plays/chat';
import { alike, DOCUMENT, QUESTIONS, split } from '../src/projects/plays/chunking';
import { DOTS, PICTURES, scattered, step } from '../src/projects/plays/dots';
import { score } from '../src/projects/plays/levels';
import { FACTS, fused, STAGES } from '../src/projects/plays/ranking';
import { clock, dice, pickSources, randomMinutes } from '../src/projects/plays/schedule';
import { addWorker, BATCH, isBusy, push, removeWorker, START as TOPIC, tick, type Topic } from '../src/projects/plays/topic';
import { cheapest, STEPS, VOICEBOTS } from '../src/projects/plays/voicebots';
import { slugOf } from '../src/projects/slug';

// The hidden ones have to be ready to come back at any time, so they're checked like the others.
const shown = allArticles(), articles = [...shown, ...hiddenArticles()];
const embeds = articles.flatMap(({ slug, markdown }) => partsOf(markdown).flatMap(part => ('text' in part ? [] : [{ slug, ...part }])));

describe('the pages about projects', () => {
  test('every project that is shown has one, in the same order', () => {
    expect(shown.map(({ project }) => project.name)).toEqual(shownProjects.map(project => project.name));
    expect(new Set(articles.map(({ slug }) => slug)).size).toBe(articles.length);
  });

  test('no file is left over', () => {
    expect(fs.readdirSync('content/projects').sort()).toEqual(articles.map(({ slug }) => `${slug}.md`).sort());
  });

  test.each(articles.map(article => [article.slug, article] as const))('%s explains itself with a diagram and something to try', (slug, { markdown, description }) => {
    const mine = embeds.filter(embed => embed.slug === slug);
    // The small picture in the list is the first one you see on the page.
    expect(mine[0]).toMatchObject({ kind: 'diagram', name: slug });
    expect(mine.some(({ kind }) => kind === 'play')).toBe(true);
    expect(minutesOf(markdown)).toBeGreaterThan(1);
    // Two lines at most, so that the drawing below it stays where it is on every page.
    expect(description.length).toBeLessThan(135);
    expect(markdown).not.toMatch(/\]\((diagram|play):[^)]*\)[^\r\n]/);
  });

  test('every diagram and everything to play with is used once', () => {
    const plays = [...fs.readFileSync('src/projects/plays/index.tsx', 'utf8').matchAll(/(\w+): [A-Z]\w+[,;\s}]/g)].map(([, name]) => name);
    const used = (kind: string) => embeds.filter(embed => embed.kind === kind).map(({ name }) => name).sort();
    expect(used('diagram')).toEqual(Object.keys(DIAGRAMS).sort());
    expect(used('play')).toEqual(plays.filter(name => name !== 'Record').sort());
  });

  test('turn into text without leaving anything behind', () => {
    for (const article of articles) {
      const text = articleText(article);
      expect(text).toContain(`# ${article.project.name}`);
      expect(text).toContain('Diagram: ');
      expect(text).not.toMatch(/undefined|\]\((diagram|play):/);
    }
    expect(plainText('One.\n\n![Try it.](play:mood)\n\nTwo.')).toBe('One.\n\nTwo.');
  });

  test('have an address without anything strange in it', () => {
    expect(slugOf('DocChat RAG')).toBe('docchat-rag');
    expect(slugOf('  C++ & me!')).toBe('c-me');
  });
});

describe('diagrams', () => {
  const NARROW = 348;
  const drawings: [string, Plan][] = Object.entries(DIAGRAMS).flatMap(([name, spec]): [string, Plan][] => [
    [`${name}, wide`, plan(spec, spec.wide, 672)],
    [`${name}, narrow`, plan(spec, spec.narrow, NARROW)],
    [`${name}, small`, sketch(spec, 168, 105, 11)],
  ]);
  const overlap = (a: Rect, b: Rect, by = 0) =>
    a.x + by < b.x + b.w && b.x + by < a.x + a.w && a.y + by < b.y + b.h && b.y + by < a.y + a.h;

  test.each(Object.entries(DIAGRAMS))('%s is described properly', (_, { boxes, lines, wide, narrow }) => {
    const ids = Object.keys(boxes).sort();
    for (const rows of [wide, narrow].map(grid => grid.map(row => row.split(' ')))) {
      expect(new Set(rows.map(row => row.length)).size).toBe(1);
      expect([...new Set(rows.flat())].filter(id => id !== '.').sort()).toEqual(ids);
      // A box has to be a rectangle, like in CSS.
      for (const id of ids) {
        const cells = rows.flatMap((row, y) => row.flatMap((cell, x) => (cell === id ? [[x, y]] : [])));
        const span = (i: number) => Math.max(...cells.map(c => c[i])) - Math.min(...cells.map(c => c[i])) + 1;
        expect(cells.length, id).toBe(span(0) * span(1));
      }
    }
    expect(lines.flatMap(([from, to]) => [from, to]).filter(id => !boxes[id])).toEqual([]);
    expect(Object.values(boxes).filter(box => box.main)).toHaveLength(1);
  });

  test.each(drawings)('%s: nothing is in the way of anything else', (_, { width, height, boxes, lines }) => {
    for (const box of boxes) {
      expect(box.x >= 0 && box.y >= 0 && box.x + box.w <= width + 0.01 && box.y + box.h <= height + 0.01, box.id).toBe(true);
      expect(boxes.filter(other => other !== box && overlap(box, other)).map(other => other.id), box.id).toEqual([]);
    }
    for (const { from, to, points, label } of lines) {
      points.slice(1).forEach(([bx, by], i) => {
        const [ax, ay] = points[i];
        const line = { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(ax - bx), h: Math.abs(ay - by) };
        expect(line.w + line.h, `${from} to ${to} is too short to see`).toBeGreaterThan(width > 200 ? 25 : 8);
        expect(boxes.filter(box => overlap(line, box, 0.01)).map(box => box.id), `${from} to ${to}`).toEqual([]);
      });
      if (!label) continue;
      const wide = textWidth(label.text, LABEL), x = label.x - { start: 0, middle: wide / 2, end: wide }[label.anchor];
      const words = { x, y: label.y - LABEL * 0.8, w: wide, h: LABEL };
      expect(boxes.filter(box => overlap(words, box)).map(box => box.id), label.text).toEqual([]);
    }
  });

  test.each(drawings.filter(([name]) => !name.endsWith('small')))('%s: the text fits', (_, { boxes }) => {
    for (const { id, title, body, w, h } of boxes) {
      for (const line of title) expect(textWidth(line, TITLE.size), `${id}: ${line}`).toBeLessThan(w - 12);
      for (const line of body) expect(textWidth(line, BODY.size), `${id}: ${line}`).toBeLessThan(w - 12);
      expect(title.length * TITLE.line + body.length * BODY.line, id).toBeLessThan(h);
    }
  });
});

describe('what you can play with', () => {
  test('devstory: a ticket is ready once everything it needs is done, and failing twice calls for a stronger agent', () => {
    const at = (count: number) => {
      const tickets = reduce(SAMPLE.slice(0, count));
      return Object.fromEntries(tickets.map(ticket => [ticket.id, `${columnOf(ticket, tickets)} ${tierOf(ticket)}`]));
    };
    expect(at(5)).toEqual({ 'LS-1': 'Ready 3', 'LS-2': 'Backlog 2', 'LS-3': 'Backlog 2', 'LS-4': 'Backlog 1' });
    expect(at(7)).toMatchObject({ 'LS-1': 'Done 3', 'LS-2': 'Ready 2', 'LS-3': 'Ready 2', 'LS-4': 'Backlog 1' });
    expect(at(11)).toMatchObject({ 'LS-3': 'Ready 2' });
    expect(at(13)).toMatchObject({ 'LS-3': 'Ready 3' });
    expect(Object.values(at(SAMPLE.length)).every(state => state.startsWith('Done'))).toBe(true);
    // Nobody starts something that isn't ready, or that they aren't strong enough for.
    SAMPLE.forEach((event, i) => {
      if (event.type !== 'ticket.started') return;
      const tickets = reduce(SAMPLE.slice(0, i)), ticket = tickets.find(t => t.id === event.ticketId)!;
      expect(columnOf(ticket, tickets)).toBe('Ready');
      expect(AGENTS[event.agent]).toBeGreaterThanOrEqual(tierOf(ticket));
    });
  });

  test('Applier-2: a README full of the right words wins every search, and the reranker sees through it', () => {
    const first = STAGES.map(({ scores }) => FACTS[scores.indexOf(Math.max(...scores))].kind);
    expect(first).toEqual(['readme', 'readme', 'readme', 'code']);
    const last = STAGES.at(-1)!.scores;
    expect(FACTS[last.indexOf(Math.min(...last))].kind).toBe('readme');
    expect(fused(1, 2)).toBeCloseTo(1 / 61 + 1 / 62, 10);
    expect(fused(3, undefined)).toBeCloseTo(1 / 63, 10);
  });

  test('DocChat: chunks end at a sentence, share what they should and lose nothing', () => {
    for (const [size, overlap] of [[220, 50], [120, 0], [400, 100], [120, 50]]) {
      const chunks = split(DOCUMENT, size, overlap);
      expect(chunks.every(({ text }) => text.length <= size + 1)).toBe(true);
      // Spaces at the ends are cut off on purpose, so those don't count.
      expect(chunks.map(({ text, shared }) => text.slice(shared)).join('').replace(/\s/g, '')).toBe(DOCUMENT.replace(/\s/g, ''));
    }
    // Every question finds something, at any setting.
    for (const question of QUESTIONS) for (const size of [120, 220, 400]) {
      expect(Math.max(...split(DOCUMENT, size, 40).map(({ text }) => alike(question, text)))).toBeGreaterThan(0);
    }
  });

  test('Mind Space: the score uses the weights of the app', () => {
    expect(score([10, 10, 0, 0, 0])).toBeCloseTo(10);
    expect(score([0, 0, 10, 10, 10])).toBeCloseTo(-10);
    expect(score([7, 5, 2, 4, 1])).toBeCloseTo(3.9);
  });

  test('Termi-Chat: only the others in the room get a message, and an empty room is gone', () => {
    const [a, b, c] = START.sockets.map(socket => socket.id);
    expect(START.rooms).toEqual({ tea: 2, chess: 1 });
    const said = roomMessage(START, a, 'hi').sockets.map(({ screen }) => screen.at(-1));
    expect(said).toEqual(['> hi', `[${a.slice(0, 4)}]: hi`, 'Joined room chess']);
    expect(joinRoom(START, c, 'tea').rooms).toEqual({ tea: 3 });
    expect(joinRoom(START, b, 'chess').rooms).toEqual({ tea: 1, chess: 2 });
  });

  test('This website: every dot has settled when the drawing stops', () => {
    for (const { places } of PICTURES) {
      expect(places).toHaveLength(DOTS);
      expect(places.every(([x, y]) => Math.abs(x) <= 1 && Math.abs(y) <= 1)).toBe(true);
      const dots = scattered();
      for (let since = 0; since < 3; since += 0.004) dots.forEach((dot, i) => step(dot, places[i], since, 0.004));
      expect(Math.max(...dots.map((dot, i) => Math.hypot(dot.x - places[i][0], dot.y - places[i][1])))).toBeLessThan(0.005);
    }
  });

  test('Claims: more workers are faster, and no claim is lost or done twice when they come and go', () => {
    const finish = (topic: Topic, change = (now: Topic) => now) => {
      for (let i = 0; i < 2000 && isBusy(topic); i++) topic = tick(change(topic));
      return topic;
    };
    const three = finish(TOPIC), six = finish([1, 2, 3].reduce(addWorker, TOPIC));
    expect([three.done, six.done]).toEqual([BATCH, BATCH]);
    expect(six.steps).toBeLessThan(three.steps * 0.6);

    // Every claim is in exactly one place, whoever leaves in the middle of one.
    const random = dice(3);
    const restless = finish(TOPIC, now => {
      const next = random() < 0.4 ? removeWorker(now) : now.workers.length < 5 ? addWorker(now) : now;
      const open = [...next.waiting, ...next.workers.flatMap(worker => worker.claim ?? [])];
      expect(new Set(open).size).toBe(open.length);
      expect(open.length + next.done).toBe(BATCH);
      return next;
    });
    expect(restless.done).toBe(BATCH);

    // Without workers they just wait.
    const nobody = [1, 2, 3].reduce(removeWorker, tick(TOPIC));
    expect(tick(tick(nobody)).waiting).toHaveLength(BATCH);
    expect(push(three)).toMatchObject({ done: 0, steps: 0, pushed: 2 * BATCH });
  });

  test('Voicebot: there are as many as the page says, and it picks the cheapest that is good enough', () => {
    const [stt, llm, tts] = STEPS.map(({ models }) => models.length);
    expect([stt, llm, tts, stt + llm + tts, VOICEBOTS.length]).toEqual([7, 6, 6, 19, 252]);
    const best = cheapest(800, 7)!;
    expect(best.delay <= 800 && best.quality >= 7).toBe(true);
    expect(VOICEBOTS.filter(bot => bot.delay <= 800 && bot.quality >= 7 && bot.cost < best.cost - 1e-9)).toEqual([]);
    expect(cheapest(350, 9)).toBeUndefined();
  });

  test('Auto-Slop: a rolled day keeps its distance, and no kind comes twice before all have been', () => {
    const kinds = ['a', 'b', 'c', 'd'];
    for (let seed = 0; seed < 300; seed++) {
      const random = dice(seed), count = 1 + (seed % 12), picks = pickSources(kinds, count, random);
      expect(picks).toHaveLength(count);
      for (let i = 0; i + 4 <= count; i += 4) expect(new Set(picks.slice(i, i + 4)).size).toBe(4);
      const minutes = randomMinutes(count, 0, 1439, 120, random);
      expect(minutes).toHaveLength(count);
      expect(minutes.every((minute, i) => minute >= 0 && minute <= 1439 && (!i || minute - minutes[i - 1] >= Math.min(120, Math.floor(1439 / (count - 1)))))).toBe(true);
    }
    expect(pickSources([], 3, dice(1))).toEqual([]);
    expect(randomMinutes(0, 0, 1439, 45, dice(1))).toEqual([]);
    expect([clock(0), clock(754), clock(1439)]).toEqual(['00:00', '12:34', '23:59']);
  });
});
