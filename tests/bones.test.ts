import { describe, expect, test } from 'vitest';
import * as bones from '../src/plate/film/bones';
import type { Vec3 } from '../src/plate/stipple';

const { between, chain, MOST, Skeleton, turn } = bones;
const near = (a: readonly number[], b: readonly number[]) => { expect(a).toHaveLength(b.length); a.forEach((n, i) => expect(n).toBeCloseTo(b[i], 5)); };
const apart = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const STILL = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** Somebody with one arm and a tail. The arm hangs down and is bent a little at the elbow. */
const somebody = () => new Skeleton({
  hips: [null, 0, 1, 0],
  chest: ['hips', 0, 1.3, 0],
  arm: ['chest', 0.2, 1.5, 0],
  forearm: ['arm', 0.22, 1.2, -0.05],
  wrist: ['forearm', 0.22, 1.05, 0],
  hand: ['forearm', 0.22, 0.95, 0.03],
  tail: ['hips', 0, 1, -0.1],
});
const HELD: Vec3 = [0.22, 0.85, 0.05];

// If a module exports something called `then`, whoever loads it on demand waits for ever, because it looks like a promise.
test('can be loaded when somebody needs them', () => {
  expect(Object.keys(bones)).not.toContain('then');
});

describe('turns', () => {
  test('go around x first, then around y and then around z', () => {
    const by = (t: bones.Turn, [x, y, z]: Vec3) => [t[0] * x + t[1] * y + t[2] * z, t[3] * x + t[4] * y + t[5] * z, t[6] * x + t[7] * y + t[8] * z];
    near(by(turn(Math.PI / 2), [0, 1, 0]), [0, 0, 1]);
    near(by(turn(0, Math.PI / 2), [0, 0, 1]), [1, 0, 0]);
    near(by(turn(0, 0, Math.PI / 2), [1, 0, 0]), [0, 1, 0]);
    near(turn(0.3, -0.7, 1.1), chain(chain(turn(0.3), turn(0, -0.7)), turn(0, 0, 1.1)));
  });

  test('can take two directions wherever they should go', () => {
    near(between([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 1, 0]), turn(0, -Math.PI / 2));
    near(between([0, 1, 0], [0, 0, 1], [0, 1, 0], [0, 0, 1]), STILL);
  });
});

describe('somebody with bones', () => {
  test('stands the way they were sculpted at first, and again on every new frame', () => {
    const who = somebody(), before = [...who.rest().done()];
    expect(before).toHaveLength(MOST * 12);
    for (let i = 0; i < MOST; i++) near(before.slice(i * 12, i * 12 + 12), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
    who.rest().move(1, 2, 3).turn('chest', 0.4).reach('arm', 'forearm', 'hand', [0.5, 1.4, 0.4], [1, 0, 0]).done();
    expect([...who.rest().done()]).toEqual(before);
  });

  test('takes everything along that hangs on a bone, and nothing else', () => {
    const who = somebody();
    who.rest().move(0, 0.1, 0).turn('chest', 0, Math.PI / 2);
    // The chest turns around its own joint, so an arm on the right of it is in the back now.
    near(who.at('hand', HELD), [0.05, 0.95, -0.22]);
    near(who.at('tail'), [0, 1.1, -0.1]);
    near(who.turned('hand'), turn(0, Math.PI / 2));
    near(who.turned('tail'), STILL);
  });

  test('can keep a bone still while everything before it turns', () => {
    const who = somebody();
    who.rest().turn('hips', 0.2, 0.3).turn('chest', 0.1, -0.5, 0.2).hold('hand', turn(0.1));
    near(who.turned('hand'), turn(0.1));
  });

  test('puts a hand where it should be, and bends the elbow the right way', () => {
    const who = somebody(), goal: Vec3 = [0.35, 1.35, 0.3], [upper, lower] = [['arm', 'forearm'], ['forearm', 'hand']].map(([a, b]) => apart(who.was(a), who.was(b)));
    who.rest().turn('chest', 0.1, 0.2).reach('arm', 'forearm', 'hand', goal, [1, 0, 0]);
    near(who.at('hand'), goal);
    // Bones don't get longer.
    expect(apart(who.at('arm'), who.at('forearm'))).toBeCloseTo(upper, 5);
    expect(apart(who.at('forearm'), who.at('hand'))).toBeCloseTo(lower, 5);
    const middle = [0, 1, 2].map(i => (who.at('arm')[i] + goal[i]) / 2);
    expect(who.at('forearm')[0]).toBeGreaterThan(middle[0]);
  });

  test('only gets as close as the arm is long', () => {
    const who = somebody(), long = apart(who.was('arm'), who.was('forearm')) + apart(who.was('forearm'), who.was('hand'));
    who.rest().reach('arm', 'forearm', 'hand', [3, 1.5, 0], [0, 0, 1]);
    const [x, y] = who.at('hand');
    expect(x).toBeCloseTo(0.2 + long, 2);
    expect(y).toBeCloseTo(1.5, 5);
    for (const n of who.done()) expect(n).not.toBeNaN();
  });

  test('stays the same if a hand reaches for the place where it was', () => {
    const who = somebody(), [from, elbow, to] = ['arm', 'forearm', 'hand'].map(name => who.was(name)), out = elbow.map((n, i) => n - (from[i] + to[i]) / 2) as unknown as Vec3;
    who.rest().reach('arm', 'forearm', 'hand', to, out);
    near(who.turned('arm'), STILL);
    near(who.at('forearm'), who.was('forearm'));
  });

  test('turns the skin of the lower arm half as far as the hand', () => {
    const who = somebody(), axis = who.was('wrist').map((n, i) => who.was('hand')[i] - n), long = Math.hypot(...axis), [x, y, z] = axis.map(n => n / long);
    const around = (a: number): bones.Turn => { const c = Math.cos(a), s = Math.sin(a), d = 1 - c; return [c + x * x * d, x * y * d - z * s, x * z * d + y * s, y * x * d + z * s, c + y * y * d, y * z * d - x * s, z * x * d - y * s, z * y * d + x * s, c + z * z * d]; };
    who.rest().hold('hand', around(1.2)).twist('wrist', 'hand');
    near(who.turned('wrist'), around(0.6));
  });

  test('says so if they don’t have such a bone', () => {
    expect(() => somebody().turn('wing', 1)).toThrow('wing');
  });
});
