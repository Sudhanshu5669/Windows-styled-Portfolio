// Where the camera is in every part of the story.

import type { Take } from '../../film';
import { during, ease, land, type Camera } from '../../film/space';
import { mix } from '../../maths';
import type { Vec3 } from '../../stipple';
import { FACE, MOUTH, VISHNU } from './cast';

export interface Shot {
  eye: Vec3;
  target: Vec3;
  lens: number;
  roll?: number;
}

const between = (a: Vec3, b: Vec3, k: number): Vec3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

/** Somewhere on the way from one shot to another. */
const blend = (a: Shot, b: Shot, k: number) => ({ eye: between(a.eye, b.eye, k), target: between(a.target, b.target, k), lens: mix(a.lens, b.lens, k), roll: mix(a.roll ?? 0, b.roll ?? 0, k) });

function point(camera: Camera, a: Shot, b = a, k = 0): void {
  Object.assign(camera, blend(a, b, k)).aim();
}

const { x } = VISHNU;

/** The two of them, from close by and from a little below. */
const REST: Shot = { eye: [0, 0.73, 4.4], target: [0, 0.95, 0], lens: 8.13 };
/** The same from further away, when we have just come out of his mouth. */
const WIDE: Shot = { eye: [0.1, 0.85, 7.6], target: [0.05, 1.05, 0], lens: 8.13 };
/** On a phone, Arjun comes this much closer to him, so that both of them fit in. */
export const CLOSER = 0.44;
const fitted = (shot: Shot, narrow: number): Shot => ({ ...shot, eye: [shot.eye[0] + CLOSER * narrow, shot.eye[1], shot.eye[2]], target: [shot.target[0] + CLOSER * narrow, shot.target[1], shot.target[2]], lens: shot.lens * (1 - 0.2 * narrow) });
/** Enough room for all the faces, and for all the arms. */
const CROWD: Shot = { eye: [x, 1.6, 4.6], target: [x, 1.86, VISHNU.z], lens: 8.13 };
const MANDALA: Shot = { eye: [x - 0.15, 1.2, 10.4], target: [x, 1.86, VISHNU.z], lens: 8.13 };
/** Over Arjun's shoulder, looking up at all of it. On a phone, from further back, or he would be outside of the picture. */
const SHOULDER: Shot = { eye: [-0.52, 0.18, 3.2], target: [0.9, 1.93, VISHNU.z], lens: 5.2 }, BACK: Shot = { eye: [-0.62, 0.2, 3.5], target: [0.45, 1.85, VISHNU.z], lens: 4.2 };
const FACE_ON: Shot = { eye: [FACE[0], FACE[1] + 0.02, 1.5], target: [FACE[0], FACE[1] - 0.03, FACE[2]], lens: 8.13 };
/** Right in front of his mouth. */
const LIPS: Shot = { eye: [MOUTH[0], MOUTH[1] - 0.004, MOUTH[2] + 0.055], target: [MOUTH[0], MOUTH[1], MOUTH[2] - 0.2], lens: 8.13 };

/** How long the way out takes, and how many times further away we are then. */
const OUT = 1, AWAY = 155;

/** A hand never holds a camera completely still. */
function hold(shot: Shot, time: number, much = 1): Shot {
  const [a, b, c] = shot.eye;
  return { ...shot, eye: [a + 0.03 * much * Math.sin(time * 0.61), b + 0.018 * much * Math.sin(time * 0.83 + 1), c], roll: (shot.roll ?? 0) + 0.004 * much * Math.sin(time * 0.47) };
}

/** `narrow` is 0 on a wide screen and 1 on a phone. */
export const shots = {
  calm(take: Take, t: number, long: number, time: number, narrow: number) {
    point(take.camera, hold(fitted({ ...REST, eye: [0, 0.73, mix(4.62, 4.3, t / long)] }, narrow), time));
  },
  heads(take: Take, t: number, long: number, time: number, narrow: number) {
    point(take.camera, hold(fitted({ ...REST, eye: [0, 0.73, 4.3] }, narrow), time), hold({ ...CROWD, eye: [x, 1.6, mix(4.2, 4.8, t / long)] }, time), land(during(t, 0, 0.7)));
  },
  arms(take: Take, t: number, long: number, time: number) {
    point(take.camera, hold({ ...CROWD, eye: [x, 1.6, 4.8] }, time), { ...hold(MANDALA, time), roll: 0.05 * Math.sin(t * 1.4) }, land(during(t, 0, 0.9)));
  },
  awe(take: Take, t: number, long: number, time: number, narrow: number) {
    const shot = blend(SHOULDER, BACK, narrow), [a, b, c] = shot.eye, step = 1 - 0.6 * narrow;
    point(take.camera, hold(shot, time), hold({ ...shot, eye: [a + 0.36 * step, b - 0.08 * step, c - 0.4 * step], roll: 0.05 }, time), t / long);
  },
  /** Into his mouth, faster and faster. */
  fall(take: Take, t: number, long: number) {
    point(take.camera, FACE_ON, LIPS, during(t, 0.3, long) ** 0.55 * during(t, 0.3, long) ** 1.6);
  },
  /** And out again, slower and slower. Everything shrinks by the same factor in the same time, or the first step would be the whole way. */
  rise(take: Take, t: number, long: number, time: number, narrow: number) {
    const out = (AWAY ** (1 - (1 - during(t, 0, OUT)) ** 2.2) - 1) / (AWAY - 1), wide = fitted(WIDE, narrow);
    if (out < 1) point(take.camera, LIPS, wide, out);
    else point(take.camera, hold(wide, time), hold(fitted({ ...REST, eye: [0, 0.73, 4.62] }, narrow), time), ease(during(t, OUT, long)));
  },
};
