import fs from 'node:fs';
import { describe, expect, test } from 'vitest';
import { profile } from '../src/config/profile';
import type { Moment } from '../src/plate/figure';
import { figureFor } from '../src/plate/figures';
import { ACTS } from '../src/plate/figures/monitor/acts';
import { adds } from '../src/plate/figures/monitor/acts/gates';
import { pixels, read } from '../src/plate/figures/monitor/acts/network';
import { shortest } from '../src/plate/figures/monitor/acts/path';
import { DATABASE, DOWN, schedule, SERVERS } from '../src/plate/figures/monitor/acts/servers';
import { passes } from '../src/plate/figures/monitor/acts/sort';
import { bit, NAME } from '../src/plate/figures/monitor/acts/switches';
import { CASING, RASTER, SPARE, THING } from '../src/plate/figures/monitor/parts';
import { DOT, HIGH, things, WIDE } from '../src/plate/figures/monitor/screen';
import { RANGE, seeded, Stipple, STRIDE } from '../src/plate/stipple';

const names = ACTS.map(({ act }, i) => [act.name, i] as const);

/** The dots of an act, each with its 16 bytes. */
function layOut(index: number, dots = 16000) {
  const s = new Stipple(dots, 7);
  figureFor('monitor', index).build(s);
  const view = new DataView(s.finish());
  return Array.from({ length: dots }, (_, i) => {
    const at = i * STRIDE, place = (n: number) => (view.getInt16(at + n, true) / 32767) * RANGE;
    return {
      part: view.getUint8(at + 12), x: place(0), y: place(2), tone: view.getUint8(at + 13), thing: view.getUint8(at + 15),
      bytes: [0, 4, 8, 12].map(n => view.getUint32(at + n, true)).join(),
    };
  });
}

describe.each([16000, 12000])('with %i dots', count => {
  const first = layOut(0, count);

  // A drawing that runs out of dots leaves things out without a word.
  test.each(names)('%s has all of its dots', (_, index) => {
    expect(layOut(index, count).some(dot => dot.part === SPARE)).toBe(true);
  });

  test.each(names)('the monitor stays put when %s comes on', (_, index) => {
    const dots = layOut(index, count), shared = (part: number) => part === CASING || part === RASTER;
    expect(dots.filter((dot, i) => (shared(dot.part) || shared(first[i].part)) && dot.bytes !== first[i].bytes)).toEqual([]);
  });
});

// The acts all use the same numbers, and the next ones are made while the first one is on the screen.
test.each(names)('the screen stays as it is while %s is being made', (_, index) => {
  ACTS[0].act.pose(2);
  const before = things.slice();
  layOut(index);
  expect(things).toEqual(before);
});

test.each(names)('nothing in %s leaves the screen', (_, index) => {
  const { act } = ACTS[index], dots = layOut(index).filter(dot => dot.part === THING && dot.tone > 10);
  for (let t = 0; t < act.long; t += 0.15) {
    act.pose(t);
    let farX = 0, farY = 0;
    for (const { thing, x, y } of dots) {
      const [px, py, ax, ay, bx, by, show] = things.subarray(thing * 8, thing * 8 + 8);
      if (show < 0.01) continue;
      farX = Math.max(farX, Math.abs(px + x * ax + y * bx));
      farY = Math.max(farY, Math.abs(py + x * ay + y * by));
    }
    // The picture fades out just before the edge.
    expect(farX, `width at ${t}`).toBeLessThan((WIDE / 2) * DOT * 0.976);
    expect(farY, `height at ${t}`).toBeLessThan((HIGH / 2) * DOT * 0.976);
  }
});

// Its edges line up with the text, and that only works while its box is exactly as large as it is.
test('its box on the page has the proportions of the drawing', () => {
  const [wide, high] = figureFor('monitor').camera.fit, css = fs.readFileSync('src/site/site.css', 'utf8');
  expect(Number(/aspect-ratio: ([\d.]+)/.exec(css)?.[1])).toBeCloseTo(wide / high, 2);
});

// site.css has room for two lines of it.
test.each(names)('the note about %s is short enough', (_, index) => {
  expect(ACTS[index].act.note.length).toBeLessThan(75);
});

test('the acts follow each other by themselves, and a press goes to the next one', () => {
  const monitor = figureFor('monitor'), moment = { dt: 1 / 60, since: 5, still: false } as Moment;
  const seen: number[] = [];
  for (let i = 0; seen.length <= ACTS.length && i < 60 * 120; i++) {
    const act = monitor.turn!(moment);
    if (act !== seen[seen.length - 1]) seen.push(act);
  }
  expect(seen).toEqual([...ACTS.keys(), 0]);

  monitor.tap!();
  expect(monitor.turn!(moment)).toBe(1);
  // Without motion it waits for the next press.
  for (let i = 0; i < 60 * 60; i++) expect(monitor.turn!({ ...moment, still: true })).toBe(1);
});

// It would be a shame if any of it were made up.
describe('what is on the screen is true', () => {
  test('the network reads every digit', () => {
    for (let digit = 0; digit < 10; digit++) {
      const layers = read(pixels(String(digit)));
      expect(layers[layers.length - 1][digit]).toBeGreaterThan(0.95);
    }
  });

  test('the sort sorts, and never undoes what it has done', () => {
    const random = seeded(1);
    for (let round = 0; round < 20; round++) {
      const numbers = Array.from({ length: 32 }, (_, i) => i).sort(() => random() - 0.5);
      passes(numbers).forEach((slots, pass) => {
        const row: number[] = [];
        slots.forEach((slot, n) => { row[slot] = n; });
        expect([...row].sort((a, b) => a - b)).toEqual(Array.from({ length: 32 }, (_, i) => i));
        for (let i = 1; i < 32; i++) if (i % 2 ** pass) expect(row[i]).toBeGreaterThan(row[i - 1]);
      });
    }
  });

  test('the shortest path is the shortest one', () => {
    const random = seeded(2);
    for (let round = 0; round < 20; round++) {
      const nodes = Array.from({ length: 9 }, () => ({ x: random() * 100, y: random() * 100 }));
      const roads = nodes.flatMap((_, i) => nodes.slice(0, i).map((_, j) => [i, j] as const)).filter(() => random() < 0.4);
      // Try every road again and again until nothing gets any shorter.
      const far = nodes.map((_, i) => (i ? Infinity : 0));
      for (let i = 0; i < nodes.length; i++) {
        for (const [a, b] of [...roads, ...roads.map(([a, b]) => [b, a])]) {
          far[b] = Math.min(far[b], far[a] + Math.hypot(nodes[a].x - nodes[b].x, nodes[a].y - nodes[b].y));
        }
      }
      shortest(nodes, roads, 0).far.forEach((way, i) => {
        if (far[i] === Infinity) expect(way).toBe(Infinity);
        else expect(way).toBeCloseTo(far[i], 6);
      });
    }
  });

  test('every request gets done, and none of them by a server that is down', () => {
    const free = new Map<string, number>(), stays: { place: string; from: number; to: number; server: number }[] = [];
    for (const legs of schedule()) {
      expect(legs[legs.length - 1].to).toEqual(DATABASE);
      legs.slice(1).forEach(({ start }, i) => {
        const { to: [x, y], end } = legs[i], server = SERVERS.findIndex(([sx, sy]) => y === sy && Math.abs(x - sx) < 20);
        if (server >= 0 && start - end > 0.2) stays.push({ place: `${x} ${y}`, from: end, to: start, server });
      });
    }
    expect(stays.length).toBeGreaterThan(30);
    for (const { place, from, to, server } of stays.sort((a, b) => a.from - b.from)) {
      if (server === DOWN.server) expect(to <= DOWN.from + 0.4 || from >= DOWN.to).toBe(true);
      // One at a time in each of its places.
      expect(from).toBeGreaterThanOrEqual(free.get(place) ?? 0);
      free.set(place, to);
    }
  });

  test('the gates add', () => {
    for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
      const [sum, carry] = adds(a, b);
      expect(carry * 2 + sum).toBe(a + b);
    }
  });

  test('the switches spell a name', () => {
    const letters = [...NAME].map((_, n) => String.fromCharCode(parseInt([0, 1, 2, 3, 4, 5, 6, 7].map(i => bit(n, i)).join(''), 2)));
    expect(letters.join('')).toBe(profile.name.split(' ')[0].toUpperCase());
  });
});
