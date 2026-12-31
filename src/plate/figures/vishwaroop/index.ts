import type { Figure, Moment } from '../../figure';
import type { Film, Take } from '../../film';
import { during, ease, land, spring } from '../../film/space';
import { clamp, mix } from '../../maths';
import { addArjun, addVishnu, FACE, MOUTH, VISHNU, type Pose } from './cast';
import { addArms, addHeads, HEADS, WEAPONS, widened } from './crowd';
import reels from './reels.json';
import { ball, GALAXY, MIDDLE, REACH, SCENES, SHADOW, type Backdrop, type Scene, type Window } from './scenes';
import { CLOSER, shots } from './shots';
import { build, data, glsl, place, sky } from './sky';
import { at, begins, BEST, INSIDE, lasts, type Now } from './story';

// Vishwaroop, the form that is everything. In the middle of a battlefield Arjun asks to see who Krishna really is, and gets
// to see it: every face, every arm, and in his mouth the whole universe, with everybody in it. It's too much for him, so he
// asks for the one with four arms again.

let clock = 0, speed = 1;
/** When anybody has last seen it, how long it had been on by then, and when the two of them came. */
let seen = 0, on = 0, came = Infinity;
/** The scenes of this round. */
let playing: readonly number[] = [];
/** After this many seconds of something else, it starts again. */
const FORGOTTEN = 8;
/** This is how long he waits for everybody else to be there. */
const PATIENT = begins('heads') - 0.7;

/** Goes on with another moment. */
export function jump(to: number): void {
  clock = to;
}

/** The line under the drawing. */
export const note = () => at(clock, playing).note;

type Has = (name: string) => boolean;

/**
 * Which scenes there will be. The next one may already be in sight, so that's settled, and so is that we leave after the last
 * one. Whatever comes later is in it if its sculptures get here in time, and otherwise it has to wait for the next round.
 */
function plan({ part, scene }: Now, has: Has): readonly number[] {
  const settled = part === 'inside' ? playing.indexOf(scene) + 2 : part === 'rise' ? Infinity : part === 'fall' ? 1 : 0;
  if (settled > playing.length) return playing;
  const last = settled ? playing[settled - 1] : -1;
  return [...playing.slice(0, settled), ...SCENES.flatMap(({ needs = [] }, i) => (i > last && needs.every(has) ? [i] : []))];
}

function advance({ time, dt, since, still, pressed }: Moment, has: Has): Now {
  // Every visit begins with the two of them, as soon as they are there.
  const again = since < on || time > seen + FORGOTTEN;
  if (again || !has('arjun')) came = Infinity;
  if (has('arjun')) came = Math.min(came, time);
  if (again || came === Infinity) clock = 0;
  seen = time;
  on = since;
  // Whoever is in a hurry can press on it.
  speed = pressed ? 3 : 1;
  clock = still ? BEST : clock + dt * speed;
  if (![HEADS, WEAPONS].every(names => has(names[names.length - 1]))) clock = Math.min(clock, PATIENT);
  playing = plan(at(clock, playing), has);
  if (clock >= lasts(playing)) clock %= lasts(playing);
  return at(clock, playing);
}

const pose: Pose = { time: 0, face: 0, nod: 0, open: 0, turn: 0, there: 1, scattered: 0, aura: 0, shy: 0 };
/** How far the light of the halo has turned, and how far we have flown. */
let swirl = 0, flown = 0;

/** 0 on a wide screen, 1 on a phone. */
const narrowness = ({ half }: Moment) => clamp((3 - half) / 1.5, 0, 1);

function shoot(m: Moment, has: Has, [take, other]: readonly Take[]): number {
  const now = advance(m, has), { part, t, long } = now, { time, dt } = m;
  sky.page(m.bottom, m.unit);
  if (part === 'inside') return enter(m, now, take, other);

  // How much of him we get to see, from 0 to 1.
  const since = clock - begins('heads'), aura = part === 'rise' ? 0 : clamp(since / 3, 0, 1), awe = part === 'rise' ? 0 : clamp(since / 1.2, 0, 1);
  const there = m.still ? 1 : during(time - came, 0, 1.3);
  pose.time = time;
  pose.there = there;
  pose.scattered = (1 - land(there)) * 0.9;
  pose.aura = aura;
  // He looks at Arjun, and then at us. His head goes around once while the others come out of it.
  const to = part === 'calm' ? ease(during(t, long - 0.55, long - 0.1)) : part === 'rise' ? 1 - ease(during(t, 0.7, 1.7)) : 1;
  pose.turn = mix(VISHNU.turn, 0, part === 'calm' ? 0 : part === 'rise' ? to : ease(during(since, 0, 0.7)));
  pose.face = mix(-0.14, -pose.turn, to) + (part === 'heads' ? 2 * Math.PI * ease(during(t, 0, 0.85)) : 0);
  pose.nod = mix(0.34, 0, to);
  pose.shy = part === 'rise' ? to : aura;
  pose.open = part === 'fall' ? spring(during(t, 0.12, 0.5), 1.2) : part === 'rise' ? 1 - ease(during(t, 0.25, 0.8)) : 0;
  addVishnu(take, pose);
  const narrow = narrowness(m);
  addArjun(take, pose, awe, CLOSER * narrow);
  if (part !== 'calm' && part !== 'rise') {
    // As rivers run into the sea, everybody runs into his mouth.
    const mood = { time, awe: aura, drained: part === 'fall' ? during(t, 0.2, 1.25) : 0, wide: widened(m.half) };
    addHeads(take, since, mood);
    addArms(take, clock - begins('arms'), mood);
  }
  shots[part](take, t, long, time, narrow);

  swirl += dt * mix(0.5, 3.2, aura);
  sky.camera(take.camera);
  sky.halo(FACE[0], FACE[1] + 0.12, FACE[2] - mix(0.45, 1.7, aura), part === 'fall' ? 1 - 0.7 * during(t, 0, 0.4) : 1, swirl, aura);
  sky.wave(since * 2.6, since > 0 && since < 1 ? 1.4 * (1 - since) : 0);
  sky.flight(flown += dt * 0.6);
  const halo = { kind: 'halo' } as const;
  if (pose.open < 0.02) {
    sky.is(0, halo, 0, 0);
    sky.share(0);
    return 1;
  }
  // His mouth is a window, and there is a galaxy behind it.
  const mouth = take.camera.project(...MOUTH), wide = mouth.zoom * (part === 'fall' ? 1 + 2 * ease(during(t, long - 0.4, long - 0.05)) : 1), window: Window = { x: mouth.x, y: mouth.y, w: 0.029 * wide, h: 0.0225 * pose.open * wide, corner: 0.0215 * pose.open * wide }, near = during(window.w, 0.6, 2.6);
  take.drain = [mouth.x, mouth.y];
  Object.assign(take.iris, window, { side: -1 });
  const inside: Backdrop = { kind: 'galaxy', t: part === 'fall' ? t : 9 - t, size: GALAXY * Math.min(1, window.w * 1.15), speed: 0.5 };
  sky.is(0, halo, 0, 0, window, -1);
  sky.is(1, inside, mix(mouth.x, MIDDLE[0], near), mix(mouth.y, MIDDLE[1], near), window, 1);
  // The larger it gets, the more dots it takes to fill it.
  sky.share(during(window.h, 0, 1.2));
  return 1;
}

/** Whether the one scene turns into the other one, without a window between them. */
const turns = (one: Scene | undefined, into: Scene | undefined) => one !== undefined && into?.from?.scene === one;

/** What there is to see in a scene. A phone gets more of it on its small screen, and right in the middle, because there is no text beside it. */
function show(scene: Scene, take: Take, t: number, m: Moment, turned = false): Backdrop {
  const backdrop = scene.show(take, t, m, turned), narrow = narrowness(m) * (backdrop.centred ?? 1), { camera } = take;
  camera.shift = [camera.shift[0] * (1 - narrow), camera.shift[1]];
  camera.lens *= 1 - 0.25 * narrow;
  take.reach = REACH;
  // The planet is what we took for the shadow of the hole, so they are equally large on every screen.
  if (backdrop.dawn) backdrop.size = ball(camera) / SHADOW;
  return backdrop;
}

/** What we see while we are inside. */
function enter(m: Moment, { t, long, scene }: Now, take: Take, other: Take): number {
  const here = SCENES[scene], i = playing.indexOf(scene), before = SCENES[playing[i - 1]], next = SCENES[playing[i + 1]], left = long - t;
  if (here.picture && before && t < (here.late ?? 0)) return becomes(here, t, m, show(before, take, before.long + t, m), take, other);
  // Maybe this one has already begun to turn into the next.
  const early = turns(here, next) && left < next.from!.sooner, backdrop = early ? show(next, take, -left, m, true) : show(here, take, t, m, turns(before, here));
  const middle = backdrop.centred === undefined ? MIDDLE : take.camera.shift;
  sky.camera(take.camera);
  sky.flight(flown += m.dt * mix(0.35, 1.5, backdrop.speed ?? 0));
  if (next?.picture && left < (next.early ?? 0)) return becomes(next, -left, m, backdrop, take, other);
  const window = early ? undefined : here.window?.(take, t);
  if (!window) {
    sky.is(0, backdrop, ...middle);
    sky.share(0);
    return 1;
  }
  // After the last one, we come out of his mouth again, and what is in there is the galaxy.
  const beyond = next ? show(next, other, -left, m) : { kind: 'galaxy' as const, t: 9 + left, size: GALAXY, speed: 0.5 };
  sky.is(0, backdrop, ...middle, window, -1);
  sky.is(1, beyond, ...MIDDLE, window, 1);
  // Half of the dots go through it as soon as it's open, and the rest while it gets as large as the picture.
  sky.share(backdrop.kind === 'none' ? 1 : beyond.kind === 'none' ? 0 : 0.5 * during(window.w, 0, 0.4) + 0.5 * ease(during(window.w, 0.8, 4.5)));
  Object.assign(take.iris, window, { side: -1 });
  Object.assign(other.iris, window, { side: 1 });
  return 2;
}

/** Everything so far turns out to be a picture in the next scene. `t` is below 0 until that one begins. */
function becomes(next: Scene, t: number, m: Moment, backdrop: Backdrop, take: Take, other: Take): number {
  const around = show(next, other, t, m), { flat, ...window } = next.picture!(other, t), { camera } = take, small = flat ? Math.min(1, window.h / 1.7) : 1;
  const [x, y] = camera.shift, k = clamp(1 - window.h / 4, 0, 1);
  camera.lens *= small;
  camera.shift = [mix(x, window.x, k), mix(y, window.y, k)];
  Object.assign(take.iris, window, { side: 1 });
  take.outside = true;
  // If we have come out of a window, it gets hazy in there, so that nobody notices when it's gone.
  const haze = next.late ? ease(during(t, next.late - 0.6, next.late)) : 0;
  if (haze > 0) {
    for (const thing of take.things()) thing.haze = mix(thing.haze, 1, haze);
    backdrop.strength = (backdrop.strength ?? 1) * (1 - haze);
  }
  sky.camera(camera);
  sky.is(0, around, ...MIDDLE, window, -1);
  sky.is(1, backdrop, window.x, window.y, window, 1);
  // If there is nothing behind it, all of the dots can be in the picture.
  sky.share(around.kind === 'none' ? 1 : 0.5);
  return 2;
}

/** When each file has to be here: for everybody outside right away, and for a scene when the one before it begins. */
const needed = Object.values(reels).map(({ pieces }) => {
  const scene = SCENES.findIndex(({ needs = [] }) => needs.some(name => name in pieces));
  return scene < 0 ? 0 : INSIDE + SCENES.slice(0, scene - 1).reduce((sum, { long }) => sum + long, 0);
});

const film: Film = {
  folder: 'vishwaroop',
  reels: Object.values(reels),
  few: 3,
  due: reel => (needed[reel] - clock) / speed,
  sky: { glsl, data, dots: 110000 },
  beyond: [0.24, 0.02],
  shoot,
};

const figure: Figure = {
  glsl: glsl + place,
  build,
  data,
  film,
  room: 14,
  camera: { yaw: 0, pitch: 0, at: [0, 0, 0], fit: [1.3, 1.2], lean: 0 },
};

export const vishwaroop = (): Figure => figure;
