import { describe, expect, test } from 'vitest';
import { arms, flute, HOODS, hoods, legs, pose, rig, step, tail } from '../src/plate/figures/krishna/dance';
import type { Curve } from '../src/plate/rig';

// The dance never ends, so nobody can watch all of it. This looks at three rounds of it, sixty
// times a beat, with Kaliya getting calmer all the way.
const BEATS = Array.from({ length: 3 * 8 * 60 }, (_, i) => i / 60);
const JOINTS = rig.joints.length / 8;
const LIMBS = [...arms, ...legs];

const joint = (i: number) => [...rig.joints.subarray(i * 4, i * 4 + 3)];
const apart = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const bones = ({ first }: Curve) => [apart(joint(first), joint(first + 1)), apart(joint(first + 1), joint(first + 2))];

function watch(look: (beat: number) => void): void {
  for (const beat of BEATS) {
    pose(beat, beat * 1.1, beat / BEATS.length);
    look(beat);
  }
}

/** The shortest way from a place to anywhere on a limb. */
function reach(from: readonly number[], to: Curve): number {
  const steps = (to.last - to.first) * 20;
  return Math.min(...Array.from({ length: steps + 1 }, (_, i) => apart(from, rig.find(to, 0, i / 20, 0))));
}

describe('while Krishna dances', () => {
  test('nothing moves faster than a stamping foot', () => {
    pose(0, 0, 0);
    let before = rig.joints.slice(), most = 0;
    watch(() => {
      for (let i = 0; i < JOINTS; i++) most = Math.max(most, apart(joint(i), [...before.subarray(i * 4, i * 4 + 3)]));
      before = rig.joints.slice();
    });
    expect(most).toBeLessThan(0.035); // also fails if one of them is not a number
  });

  test('his arms and legs bend, but never stretch', () => {
    pose(0, 0, 0);
    const long = LIMBS.map(bones);
    watch(() => LIMBS.forEach((limb, i) => bones(limb).forEach((bone, k) => expect(bone).toBeCloseTo(long[i][k], 4))));
  });

  test('the foot he stands on stays where it is on that hood', () => {
    watch(beat => {
      const { foot } = step(beat), i = foot < 0 ? 0 : 1;
      const ankle = joint(legs[i].first + 2), crown = joint(hoods[i].first + 3);
      expect(ankle[1] - crown[1]).toBeCloseTo(0.095, 4);
      expect(Math.abs(ankle[0] - HOODS[i].x)).toBeLessThan(0.02);
    });
  });

  test('he lets go of neither the tail nor the flute', () => {
    for (const [hand, held] of [[arms[1], tail], [arms[0], flute]]) {
      const grip: number[] = [];
      watch(() => grip.push(reach(joint(hand.last), held)));
      expect(Math.max(...grip)).toBeLessThan(0.06);
      expect(Math.max(...grip) - Math.min(...grip)).toBeLessThan(0.005);
    }
  });

  test('he changes feet with every stamp, and balances on the other one every round', () => {
    const feet: number[] = [];
    let stamps = -1;
    watch(beat => {
      const now = step(beat);
      if (now.stamps === stamps) return;
      expect(now.stamps).toBe(stamps + 1);
      feet.push(now.foot);
      stamps = now.stamps;
    });
    expect(feet).toEqual(feet.map((_, i) => (i % 2 ? -1 : 1)));
    expect([step(0.5).foot, step(8.5).foot, step(16.5).foot]).toEqual([1, -1, 1]);
  });
});
