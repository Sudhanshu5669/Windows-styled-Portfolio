import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { profile } from '../src/config/profile';
import type { Moment } from '../src/plate/figure';
import { byAge, entries, entryOf, label, MOST, readPeriod, type Entry } from '../src/plate/figures/banyan/entries';
import { thickness, Tree, type Wood } from '../src/plate/figures/banyan/tree';

const AGES = Array.from({ length: 101 }, (_, i) => i / 100);
/** Other lives the tree has to have room for: just a degree, today's, a long career, and a very full page. */
const LIVES: [string, number[]][] = [
  ['one entry', [12]],
  ['two entries', [40, 3]],
  ['the profile', byAge(entries, new Date(2026, 11, 23)).map(({ months }) => months)],
  ['ten long jobs', [48, ...Array.from({ length: 10 }, () => 60)]],
  ['forty entries', [48, 60, 60, 36, 24, 12, ...Array.from({ length: 34 }, () => 0)]],
];

describe('what the trunks stand for', () => {
  test('everything on the experience page has one', () => {
    const { experience, education, hackathons, trunks } = profile;
    const page = [...experience, ...education, ...hackathons];
    expect(entries.slice(page.length)).toEqual(trunks.map(name => ({ name })));
    // Pointing at an entry finds its trunk, unless that says something else.
    page.forEach((item, i) => {
      const { name, trunk = name } = entries[i];
      expect(entryOf(item), name).toBe(trunk === name ? i : -1);
    });
    expect(entryOf({})).toBe(-1);
  });

  test('periods', () => {
    expect(readPeriod('Aug 2023 - May 2027')).toEqual({ began: 2023 * 12 + 7, ends: 2027 * 12 + 4 });
    expect(readPeriod('June 2026 - Present')).toEqual({ began: 2026 * 12 + 5, ends: Infinity });
    for (const wrong of ['2023 - 2027', 'Aug 2023', 'May 2027 - Aug 2023', 'Present - Present', '']) {
      expect(() => readPeriod(wrong)).toThrow(`profile.ts: the period "${wrong}" should look like`);
    }
  });

  const now = new Date(2026, 11, 23), at = (name: string, period?: string): Entry => ({ name, ...(period && readPeriod(period)) });

  test('the first one began first, and then the longest come first', () => {
    const list = [at('hackathon'), at('new job', 'Oct 2026 - Present'), at('degree', 'Aug 2023 - May 2027'), at('long job', 'Jan 2024 - Dec 2025'), at('certificate'), at('next job', 'Jan 2027 - Present')];
    expect(byAge(list, now).map(({ entry, months }) => [entry.name, months])).toEqual([
      ['degree', 40], ['long job', 23], ['new job', 2], ['hackathon', 0], ['certificate', 0], ['next job', 0],
    ]);
  });

  test('labels', () => {
    const say = (name: string, period?: string) => label(byAge([at(name, period)], now)[0], now);
    expect(say('Intern', 'May 2026 - Present')).toBe('Intern. 7 months, and still growing.');
    expect(say('Intern', 'Nov 2026 - Present')).toBe('Intern. 1 month, and still growing.');
    expect(say('Intern', 'Dec 2026 - Present')).toBe('Intern. Just planted.');
    expect(say('Degree', 'Aug 2023 - May 2027')).toBe('Degree. 3 years, and still growing.');
    expect(say('Job', 'Jan 2022 - Jan 2024')).toBe('Job. 2 years.');
    expect(say('A hackathon')).toBe('A hackathon.');
    // What profile.ts has for a trunk is all it says.
    const own = { ...at('Degree', 'Aug 2023 - May 2027'), trunk: 'Just this' };
    expect(label(byAge([own], now)[0], now)).toBe('Just this.');
    expect(say('Senior Software Engineer, Payments and Risk', 'May 2026 - Present')).toBe('Senior Software Engineer… 7 months, and still growing.');
  });

  test('labels fit next to the caption', () => {
    for (const aged of byAge([...entries, at('x'.repeat(90), 'May 2020 - Present'), at('A certificate with a name that goes on and on and on, for ever')], now)) {
      expect(label(aged, now).length, label(aged, now)).toBeLessThanOrEqual(MOST);
    }
  });
});

describe.each(LIVES)('a tree for %s', (_, months) => {
  const tree = new Tree(months), { rig, wood, trunks, girth, crown } = tree;
  const joint = (i: number) => [...rig.joints.subarray(i * 4, i * 4 + 4)];
  const end = ({ curve }: Wood) => joint(curve.last);
  beforeEach(() => tree.pose(1));

  test('has a trunk for every entry, and a root that is still in the air', () => {
    expect(trunks).toHaveLength(months.length + 1);
    const heights = trunks.map(({ wood }) => Math.min(...[wood.curve.first, wood.curve.last].map(i => joint(i)[1])));
    const open = heights.pop()!;
    for (const height of heights) expect(Math.abs(height)).toBeLessThan(0.02);
    expect(open).toBeGreaterThan(0.15);
  });

  test('has the first trunk in the middle, and room for all the others', () => {
    expect(trunks[0].x).toBe(0);
    const sorted = trunks.slice(0, -1).sort((a, b) => a.x - b.x);
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i].x - sorted[i].thick, `trunk ${i} from the left`).toBeGreaterThan(sorted[i - 1].x + sorted[i - 1].thick);
    }
  });

  test('has thicker trunks for what took longer', () => {
    const [, ...others] = trunks.slice(0, -1).map(({ thick }) => thick);
    expect(others).toEqual([...others].sort((a, b) => b - a));
  });

  test('comes from a seed', () => {
    tree.pose(0);
    for (const { curve } of wood) {
      for (let i = curve.first; i <= curve.last; i++) expect(Math.hypot(...joint(i).slice(0, 3))).toBeLessThan(0.08);
    }
    for (let i = crown.first; i <= crown.last; i++) expect(joint(i)[3]).toBe(0);
    for (let i = girth.first; i <= girth.last; i++) expect(joint(i)[1]).toBe(0);
  });

  // Dots that end up nowhere never come back. It takes wood without any length or thickness for that.
  test('can be drawn at any age', () => {
    for (const age of AGES) {
      tree.pose(age);
      expect(rig.joints.every(Number.isFinite), `at ${age}`).toBe(true);
      for (const { curve } of wood) {
        expect(joint(girth.first + curve.id)[0], `thickness at ${age}`).toBeGreaterThan(0.001);
        for (let i = curve.first; i < curve.last; i++) {
          const a = joint(i), b = joint(i + 1);
          expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), `length at ${age}`).toBeGreaterThan(1e-5);
        }
      }
    }
  });

  test('grows without jumps', () => {
    let before = new Float32Array(rig.joints.length);
    for (const age of AGES) {
      tree.pose(age);
      const after = rig.joints.slice();
      if (age) for (let i = 0; i < girth.first * 4; i++) expect(Math.abs(after[i] - before[i]), `at ${age}`).toBeLessThan(0.1);
      before = after;
    }
  });

  test('comes back the same after going back to the seed', () => {
    const today = rig.joints.slice();
    for (const age of [0.4, 0, 0.7, 1]) tree.pose(age);
    expect(rig.joints).toEqual(today);
  });

  test('has no more joints than any graphics card takes', () => {
    expect(rig.joints.byteLength).toBeLessThanOrEqual(16384);
  });

  test('stays between the dotted lines', () => {
    // On a wide screen, that's how much room there is to the right of the trunk (see `beside`).
    for (let i = crown.first; i <= crown.last; i++) {
      const [x, , z, size] = joint(i);
      expect(((Math.abs(x) + size * 1.12) * 4.2) / (4.2 - z)).toBeLessThan(1.2);
    }
    for (const { wood } of trunks) expect(Math.abs(end(wood)[0])).toBeLessThan(1.1);
  });
});

test('trunks get thicker every month, until they are as thick as they get', () => {
  for (let months = 1; months < 50; months++) expect(thickness(months)).toBeGreaterThan(thickness(months - 1));
  expect(thickness(1000)).toBeLessThan(0.18);
});

describe('watching it', () => {
  const live = new Float32Array(4);
  let plant: typeof import('../src/plate/figures/banyan');
  /** Watches it for so many seconds. */
  const watch = (seconds: number, moment: Partial<Moment> = {}) => {
    const project = (x: number, y: number) => ({ x, y, zoom: 1 });
    for (let i = 0; i < seconds * 60; i++) plant.banyan.live!({ dt: 1 / 60, still: false, pressed: false, pointer: null, project, ...moment } as Moment, live);
    return plant.banyanNote(false);
  };
  beforeEach(async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 23), toFake: ['Date'] });
    vi.resetModules();
    plant = await import('../src/plate/figures/banyan');
  });
  afterEach(() => { vi.useRealTimers(); });

  const HINT = 'Point at a trunk, or press and hold for the seed.', press = { pressed: true, pointer: { x: 0, y: 0.9 } };

  test('it grows up by itself, and is grown at once without motion', () => {
    expect(watch(0.1)).toBe(HINT);
    expect(live[0]).toBeLessThan(0.6);
    watch(4);
    expect(live[0]).toBe(1);
  });

  test('it is grown at once without motion', () => {
    watch(0.1, { still: true });
    expect(live[0]).toBe(1);
  });

  test('holding goes back to the seed, and letting go grows the tree again', () => {
    watch(5);
    expect(watch(0.2, press)).toBe(HINT);
    expect(live[0]).toBe(1);
    expect(watch(0.5, press)).toBe('Keep holding.');
    expect(watch(1.8, press)).toBe('Split the seed. What do you see?');
    expect(live[0]).toBe(0);
    expect(watch(3, press)).toBe('“Nothing, sir.”');
    expect(watch(3)).toBe('And out of that nothing came the whole tree.');
    expect(watch(5)).toBe(HINT);
    expect(live[0]).toBe(1);
  });

  test('pressing next to it does nothing, not even when that ends on the tree', () => {
    watch(5);
    const title = { pressed: true, pointer: { x: -1.5, y: 1.4 } };
    expect(watch(2, title)).toBe(HINT);
    expect(watch(2, press)).toBe(HINT);
    expect(live[0]).toBe(1);
    watch(0.1);
    expect(watch(2, press)).toBe('Split the seed. What do you see?');
  });

  test('pointing at an entry lights up a trunk of its own', () => {
    watch(5);
    const lit = new Set(entries.map(({ name, trunk = name }, i) => {
      expect(plant.pointAt(i)).toBe(true);
      expect(plant.pointAt(i)).toBe(false);
      expect(watch(0.1)).toContain(trunk);
      return live[1];
    }));
    expect(lit.size).toBe(entries.length);
    plant.pointAt(-1);
    expect(watch(0.1)).toBe(HINT);
    expect(live[1]).toBe(-1);
  });

  test('so does pointing at the trunk, and a tap lasts for a while', () => {
    watch(5);
    const { trunks } = new Tree(byAge(entries, new Date()).map(({ months }) => months)), open = trunks[trunks.length - 1];
    expect(watch(0.1, { pointer: { x: 0, y: 0.3 } })).toContain(profile.education[0].degree);
    expect(watch(0.1, { pointer: { x: trunks[1].x, y: 0.3 } })).toContain(profile.experience[0].title);
    expect(watch(0.1, { pointer: { x: open.x, y: 0.4 } })).toBe(`Still in the air. ${profile.status}.`);
    expect(watch(0.1, { pointer: { x: open.x, y: 0.05 } })).toBe(HINT);
    expect(watch(0.1, { pointer: { x: 0, y: 1 } })).toBe(HINT);
    watch(0.1, { pointer: { x: 0, y: 0.3 } });
    expect(watch(3)).not.toBe(HINT);
    expect(watch(2)).toBe(HINT);
  });

  test('its notes are short', () => {
    expect(HINT.length).toBeLessThanOrEqual(MOST);
    expect(`Still in the air. ${profile.status}.`.length).toBeLessThanOrEqual(MOST);
    expect(plant.banyanNote(true)).toBe('Tap a trunk, or press and hold for the seed.');
  });
});
