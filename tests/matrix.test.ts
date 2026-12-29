import { describe, expect, test } from 'vitest';
import { profile } from '../src/config/profile';
import { fetchFigure, figureFor } from '../src/plate/figures';
import { WIDEST } from '../src/plate/figures/closing';
import { orbit, pace, rainAt, RISE, shot, when } from '../src/plate/figures/matrix/camera';
import { COMES, isCats, prowl } from '../src/plate/figures/matrix/cat';
import { DEEP, EDGE, FIRST_GAP, HIGH, HOME, HOUSES, LAST, leftOf, LETTER, NAMES, packColumns, rightOf, topOf, WIDE } from '../src/plate/figures/matrix/city';
import { AGAIN, bodyAt, COILS, DRY, END, ENDS, FAILS, FLIES, GRAVITY, LANDS, LEAPS, LEAVES, STARTS, TALL, THUD, WAVE, WHOLE } from '../src/plate/figures/matrix/course';
import { columnsFor, laySides, layMiddle, need, RUNNER, SHOWS } from '../src/plate/figures/matrix/layout';
import { dress } from '../src/plate/figures/matrix/outfit';
import { CELL, DOTS, HANGING, HIDING, LONGEST, ROWS, SIDE, STREET } from '../src/plate/figures/matrix/parts';
import { skirt } from '../src/plate/figures/matrix/coat';
import { arms, head, legs, POSES, rig, run, shoes, STRIDE, take, torso } from '../src/plate/figures/matrix/runner';
import { HAZE, NUMBERS, sight, tell } from '../src/plate/figures/matrix/story';
import { FIRST_NAME, packSymbols, packTexts, RECIPE, SPACE, SYMBOLS } from '../src/plate/figures/matrix/symbols';
import { MOST_DOTS } from '../src/plate/figures/monitor/font';
import { FULL_SIZE, outwards, Stipple, STRIDE as BYTES } from '../src/plate/stipple';

await fetchFigure('matrix');
const { sides, joints } = figureFor('matrix');

const steps = (from: number, to: number, count: number) => Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
/** Half the width of a phone, of a phone on its side, of a laptop and of the widest window there can be. */
const WINDOWS = [1.65, 3, 4.4, WIDEST];

/** The house somebody is over, if any. */
const below = (x: number) => HOUSES.findIndex(house => x > leftOf(house) && x < rightOf(house));

/** What the shader is told at this moment. It only looks at the first half of it. */
function at(time: number, more: Partial<Parameters<typeof tell>[1]> = {}): Float32Array {
  const out = new Float32Array(joints!.length / 2);
  tell(out, { time, held: 0, turned: 0, pointer: { x: 0, y: 0 }, near: 0, half: 4.4, still: false, ...more });
  return out;
}

describe('the symbols', () => {
  /** Reads them back, the way the shader does. */
  const dots = (symbol: number) => {
    const all = packSymbols();
    return Array.from({ length: MOST_DOTS }, (_, k) => (all[symbol * 4 + Math.floor(k / 5)] >>> (6 * (k % 5))) & 63).filter(spot => spot < 40);
  };
  const texts = new Uint8Array(packTexts().buffer);

  test('are a recipe that somebody could read', () => {
    expect([...texts.subarray(0, FIRST_NAME)].map(i => SYMBOLS[i]).join('')).toBe(RECIPE);
  });

  test('of a sign are the name of its house', () => {
    NAMES.forEach((name, i) => {
      expect(name.length, name).toBeLessThanOrEqual(LONGEST);
      const letters = [...texts.subarray(FIRST_NAME + i * LONGEST, FIRST_NAME + (i + 1) * LONGEST)];
      expect(letters.map(symbol => (symbol === SPACE ? ' ' : SYMBOLS[symbol])).join('').trimEnd()).toBe(name);
    });
  });

  test('have a dot for each of theirs', () => {
    expect(SYMBOLS.length).toBeLessThan(SPACE);
    SYMBOLS.forEach((symbol, i) => expect(dots(i).length, symbol).toBeGreaterThan(0));
    // In the rain there is only room for so many.
    for (const symbol of new Set(RECIPE)) expect(dots(SYMBOLS.indexOf(symbol)).length, symbol).toBeLessThanOrEqual(DOTS);
  });

  test('of the rain are mirrored, and the ones on a sign are not', () => {
    const rain = dots(SYMBOLS.indexOf('2')), sign = dots(SYMBOLS.lastIndexOf('2'));
    expect(SYMBOLS.lastIndexOf('2')).toBeGreaterThan(SYMBOLS.indexOf('2'));
    expect(rain.map(spot => (4 - Math.floor(spot / 8)) * 8 + (spot % 8)).sort()).toEqual([...sign].sort());
  });
});

describe('the city', () => {
  test('has a house for every project, in the same order', () => {
    expect(HOUSES.slice(HOME, LAST + 1).map(({ name }) => name)).toEqual(['hello, world', ...profile.projects.map(({ name }) => name)]);
    for (const house of HOUSES) if (house.name) expect(house.name.length * LETTER, house.name).toBeLessThan(rightOf(house) - leftOf(house));
  });

  test('has a gap after every house, and the first one is the widest', () => {
    const gaps = HOUSES.slice(1).map((house, i) => house.from - HOUSES[i].from - HOUSES[i].wide);
    expect(HOUSES[HOME].from + HOUSES[HOME].wide).toBe(0);
    expect(gaps[HOME]).toBe(FIRST_GAP);
    gaps.forEach((gap, i) => { if (i !== HOME) expect(gap).toBeLessThan(FIRST_GAP); });
    expect(Math.min(...gaps)).toBeGreaterThan(8);
  });

  test('tells the shader which column is whose', () => {
    const bytes = new Uint8Array(packColumns().buffer);
    expect(HOUSES.length).toBeLessThan(256);
    HOUSES.forEach((house, i) => {
      for (let c = house.from; c < house.from + house.wide; c++) expect(bytes[c - EDGE]).toBe(i + 1);
      expect(bytes[house.from + house.wide - EDGE] || 0).toBe(0);
    });
  });
});

describe('its dots', () => {
  test.each([1, 0.75])('are enough for everything that anybody can see at %f of the full size', scale => {
    // Phones have fewer of them, and only draw them if they are on their side and very small. No phone is wider than that.
    const half = scale < 1 ? 4.2 : WIDEST;
    const middle = new Stipple(FULL_SIZE * scale, 7), rest = new Stipple(Math.round(sides!.dots * scale), 7, scale, outwards);
    layMiddle(middle);
    laySides(rest);
    const columns = new Map<number, number>(), houses = new Map<number, number>();
    for (const s of [middle, rest]) {
      const view = new DataView(s.finish()), visible = s === middle ? s.count : s.before(half + 0.3);
      for (let i = 0; i < visible * BYTES; i += BYTES) {
        const part = view.getUint8(i + 12), column = Math.round((view.getInt16(i + 6, true) / 32767) * 1000), house = view.getUint8(i + 15);
        if (part === CELL) columns.set(column, (columns.get(column) ?? 0) + 1);
        if (part === SIDE) houses.set(house, (houses.get(house) ?? 0) + 1);
      }
    }
    const reach = columnsFor(half);
    for (let c = -reach; c <= reach; c++) expect(columns.get(c), `column ${c}`).toBe(ROWS * (DOTS + HIDING));
    expect([...houses.keys()].sort()).toEqual(SHOWS.flatMap((wide, i) => (half > wide ? [i] : [])));
  });

  test('are no more than it needs', () => {
    expect(need(FULL_SIZE, 1)).toBeLessThanOrEqual(sides!.dots);
    expect(need(FULL_SIZE, 1)).toBeGreaterThan(sides!.dots * 0.95);
    expect(HANGING / 1000).toBeLessThan(1);
  });

  test.each([1, 0.75])('are enough for the runner and the cat at %f of the full size', scale => {
    const s = new Stipple(FULL_SIZE * scale, 7);
    dress(s);
    expect(s.count - s.left).toBeLessThan(RUNNER * scale);
  });
});

describe('the picture', () => {
  /** Where a place in the city is in the picture, and how far away. The same sums as in the shader. */
  const project = ({ lens: [cy, sy, cp, sp], x, y, far, zoom, up }: ReturnType<typeof sight>, [a, b, c]: number[]) => {
    const [dx, dy, dz] = [a - x, b - y, c - bodyLane], near = sy * dx + cy * dz, away = far - sp * dy - cp * near, k = (far * zoom) / away;
    return { x: (cy * dx - sy * dz) * k, y: (cp * dy - sp * near) * k + up, away };
  };
  const bodyLane = at(0)[6];

  test.each(WINDOWS)('has every house and every column of it in a window that is %f to either side', half => {
    const reach = columnsFor(half);
    for (const turned of [-1, -0.6, -0.3, 0, 0.3, 0.6, 1]) {
      for (const held of turned ? [0.4, 1] : [0, 1]) {
        // From when you can see them until they take off, also in the middle of the second jump.
        for (const t of [...steps(DRY + 1.2, FLIES, 50), ...steps(LEAPS + 0.24, LEAPS + 0.55, 12)]) {
          const view = sight(t, { held, turned, half });
          const shows = (place: number[]) => { const p = project(view, place); return p.away > 0.4 && p.away < HAZE * 0.96 && Math.abs(p.x) < half && Math.abs(p.y) < 1.1; };
          HOUSES.forEach((house, i) => {
            const slot = i - view.first;
            if (slot < 0 || slot >= STREET || SHOWS[slot] >= half) {
              const missing = steps(leftOf(house), rightOf(house), 8).some(x => shows([x, topOf(house), 0]) || shows([x, topOf(house), -DEEP * WIDE]));
              expect(missing, `house ${i} at ${t}, ${turned}`).toBe(false);
            }
            for (let c = house.from; c < house.from + house.wide; c += 3) {
              if (Math.abs(c - view.column) <= reach) continue;
              // The last ones disappear in the haze.
              expect(Math.abs((c + 0.5) * WIDE - view.middle) > view.reach - 0.15 || !shows([(c + 0.5) * WIDE, topOf(house) - 0.5, 0]), `column ${c} at ${t}, ${turned}`).toBe(true);
            }
          });
        }
      }
    }
  });

  test('has the coat on the runner and the cat on its feet, from whichever side you look at them', () => {
    const joint = (out: Float32Array, i: number) => [...out.subarray((NUMBERS + i) * 4, (NUMBERS + i) * 4 + 3)], count = rig.joints.length / 8;
    const cats = Array.from({ length: count }, (_, i) => i).filter(isCats), body = new Set([torso, head, ...arms, ...legs, ...shoes].flatMap(({ first, last }) => Array.from({ length: last - first + 1 }, (_, i) => first + i)));
    for (const t of [6.4, 15, LEAPS + 0.4, 21, 24, 27.3]) {
      for (const turned of [-1, 0, 0.8]) {
        const out = at(t, { held: turned ? 1 : 0, turned }), waist = joint(out, torso.first + 1);
        const apart = (i: number) => Math.hypot(...joint(out, i).map((x, k) => x - waist[k]));
        // Whatever isn't the cat's and isn't a part of the body has to be the coat, and that is only so long.
        for (let i = 0; i < count; i++) if (!isCats(i)) expect(apart(i), `joint ${i} at ${t}, ${turned}`).toBeLessThan(body.has(i) ? TALL : TALL * 0.7);
        const [first] = cats;
        for (const i of cats) expect(Math.hypot(...joint(out, i).map((x, k) => x - joint(out, first)[k]))).toBeLessThan(TALL * 0.6);
      }
    }
  });

  test('goes on without a jump when the story starts again', () => {
    // Where a symbol of the rain is, and how much light it gets.
    const symbol = (out: Float32Array, column: number, row: number) => {
      const [, , , , x, y] = out, [, , across, down, clock, , , first] = out.subarray(12);
      return [(column - across + 0.5) * WIDE - x, -(row - down + 0.5) * HIGH - y, clock, first, ...out.subarray(0, 4), ...out.subarray(7, 12)];
    };
    expect(when(END - 0.001).round).toBe(0);
    expect(when(END + 0.001).round).toBe(1);
    const round = END - when(END).t;
    for (const [n, half] of [[0, 1.65], [1, 4.4], [2, WIDEST]]) {
      const [before, after] = [-1e-4, 1e-4].map(by => at(END + n * round + by, { half })), [a, b] = [before, after].map(out => symbol(out, before[12] + before[14], before[13] + before[15]));
      a.forEach((x, i) => expect(b[i], `number ${i}`).toBeCloseTo(x, 2));
      // The same columns and rows of it are there, too.
      expect(after[12] + after[14]).toBe(before[12] + before[14]);
      expect(after[13] + after[15]).toBe(before[13] + before[15]);
    }
    expect(Number.isInteger(RISE)).toBe(true);
    expect((ENDS - STARTS) / WIDE).toBeCloseTo(Math.round((ENDS - STARTS) / WIDE), 6);
  });

  test('only turns around them while time stands still', () => {
    expect(orbit(LEAPS)).toBe(0);
    expect(orbit(LANDS[HOME + 1])).toBe(0);
    expect(Math.max(...steps(LEAPS, LANDS[HOME + 1], 200).map(orbit))).toBeGreaterThan(0.99);
    for (const t of steps(0, END, 2000)) if (orbit(t) > 0) expect(pace(t)).toBeLessThan(1);
    expect(pace(LEAPS)).toBe(1);
    expect(Math.min(...steps(LEAPS, LANDS[HOME + 1], 200).map(pace))).toBeLessThan(0.1);
  });
});

describe('the story', () => {
  test('has everything in it, one after the other', () => {
    const times = [DRY, FAILS, THUD, AGAIN, WHOLE, LEAPS, ...LANDS.filter(Boolean), COILS, FLIES, WAVE, LEAVES, END];
    times.slice(1).forEach((time, i) => expect(time).toBeGreaterThan(times[i]));
    expect(END).toBeLessThan(60);
  });

  test('lets them fall the first time, and make it the second time', () => {
    const [first, second] = [bodyAt(THUD - 0.01), bodyAt(LANDS[HOME + 1])];
    expect(below(first.x)).toBe(-1);
    expect(first.y).toBeLessThan(-3);
    expect(below(second.x)).toBe(HOME + 1);
    expect(second.y).toBeCloseTo(topOf(HOUSES[HOME + 1]), 5);
    // Both times they start from the same place, and just before the edge.
    expect(bodyAt(FAILS).x).toBeCloseTo(bodyAt(LEAPS).x, 5);
    expect(below(bodyAt(LEAPS).x)).toBe(HOME);
  });

  test('takes them over every roof', () => {
    for (let i = HOME + 1; i <= LAST; i++) {
      const { x, y } = bodyAt(LANDS[i]);
      expect(below(x), HOUSES[i].name).toBe(i);
      expect(y).toBeCloseTo(topOf(HOUSES[i]), 5);
    }
    expect(bodyAt(FLIES).x).toBe(ENDS);
    expect(below(ENDS)).toBe(LAST);
  });

  test('never has them walk through a roof, or be in two places', () => {
    let before = bodyAt(0);
    for (const t of steps(0, END, 6000).slice(1)) {
      const now = bodyAt(t), house = below(now.x);
      if (house >= 0) expect(now.y, `at ${t}`).toBeGreaterThan(topOf(HOUSES[house]) - 1e-6);
      // They are gone when they turn up again.
      if (t < THUD || t > AGAIN) expect(Math.hypot(now.x - before.x, now.y - before.y), `at ${t}`).toBeLessThan(0.06);
      before = now;
    }
  });

  test('has their feet stay where they are while they are on the ground', () => {
    const ankle = (n: number) => { take(run(n), { x: 0, y: 0, z: 0 }); const j = legs[0].last * 4; return [...rig.joints.subarray(j, j + 3)]; };
    // For a fifth of the time between two steps of the right foot, it goes back as fast as they go forward.
    const [x] = ankle(0.001), [later] = ankle(0.2);
    expect(x - later).toBeCloseTo(0.199 * STRIDE, 1);
    for (const n of steps(0.001, 0.1, 10)) expect(ankle(n)[1]).toBeLessThan(0.08);
  });

  test('draws nothing of them that is longer than it should be', () => {
    for (const pose of [...Object.values(POSES), ...steps(0, 1, 20).map(n => run(n))]) {
      take(pose, { x: 0, y: 0, z: 0 });
      const bone = (a: number, b: number) => Math.hypot(...[0, 1, 2].map(k => rig.joints[a * 4 + k] - rig.joints[b * 4 + k]));
      for (const { first } of legs) for (const i of [0, 1]) expect(bone(first + i, first + i + 1)).toBeCloseTo(0.245, 5);
      for (const { first } of arms) expect(bone(first, first + 1)).toBeCloseTo(0.165, 5);
    }
  });
});

describe('the coat', () => {
  /** Plays the story from when they come back, with this many pictures a second, and says where the middle of the hem is and what it hangs from. */
  const play = (rate: number, until: number) => {
    for (let t = THUD + 0.01 / rate; t < until; t += pace(t) / rate) at(t);
    at(until);
    const joint = (i: number) => [...rig.joints.subarray(i * 4, i * 4 + 3)], hems = skirt.map(({ last }) => joint(last));
    return { hems, hem: [0, 1, 2].map(k => hems.reduce((sum, p) => sum + p[k], 0) / hems.length), waist: joint(torso.first + 1), feet: legs.map(({ last }) => joint(last)) };
  };

  test('does the same on every screen, and in every round', () => {
    const [slow, fast, again] = [play(50, LEAPS + 0.4), play(144, LEAPS + 0.4), play(72, LEAPS + 0.4)];
    slow.hems.forEach((p, i) => p.forEach((x, k) => {
      expect(fast.hems[i][k]).toBeCloseTo(x, 5);
      expect(again.hems[i][k]).toBeCloseTo(x, 5);
    }));
  });

  test('flies out behind them in the middle of the second jump, while everybody is looking', () => {
    for (const since of [0.26, 0.33, 0.4, 0.5]) {
      const { hem, waist, feet } = play(60, LEAPS + since), [x, y] = [hem[0] - waist[0], hem[1] - waist[1]];
      const [foot] = feet.sort((a, b) => a[0] - b[0]), leg = (foot[1] - waist[1]) * (x / (foot[0] - waist[0]));
      expect(x).toBeLessThan(-0.3);
      // It covers the leg that is stretched out back there, but it doesn't stick to it. If this fails, look for another GUST in coat.ts.
      expect(y - leg, `${since}`).toBeGreaterThan(0.03);
    }
  });

  test('looks the same for somebody who only gets one picture', () => {
    const { hems } = play(60, LEAPS + 0.33);
    at(0);
    at(LEAPS + 0.33, { still: true });
    skirt.forEach(({ last }, i) => hems[i].forEach((x, k) => expect(rig.joints[last * 4 + k]).toBeCloseTo(x, 5)));
  });

  test('is never any longer than it is, and never gets through the roof', () => {
    for (const t of [...steps(0.5, FAILS, 40), ...steps(WHOLE, FLIES + 2, 160)]) {
      at(t);
      for (const { first, last } of skirt) {
        let long = 0;
        for (let i = first; i < last; i++) long += Math.hypot(...[0, 1, 2].map(k => rig.joints[i * 4 + k] - rig.joints[i * 4 + 4 + k]));
        expect(long, `at ${t}`).toBeLessThan(0.6);
        const [x, y] = rig.joints.subarray(last * 4, last * 4 + 2), house = HOUSES[below(x * TALL)];
        if (house && t < FLIES && Math.abs(x * TALL - bodyAt(t).x) < 0.1) expect(y * TALL, `at ${t}`).toBeGreaterThan(topOf(house) - 0.03);
      }
    }
  });
});

describe('the cat', () => {
  const pass = COMES[1] - COMES[0], where = (t: number) => prowl(t, 0);

  test('does exactly the same twice', () => {
    for (const s of steps(0, pass - 0.001, 800)) {
      const first = where(COMES[0] + s), bones = [...rig.joints], second = where(COMES[1] + s);
      expect(first === null, `after ${s}`).toBe(second === null);
      if (!first || !second) continue;
      expect(second.x).toBeCloseTo(first.x, 9);
      expect(second.y).toBeCloseTo(first.y, 9);
      rig.joints.forEach((x, i) => { if (isCats(Math.floor(i / 4))) expect(x).toBeCloseTo(bones[i], 5); });
    }
  });

  test('comes from outside of the picture, and leaves it again', () => {
    for (const [begins, ends] of [[COMES[0], COMES[1] - 0.001], [COMES[1], COMES[1] + pass - 0.001]]) {
      for (const [t, side] of [[begins, -1], [ends, 1]]) {
        const cat = where(t), { x, far, zoom } = shot(t);
        // In the widest window, too. Or it's gone altogether.
        if (cat) expect(side * (cat.x - x) * zoom, `at ${t}`).toBeGreaterThan(WIDEST * (1 - 0.3 / far) + 0.2);
      }
    }
    expect(where(COMES[0] - 0.01)).toBeNull();
    expect(where(END - 1)).toBeNull();
  });

  test('sits down next to them, and shows them how it is done just before they try', () => {
    [FAILS, LEAPS].forEach((tries, i) => {
      const sits = steps(COMES[i], tries, 2000).filter((t, k, all) => k && where(t)!.x === where(all[k - 1])!.x), jumps = steps(COMES[i], tries + 1, 4000).findLast(t => below(where(t)!.x) === HOME)!;
      expect(sits.length).toBeGreaterThan(100);
      const middle = sits[sits.length >> 1], apart = Math.abs(where(middle)!.x - bodyAt(middle).x);
      if (!i) { expect(apart).toBeGreaterThan(0.1); expect(apart).toBeLessThan(TALL); }
      expect(jumps).toBeLessThan(tries);
      expect(below(where(jumps + 1)!.x)).toBe(HOME + 1);
    });
  });

  test('is always on a roof or in the air', () => {
    for (const s of steps(0, pass + 8, 3000)) {
      const cat = where(COMES[1] + s);
      if (!cat) continue;
      const house = HOUSES[below(cat.x)];
      if (house) expect(cat.y).toBeGreaterThan(topOf(house) - 1e-6);
      else {
        // Over a gap it's higher than both roofs would be, or on its way down to the lower one.
        const next = HOUSES.findIndex(one => leftOf(one) >= cat.x), [a, b] = [HOUSES[next - 1], HOUSES[next]].map(topOf);
        expect(cat.y).toBeGreaterThan(Math.min(a, b));
      }
    }
  });

  test('only looks wrong the second time', () => {
    const wrong = steps(0, END, 6000).filter(t => where(t)?.wrong);
    expect(wrong.length).toBeGreaterThan(20);
    expect(wrong[0]).toBeGreaterThan(COMES[1]);
    expect(wrong.at(-1)! - wrong[0]).toBeLessThan(0.3);
  });

});

test('what never changes comes after the numbers that do, in both halves of what the graphics card gets', () => {
  const half = joints!.length / 2, whole = new Uint32Array(joints!.buffer), lists = [packSymbols(), packTexts(), packColumns()];
  let from = NUMBERS * 4 + rig.joints.length / 2 + HOUSES.length * 4;
  // How many letters there are on each sign.
  HOUSES.forEach(({ name }, i) => { for (const start of [0, half]) expect(joints![start + from + i * 4 + 1]).toBe(name.length); });
  from += HOUSES.length * 4;
  for (const list of lists) {
    for (const start of [0, half]) expect([...whole.subarray(start + from, start + from + list.length)]).toEqual([...list]);
    from += list.length;
  }
  expect(from).toBe(half);
});

test('it rains all the time, and faster and slower without a jump', () => {
  const all = steps(0, END, 4000).map(t => rainAt(0, t));
  all.slice(1).forEach((clock, i) => expect(Math.abs(clock - all[i])).toBeLessThan(0.03));
  expect(GRAVITY).toBeGreaterThan(0);
});
