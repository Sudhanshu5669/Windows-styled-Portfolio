import { describe, expect, test, vi } from 'vitest';
import { Rig, type Curve, type Strip } from '../src/plate/rig';
import type { Vec3 } from '../src/plate/stipple';
import { Loose, Wind } from '../src/plate/wind';

const mean = (xs: number[]) => xs.reduce((sum, x) => sum + x, 0) / xs.length;
const apart = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const joint = ({ joints }: Rig, i: number): Vec3 => [joints[i * 4], joints[i * 4 + 1], joints[i * 4 + 2]];

/** How long a chain of joints is, apart from the ones that are held. */
function long(rig: Rig, { first, last }: Curve, held: number): number {
  let sum = 0;
  for (let i = first + held; i <= last; i++) sum += apart(joint(rig, i - 1), joint(rig, i));
  return sum;
}

/** How alike two lists of numbers are: 1 if they go up and down together. */
function alike(a: number[], b: number[]): number {
  const x = mean(a), y = mean(b);
  return mean(a.map((v, i) => (v - x) * (b[i] - y))) / Math.sqrt(mean(a.map(v => (v - x) ** 2)) * mean(b.map(v => (v - y) ** 2)));
}

describe('something loose that is held at one end', () => {
  /** Where the other end is in every frame of twenty seconds, for a strip of cloth and a lock of hair. */
  function fly(what: 'cloth' | 'hair', way: Vec3): Vec3[] {
    const rig = new Rig(), wind = new Wind(way), options = { long: 0.5, held: 1, light: 45, rough: 1 };
    let thing: Loose, tip: () => Vec3;
    if (what === 'cloth') {
      const strip = rig.strip(8);
      rig.put(strip[0].first, 0, 0, 0.04);
      rig.put(strip[1].first, 0, 0, -0.04);
      thing = new Loose(rig, strip, { ...options, half: () => 0.04 });
      tip = () => rig.between(strip, 0, 7);
    } else {
      const lock = rig.curve(8);
      thing = new Loose(rig, lock, options);
      tip = () => joint(rig, lock.last);
    }
    thing.lay(wind);
    return Array.from({ length: 1200 }, () => {
      wind.blow([thing], 1 / 60);
      return tip();
    });
  }
  const height = (tips: Vec3[]) => mean(tips.slice(600).map(tip => tip[1]));

  describe.each(['cloth', 'hair'] as const)('%s', what => {
    test('hangs down in next to no wind', () => {
      expect(height(fly(what, [0.01, 0, 0]))).toBeCloseTo(-0.5, 1);
    });

    test('flies higher the harder it blows', () => {
      const heights = [0.01, 0.7, 1.4, 2.8].map(speed => height(fly(what, [speed, 0, 0])));
      expect(heights).toEqual([...heights].sort((a, b) => a - b));
    });

    test('does the same to the left as to the right', () => {
      const left = fly(what, [-2, 0.2, 0]), right = fly(what, [2, 0.2, 0]);
      left.forEach(([x, y, z], i) => expect(apart([-x, y, z], right[i])).toBeLessThan(1e-3));
      expect(Math.min(...right.map(([x]) => x))).toBeGreaterThan(0.2);
    });
  });

  test('goes back to where the figure has put it, if it has a spring', () => {
    const rig = new Rig(), quill = rig.curve(3), wind = new Wind([2, 0, 0]), calm = new Wind([0.01, 0, 0]);
    const plume = new Loose(rig, quill, { long: 0.2, held: 1, light: 12, rough: 1, spring: 300 });
    const pose = () => [0, 0.1, 0.2].forEach((y, i) => rig.put(quill.first + i, 0, y, 0));
    const blow = (wind: Wind) => {
      for (let i = 0; i < 120; i++) {
        pose();
        wind.blow([plume], 1 / 60);
      }
      return joint(rig, quill.last);
    };
    pose();
    plume.lay(wind);
    expect(blow(wind)[0]).toBeGreaterThan(0.03);
    expect(apart(blow(calm), [0, 0.2, 0])).toBeLessThan(0.01);
  });
});

/** Krishna, in a wind that blows to that side. It's a setting, so he has to be loaded again to change it. */
async function krishna(side?: string) {
  vi.stubEnv('NEXT_PUBLIC_WIND_DIRECTION', side);
  vi.resetModules();
  const [dance, wind, { LEE }] = await Promise.all([
    import('../src/plate/figures/krishna/dance'), import('../src/plate/figures/krishna/wind'), import('../src/plate/wind'),
  ]);
  vi.unstubAllEnvs();
  const { feather, hair, LYING, pleats, POISE, rig, sashes } = dance;
  /** Where the middle of a strip is, this part of the way along it. */
  const along = (strip: Strip, part: number) => rig.between(strip, 0, part * (strip[0].last - strip[0].first));
  return {
    ...dance,
    LEE,
    along,
    move: wind.move,
    settle: wind.settle,
    /** Everything that is loose: where it is held, and where its other end is. */
    ends: (): [held: Vec3, tip: Vec3][] => [
      ...[...sashes, pleats].map((strip): [Vec3, Vec3] => [along(strip, 0), along(strip, 1)]),
      ...[...hair, feather].map(({ first, last }): [Vec3, Vec3] => [joint(rig, first), joint(rig, last)]),
    ],
    /** How long the loose part of each chain of joints is. */
    lengths: () => [
      ...[...sashes.flat(), feather].map(chain => long(rig, chain, 1)),
      ...hair.map(chain => long(rig, chain, 2)),
      ...pleats.map(chain => long(rig, chain, LYING)),
    ],
    /** Dances for this many seconds, and looks at every frame of it. */
    dance(seconds: number, fps: number, look: (frame: number) => void): void {
      wind.settle();
      for (let i = 1; i <= seconds * fps; i++) {
        wind.move(1 / fps, POISE + (0.9 * i) / fps, i / fps, 0);
        look(i);
      }
    },
  };
}

describe.each([['left', -1], ['right', 1]] as const)('Krishna in a wind to the %s', (side, sign) => {
  test('has his clothes, his hair and his feather fly that way, all of them', async () => {
    const { dance, ends } = await krishna(side), frames = 60 * 60, against = ends().map(() => 0);
    dance(60, 60, () => ends().forEach(([held, tip], i) => {
      if (!((tip[0] - held[0]) * sign > 0)) against[i]++;
    }));
    // Once in a while something hangs straight down for a moment.
    for (const n of against) expect(n / frames).toBeLessThan(0.01);
  });

  test('has nothing on him that stretches', async () => {
    const { dance, lengths } = await krishna(side), seen: number[][] = lengths().map(() => []);
    dance(30, 60, () => lengths().forEach((l, i) => seen[i].push(l))); // fails below if it is not a number
    for (const l of seen) expect(Math.max(...l) / Math.min(...l)).toBeLessThan(1.07);
  });
});

test('Krishna\'s sash flies behind the arm that holds his flute, and never through it', async () => {
  const { arms: [arm], dance, rig, sashes } = await krishna('left');
  let crossed = 0;
  dance(60, 60, () => {
    for (const sash of sashes) for (let u = 2; u <= 12; u++) {
      const cloth = rig.between(sash, 0, u);
      for (let v = 0.6; v < 3; v += 0.2) {
        const [x, y, z] = rig.find(arm, 0, v, 0);
        if (Math.hypot(cloth[0] - x, cloth[1] - y) > 0.02) continue;
        crossed++;
        if (cloth[2] > z - 0.01) expect.fail(`it is only ${(z - cloth[2]).toFixed(3)} behind it`);
      }
    }
  });
  expect(crossed).toBeGreaterThan(100); // or this test wouldn't say much
});

describe('the wind on Krishna', () => {
  test('blows to the left, unless the settings say otherwise', async () => {
    expect((await krishna()).LEE).toBe(-1);
    expect((await krishna('left')).LEE).toBe(-1);
    expect((await krishna('right')).LEE).toBe(1);
  });

  test('sends waves from the knot to the ends of his sash: they do what the middle did a moment ago', async () => {
    const { along, dance, sashes } = await krishna();
    const middle: number[][] = [[], []], tip: number[][] = [[], []];
    dance(60, 60, () => sashes.forEach((sash, i) => {
      middle[i].push(along(sash, 0.4)[1]);
      tip[i].push(along(sash, 0.9)[1]);
    }));
    for (const i of [0, 1]) {
      // How alike they are if you look at the end up to half a second earlier or later.
      const shifted = Array.from({ length: 61 }, (_, k) => alike(middle[i].slice(30, 3530), tip[i].slice(k, k + 3500)));
      const most = Math.max(...shifted), later = (shifted.indexOf(most) - 30) / 60;
      expect(most).toBeGreaterThan(0.5);
      expect(later).toBeGreaterThan(0.08);
      expect(later).toBeLessThan(0.4);
    }
  });

  test('is the same at any frame rate', async () => {
    const { dance, ends } = await krishna();
    const [slow, fast] = [30, 120].map(fps => {
      const tips: Vec3[] = [];
      dance(20, fps, i => {
        if (i % (fps / 2) === 0) tips.push(...ends().map(([, tip]) => tip));
      });
      return tips;
    });
    const off = slow.map((tip, i) => apart(tip, fast[i])).sort((a, b) => a - b);
    expect(off[off.length >> 1]).toBeLessThan(0.03);
  });

  test('has nothing in the still picture that is out of place: if he stood there, it would keep coming back to it', async () => {
    const { ends, move, POISE, settle } = await krishna();
    settle();
    const still = ends(), later: Vec3[][] = still.map(() => []);
    for (let i = 0; i < 600; i++) {
      move(1 / 60, POISE, 0, 0);
      ends().forEach(([, tip], k) => later[k].push(tip));
    }
    const nearest = still.map(([, tip], k) => Math.min(...later[k].slice(60).map(p => apart(p, tip))));
    expect(Math.max(...nearest)).toBeLessThan(0.04);
    // The feather comes last. It has a spring, so it always moves in much the same way.
    expect(nearest[nearest.length - 1]).toBeLessThan(0.01);
  });

  test('starts the same every time, because that is the still picture', async () => {
    const { dance, rig, settle } = await krishna();
    settle();
    const first = rig.joints.slice();
    dance(3, 60, () => {});
    settle();
    expect(rig.joints).toEqual(first);
  });
});
