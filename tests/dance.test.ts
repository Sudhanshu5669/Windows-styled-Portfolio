import { describe, expect, test } from 'vitest';
import { krishna } from '../src/plate/figures/krishna';
import { arms, ASIDE, CLOSE, DIAMONDS, flute, HOODS, hoods, legs, LOOPS, loops, PITCH, pose, rig, RIVER, step, tail } from '../src/plate/figures/krishna/dance';
import { ENDS } from '../src/plate/figures/krishna/serpent';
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

// The view leans with the pointer, and that brings one side of the drawing nearer.
test("Kaliya's outer heads stay in front of the loops behind them, wherever the pointer is", () => {
  const most = 1.4 * 0.09 * krishna.camera.lean!; // aim() in engine.ts goes no further
  /** Where the middle of a limb is seen: to the right, upwards and towards us. */
  const seen = (limb: Curve, aside: number, yaw: number) => Array.from({ length: (limb.last - limb.first) * 10 + 1 }, (_, i) => {
    const [x, y, z] = rig.find(limb, 0, i / 10, 0);
    return [aside + x * Math.cos(yaw) + z * Math.sin(yaw), y, z * Math.cos(yaw) - x * Math.sin(yaw)];
  }).filter(([, y]) => y > RIVER);

  let met = 0;
  for (let time = 0; time < 12; time++) {
    pose(time, time, 0);
    for (const yaw of [-most, 0, most]) {
      const behind = LOOPS.flatMap(({ x, z, thick }, i) => (z < 0 ? seen(loops[i], x, yaw).map(at => ({ at, thick })) : []));
      for (let i = CLOSE; i < HOODS.length; i++) {
        for (const [x, y, z] of seen(hoods[i], ASIDE[i], yaw)) {
          for (const { at, thick } of behind) {
            const off = Math.hypot(at[0] - x, at[1] - y);
            if (off > thick) continue;
            met++;
            // The loop is round, so its middle is the nearest part of it.
            if (z - at[2] - Math.sqrt(thick ** 2 - off ** 2) < 0.04) throw new Error(`head ${i} touches a loop at ${x.toFixed(2)}, ${y.toFixed(2)}`);
          }
        }
      }
    }
  }
  expect(met).toBeGreaterThan(0);
  pose(0, 0, 0);
});

// There, only the middle of the loop in front is drawn. It has to be under water at both ends, or he would look sawn off.
test('next to a title, Kaliya is still all in one piece', () => {
  pose(0.5, 3, 0, true);
  for (const diamond of [ENDS, DIAMONDS[0] - ENDS]) {
    expect(rig.find(loops[0], 0, diamond * PITCH[0], 0)[1] + LOOPS[0].thick).toBeLessThan(RIVER);
  }
  expect(rig.find(loops[0], 0, (DIAMONDS[0] / 2) * PITCH[0], 0)[1]).toBeGreaterThan(RIVER);
  pose(0, 0, 0);
});
