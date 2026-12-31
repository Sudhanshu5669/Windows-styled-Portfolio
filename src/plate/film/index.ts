// Films: drawings with sculptures and a camera in them.
//
// A figure with a film says on every frame which sculptures there are, where they stand and where the camera is (see Take). This
// fetches them, and draws them behind and between the dots that all drawings share.

import type { Moment } from '../figure';
import { clamp, mix } from '../maths';
import type { Compiler, Program } from '../program';
import type { Vec3 } from '../stipple';
import { Skeleton } from './bones';
import { Pace } from './pace';
import { Queue } from './queue';
import { CORNER, early, ROW, SPOT, unpack, type Flock, type Piece, type Reel, type Unpacked } from './reel';
import { DOT_FRAGMENT, DOT_VERTEX, HULL_FRAGMENT, HULL_VERTEX, madeFor, skyShader } from './shaders';
import { Camera, Place, type Plane } from './space';

const WHOLE = [0, 0, 0, 1] as const, MIDDLE = [0, 0] as const;
/** Every bone where it was sculpted. */
const STILL = new Skeleton({}).rows;
/** Where the shader finds the bones that a dot follows, and the place of each one in a flock. */
const BONES = 4, SPOTS = 5;
/** One of a kind stands where it is, in full light. */
const ALONE = [[0, 0, 0, 1], [0, 0, 0, 1], [1, 1, 1, 0.5]] as const;
const LAMP: Vec3 = [-0.4, 0.45, 0.8], BEHIND: Vec3 = [0.3, 0.5, -0.8];

/** One sculpture in the picture. */
export class Thing {
  name = '';
  readonly at = new Place();
  /** How much of it is there, from 0 to 1, and how far its dots are from their places. */
  there = 1;
  scattered = 0;
  /** How much of the light that it came with still holds. Whatever turns under the lamp has to be lit here instead. */
  baked = 1;
  /** How strong the light is from the front and from behind, and how much of that colours its edges. */
  front = 1;
  behind = 1;
  /** How much more of the light from the front it gets on white paper. White things need that, or they would be grey there. */
  bright = 1;
  glow = 0;
  /** How much lighter its colours are on black paper, where dark clothes and dark skin would hardly be there. With 1, all of it is white. */
  pale = 0;
  /** How much ink there is in the grooves of its gold, on white paper. Otherwise the darkest parts of it have the brightest colour. */
  grooves = 0;
  /** How many dots each of its dots stands for, if it needs them all. It doesn't have to be a whole number. */
  finer = 1;
  /** Whether they follow its hair, which hangs down, and how many times larger than usual a dot can get where there still aren't enough of them. */
  combed = false;
  largest = 3;
  /** How much haze is between it and us, and how wide the gap around it is, in CSS pixels, that keeps it apart from what is behind it. */
  haze = 0;
  gap = 0;
  /** How much room it leaves for words, compared to everything else. With 0 it stays whole right up to them. */
  room = 1;
  /** Whether it hides what is behind it, and how much of that can be seen through it all the same, from 0 to 1, one spot after the other. */
  hides = true;
  through = 0;
  /** How dark it gets where it turns away from us. That makes round things look round, but the ground turns away from us too. */
  outline = 1;
  /** How far its dots have gone down the drain of the take, from 0 to 1. */
  drained = 0;
  /** How far its mouth is open, and how strong the wind is. */
  open = 0;
  wind = 0;
  /** Where its bones are, for somebody who moves (see Skeleton). Without this it stays the way it was sculpted. */
  pose: Float32Array | null = null;
  /** The places of all of them, if it's there many times, or the name of a sculpture that they hang on. */
  flock: Flock | string | null = null;
  /** Where it fades out, in its own places: nothing is left of it where this is 0, and all of it where it's 1. */
  fade: Plane = WHOLE;
  /** Whether it's cut off there: what is gone doesn't hide anything then. And how much light gets into it, if we can look inside. */
  cut = false;
  inside = 0;

  reset(name: string): this {
    this.name = name;
    this.at.reset();
    this.there = this.baked = this.front = this.behind = this.bright = this.finer = this.outline = this.room = 1;
    this.scattered = this.glow = this.pale = this.grooves = this.haze = this.gap = this.through = this.drained = this.open = this.wind = this.inside = 0;
    this.hides = true;
    this.cut = this.combed = false;
    this.largest = 3;
    this.fade = WHOLE;
    this.pose = this.flock = null;
    return this;
  }

  /** How much of what is behind it it really hides. Something that is hardly there doesn't hide anything. */
  get solid(): number {
    return this.hides && this.there >= 0.6 ? 1 - this.through : 0;
  }

  /** Cuts it along a plane in the world. It has to be in its place by then. With some light inside, that can be seen as well. */
  slice(plane: Plane, inside = 0): this {
    this.fade = this.at.plane(plane);
    this.cut = true;
    this.inside = inside;
    return this;
  }
}

/** What one camera sees. Two of them can share the picture, one inside of a window and one around it. */
export class Take {
  readonly camera = new Camera();
  /** A window: its middle, half of its size, and how round its corners are, in the units of the drawing. `side` is 1 inside of it, -1 outside, and 0 without one. */
  readonly iris = { x: 0, y: 0, w: 0, h: 0, corner: 0, side: 0 };
  /** A front of bad weather: where it is on the page, in the units of the drawing, and how far it leans back. `side` is 1 for what is behind it, -1 for what is still ahead of it, and 0 without one. */
  readonly front = { x: 0, lean: 0, side: 0 };
  /** True for one that is far behind the other, such as the view through a window. Whatever has a hull in the other one hides it. */
  outside = false;
  /** How long the film is exposed, on white and on black paper: with 2, everything gets twice as much light. */
  readonly exposure = { white: 1, black: 1 };
  /** Haze takes the contrast away from things far behind: where it begins and where it's thickest, in metres, and how much it takes. */
  readonly air = { from: 0, to: 1, thick: 0 };
  /** The place on the page where drained things flow to, in the units of the drawing. */
  drain: readonly [number, number] = MIDDLE;
  /** How far to both sides the picture goes, in those units. In a wider window it ends there, as softly as it does below. */
  reach = Infinity;
  /** Where the light comes from for whatever has none baked in, from the front and from behind. */
  lamp: Vec3 = LAMP;
  behind: Vec3 = BEHIND;
  /** They are used again on the next frame. */
  private readonly pool: Thing[] = [];
  private count = 0;

  /** Every frame starts with an empty picture. */
  clear(): this {
    this.camera.reset();
    this.count = this.iris.side = this.front.side = this.air.thick = 0;
    this.outside = false;
    this.reach = Infinity;
    this.exposure.white = this.exposure.black = 1;
    this.lamp = LAMP;
    this.behind = BEHIND;
    return this;
  }

  add(name: string): Thing {
    return (this.pool[this.count++] ??= new Thing()).reset(name);
  }

  *things(): Generator<Thing> {
    for (let i = 0; i < this.count; i++) yield this.pool[i];
  }
}

export interface Film {
  /** The folder that its files are in. */
  folder: string;
  /** Its sculptures, the ones it needs first in front. */
  reels: readonly Reel[];
  /** So many of them are enough for a single picture, and for visitors who want to save data. */
  few: number;
  /** In how many seconds one of them has to be here. Below 0 if that was a while ago. */
  due(reel: number): number;
  /** What is behind all of them: dots that the shader places, the numbers it needs for that, and how many there are. */
  sky?: { glsl: string; data: Float32Array; dots: number };
  /** Whether one world ever gives way to another one behind a front (see Take). */
  fronts?: boolean;
  /**
   * The flatter we look at something, the closer its dots are to each other, so fewer of them are drawn. This is where that ends: 0.1
   * without it, and closer to 0 for a film with a lot of ground, which would be too dark far away.
   */
  flat?: number;
  /** How far its picture goes beyond the box of the drawing, above and below it, in parts of the box's height. */
  beyond: readonly [number, number];
  /** Fills in what there is to see, and returns how many of the takes it used. `has` knows which sculptures can already be seen. */
  shoot(m: Moment, has: (name: string) => boolean, takes: readonly Take[]): number;
}

/** What all drawings have in common on a frame. */
export interface Print {
  width: number;
  height: number;
  /** Pixels in a CSS pixel, CSS pixels in a unit of the drawing, and where its middle is on the canvas. */
  ratio: number;
  unit: number;
  x: number;
  y: number;
  /** Where the picture begins and where it ends, in CSS pixels. */
  top: number;
  bottom: number;
  ink: readonly number[];
  accent: readonly number[];
  dark: number;
  /** The blocks of text (see `look` in engine.ts) and how far from them the dots begin to shrink. */
  text: Float32Array;
  room: number;
  time: number;
}

export interface Projector {
  /**
   * Fetches the next file, unless one is on its way or all of them can wait. It has to be asked again and again, so while
   * nobody watches, nothing comes. A still picture needs fewer of them.
   */
  load(still: boolean): void;
  /** Looks at what there is to see on this frame. */
  shoot(m: Moment): void;
  /** Draws what hides things, and then what you see. In between is the place for whatever is further back. */
  hide(print: Print): void;
  paint(print: Print, gone?: number): void;
  /** Whether it can draw yet. That never changes in the middle of a frame, or somebody would be missing in it. */
  readonly ready: boolean;
  /** Has to know how many milliseconds every frame took, to find out how many dots this computer can draw. */
  keepUp(elapsed: number): void;
  destroy(): void;
}

interface Sculpture {
  piece: Piece;
  dots: WebGLVertexArrayObject;
  hull: WebGLVertexArrayObject;
  rows: WebGLBuffer;
  open: WebGLBuffer | null;
  bones: WebGLBuffer | null;
  /** Where something else hangs on it. */
  spots: Flock | undefined;
  /** How many of its dots are here, and how they are grouped. */
  here: number;
  groups: readonly Group[];
}

/** Dots that are the same distance from each other everywhere: how many there are, how many of them on one square unit, and where they are: the first one and the number of each part. */
interface Group {
  all: number;
  dense: number;
  parts: readonly (readonly [first: number, count: number])[];
}

/** The groups of a sculpture, if only the dots that came with the first file are here, or all of them. */
export function groupsOf({ dots, dense, groups }: Piece, here: number): readonly Group[] {
  if (!groups) return [{ all: here, dense: (dense * here) / dots, parts: [[0, here]] }];
  let first = 0, second = groups.reduce((sum, n) => sum + early(n), 0);
  return groups.map((n, i): Group => {
    const soon = early(n), later = here === dots ? n - soon : 0, parts: Group['parts'] = later ? [[first, soon], [second, later]] : [[first, soon]];
    first += soon;
    second += later;
    return { all: soon + later, dense: (dense * 2 ** (-i / 2) * (soon + later)) / n, parts };
  }).filter(({ all }) => all);
}

/** How large a dot is, in CSS pixels, when there are enough of them. A sharp screen can show finer ones. */
const sizeOf = (ratio: number) => (ratio < 1.5 ? 0.6 : 0.5);
/** The most dots that anything needs, for each square of that size (see `share` in the shader). */
const FULL = 0.86 / Math.PI;
/** The gap around a sculpture is made by moving its hull to this many sides. */
const SIDES = 4;
/** Dots cover at most this many times as much paper as usual when a slow computer can't draw all of them. */
const COARSEST = 3;

/** Milliseconds of unpacking after which the page gets a break. */
const PATIENCE = 6;
/** How often it asks for files that didn't come, and how many milliseconds it waits before that. */
const TRIES = 3, AGAIN = 3000;

/** Some browsers know that their owner pays for every byte. */
const savesData = () => (navigator as { connection?: { saveData?: boolean } }).connection?.saveData ?? false;

export function createProjector(gl: WebGL2RenderingContext, { compile, busy }: Compiler, film: Film, options: { half: boolean; onLoad(): void }): Projector {
  const some = (what: 'joints' | 'spots') => film.reels.some(({ pieces }) => Object.values(pieces).some(piece => piece[what]));
  const moving = some('joints'), crowded = some('spots'), fronts = !!film.fronts, made = madeFor.bind(null, { bones: moving, flocks: crowded, fronts, flat: film.flat ?? 0.1 });
  const hull = compile(made(HULL_VERTEX), made(HULL_FRAGMENT)), dot = compile(made(DOT_VERTEX), DOT_FRAGMENT), sky = film.sky && compile(skyShader(film.sky.glsl, film.sky.data.length / 4), DOT_FRAGMENT);
  /** The dots of the sky need no buffers, only a number each. */
  const numbers = gl.createVertexArray();
  const flocks = new Map<Flock, WebGLBuffer>();
  const here = new Map<string, Sculpture>(), takes = [new Take(), new Take(), new Take()], leaving = new AbortController();
  const queue = new Queue(film.reels.length, options.half ? 1 : 2);
  /** What a single picture needs, it needs right away. */
  const few = (reel: number) => (reel < film.few ? 0 : Infinity);
  let fetching = false, failed = 0;
  const pace = new Pace();
  let used = 0, rested = 0, ready = false;
  /** How many dots there were on the last frame, and how much more paper each of them has to cover than usual. */
  let drawn = 0, coarse = 1;

  function buffer(target: number, data: BufferSource | number): WebGLBuffer {
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    if (typeof data === 'number') gl.bufferData(target, data, gl.STATIC_DRAW);
    else gl.bufferData(target, data, gl.STATIC_DRAW);
    return b;
  }
  function attribute(at: number, type: number, stride: number, offset: number): void {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 4, type, true, stride, offset);
  }

  function follow(bones: Uint32Array | number): WebGLBuffer {
    const b = buffer(gl.ARRAY_BUFFER, bones as BufferSource | number);
    gl.enableVertexAttribArray(BONES);
    gl.vertexAttribIPointer(BONES, 1, gl.UNSIGNED_INT, 4, 0);
    return b;
  }

  /** Where all of them are, if it's there many times. */
  const flockOf = ({ flock }: Thing) => (typeof flock === 'string' ? here.get(flock)?.spots : (flock ?? undefined));
  function gather(flock: Flock): void {
    const known = flocks.get(flock);
    if (known && !flock.moving) return;
    const b = known ?? gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, flock.rows as BufferSource, flock.moving ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    flocks.set(flock, b);
  }
  /** Tells the sculpture that is about to be drawn where to stand, and returns how many of them there are. */
  function spread(program: Program, flock: Flock | undefined): number {
    if (!crowded) return 1;
    gl.uniform1i(program.at('u_flock'), Number(!!flock));
    if (flock) gl.bindBuffer(gl.ARRAY_BUFFER, flocks.get(flock)!);
    for (let i = 0; i < ALONE.length; i++) {
      if (flock) {
        gl.enableVertexAttribArray(SPOTS + i);
        gl.vertexAttribPointer(SPOTS + i, 4, gl.FLOAT, false, SPOT * 4, i * 16);
        gl.vertexAttribDivisor(SPOTS + i, 1);
      } else gl.disableVertexAttribArray(SPOTS + i);
    }
    return flock?.many ?? 1;
  }

  function arrive({ name, piece, first, rows, open, bones, hull: shape, spots }: Unpacked): void {
    let sculpture = here.get(name);
    if (shape) {
      const dots = gl.createVertexArray();
      gl.bindVertexArray(dots);
      const row = buffer(gl.ARRAY_BUFFER, piece.dots * ROW);
      attribute(0, gl.UNSIGNED_SHORT, ROW, 0);
      attribute(1, gl.UNSIGNED_BYTE, ROW, 8);
      attribute(2, gl.UNSIGNED_BYTE, ROW, 12);
      const wide = open ? buffer(gl.ARRAY_BUFFER, piece.dots * 4) : null;
      if (wide) attribute(3, gl.BYTE, 4, 0);
      const held = bones ? follow(piece.dots * 4) : null;

      const corners = gl.createVertexArray();
      gl.bindVertexArray(corners);
      buffer(gl.ARRAY_BUFFER, shape.corners as BufferSource);
      attribute(0, gl.UNSIGNED_SHORT, CORNER, 0);
      if (shape.open) {
        buffer(gl.ARRAY_BUFFER, shape.open as BufferSource);
        attribute(3, gl.BYTE, 4, 0);
      }
      if (shape.bones) follow(shape.bones);
      buffer(gl.ELEMENT_ARRAY_BUFFER, shape.triangles as BufferSource);
      gl.bindVertexArray(null);
      here.set(name, sculpture = { piece, dots, hull: corners, rows: row, open: wide, bones: held, spots, here: 0, groups: [] });
    }
    if (!sculpture) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, sculpture.rows);
    gl.bufferSubData(gl.ARRAY_BUFFER, first * ROW, rows as BufferSource);
    if (open && sculpture.open) {
      gl.bindBuffer(gl.ARRAY_BUFFER, sculpture.open);
      gl.bufferSubData(gl.ARRAY_BUFFER, first * 4, open as BufferSource);
    }
    if (bones && sculpture.bones) {
      gl.bindBuffer(gl.ARRAY_BUFFER, sculpture.bones);
      gl.bufferSubData(gl.ARRAY_BUFFER, first * 4, bones as BufferSource);
    }
    sculpture.here = first + rows.length / ROW;
    sculpture.groups = groupsOf(piece, sculpture.here);
  }

  /** Lets the page do something else, or the browser finish what it's doing. */
  async function rest(): Promise<void> {
    do await new Promise(done => setTimeout(done)); while (busy());
    rested = performance.now();
  }

  async function fetchNext(due: Film['due']): Promise<void> {
    const next = fetching ? undefined : queue.next(due);
    if (!next) return;
    fetching = true;
    const reel = film.reels[next.reel], name = reel.files[next.half], asked = performance.now();
    try {
      const file = await fetch(`/${film.folder}/${name}`, { signal: leaving.signal });
      if (!file.ok || !file.body) throw new Error(`${name} is missing`);
      const bytes = new Uint8Array(await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
      for (const piece of unpack(bytes, reel, next.half)) {
        if (busy() || performance.now() - rested > PATIENCE) await rest();
        if (leaving.signal.aborted || gl.isContextLost()) return;
        if (piece) arrive(piece);
      }
      queue.took((performance.now() - asked) / 1000);
      fetching = false;
      options.onLoad();
    } catch (error) {
      if (leaving.signal.aborted) return;
      // At some point it's no use. There still is a sky, and the page is about the text anyway.
      if (++failed >= TRIES) return console.warn('Part of the drawing did not arrive.', error);
      queue.again(next);
      setTimeout(() => {
        fetching = false;
        options.onLoad();
      }, AGAIN);
    }
  }

  function look(program: Program, { camera, iris, front, outside }: Take, print: Print): void {
    const { width, height, ratio, unit, x, y, time } = print, { near, far, lens, shift } = camera, at = program.at;
    gl.useProgram(program.handle);
    gl.uniformMatrix3fv(at('u_look'), false, camera.look);
    gl.uniform3fv(at('u_eye'), camera.eye);
    gl.uniform4f(at('u_lens'), lens, shift[0], shift[1], unit * ratio);
    gl.uniform2f(at('u_depth'), (far + near) / (far - near), (2 * far * near) / (far - near));
    gl.uniform4f(at('u_frame'), (2 * unit) / width, (2 * unit) / height, (x / width) * 2 - 1, 1 - (y / height) * 2);
    gl.uniform4f(at('u_iris'), (x + iris.x * unit) * ratio, (height - y + iris.y * unit) * ratio, iris.w * unit * ratio, iris.h * unit * ratio);
    gl.uniform2f(at('u_corner'), iris.corner * unit * ratio, iris.side);
    gl.uniform3f(at('u_moving'), 0, 0, time);
    if (fronts) {
      gl.uniform4f(at('u_front'), front.x, front.lean, time % 4096, front.side);
      gl.uniform4f(at('u_page'), 1 / (unit * ratio), 1 / (unit * ratio), -x / unit, (y - height) / unit);
    }
    gl.depthRange(outside ? 0.5 : 0, outside ? 1 : 0.5);
    // Whatever has no bones hangs on the first one.
    if (moving) gl.vertexAttribI4ui(BONES, 0, 0, 0, 0);
    if (crowded) ALONE.forEach((usual, i) => gl.vertexAttrib4fv(SPOTS + i, usual));
  }

  function put(program: Program, thing: Thing, { at: corner, size, reach = 0 }: Piece, time: number): void {
    gl.uniformMatrix4fv(program.at('u_model'), false, thing.at.m);
    gl.uniform4f(program.at('u_box'), corner[0], corner[1], corner[2], size);
    gl.uniform3f(program.at('u_moving'), thing.open * reach, thing.wind, time);
    if (moving) gl.uniform4fv(program.at('u_bones'), thing.pose ?? STILL);
  }

  /** Its middle on the page and how far it goes from there, in the units of the drawing, or nothing if it isn't in the picture. */
  function spot(thing: Thing, piece: Piece, { camera }: Take, print: Print) {
    const { at } = thing, flock = flockOf(thing), { at: corner, size } = flock ?? piece;
    if (thing.flock && !flock?.many) return undefined;
    const half = size / 2, middle = at.point(corner[0] + half, corner[1] + half, corner[2] + half), wide = size * at.size * 0.87;
    const seen = camera.project(...middle), radius = wide * camera.lens / Math.max(seen.far - wide, camera.near);
    if (seen.far + wide < camera.near || seen.far - wide > camera.far) return undefined;
    const around = seen.far < wide * 1.5; // we are so close that it can be anywhere
    if (!around && Math.max(-(seen.x + radius) * print.unit - print.x, (seen.x - radius) * print.unit + print.x - print.width) > 0) return undefined;
    if (!around && Math.max(-(seen.y + radius) * print.unit - (print.height - print.y), (seen.y - radius) * print.unit - print.y) > 0) return undefined;
    // Some in a flock are much closer than others. Those just get larger dots.
    const zoom = flock ? (flock.largest * camera.lens) / Math.max(seen.far - wide * 0.4, 0.4 * wide) : camera.lens / Math.max(seen.far - wide, camera.near);
    return { x: seen.x, y: seen.y, radius: around ? Infinity : radius, zoom, flock };
  }

  return {
    get ready() { return ready; },
    load: still => void fetchNext(still || savesData() ? few : film.due),

    shoot(m) {
      ready ||= [hull, dot, sky].every(program => program?.ready() ?? true);
      for (const take of takes) take.clear();
      used = film.shoot(m, name => ready && here.has(name), takes);
      for (const take of takes.slice(0, used)) {
        for (const thing of take.things()) {
          const flock = flockOf(thing);
          if (flock) gather(flock);
        }
      }
    },

    hide(print) {
      gl.colorMask(false, false, false, false);
      for (const take of takes.slice(0, used)) {
        look(hull, take, print);
        for (const thing of take.things()) {
          const sculpture = here.get(thing.name);
          if (!sculpture || thing.solid === 0) continue;
          const seen = spot(thing, sculpture.piece, take, print);
          if (!seen) continue;
          put(hull, thing, sculpture.piece, print.time);
          gl.uniform4f(hull.at('u_back'), sculpture.piece.back * thing.at.size, (2.24 * thing.gap) / print.width, (2.24 * thing.gap) / print.height, (2 * Math.PI) / SIDES);
          gl.uniform4fv(hull.at('u_cut'), thing.cut ? thing.fade : WHOLE);
          gl.uniform1f(hull.at('u_solid'), thing.solid);
          gl.bindVertexArray(sculpture.hull);
          const all = spread(hull, seen.flock);
          gl.drawElementsInstanced(gl.TRIANGLES, sculpture.piece.triangles * 3, gl.UNSIGNED_SHORT, 0, seen.flock ? all : thing.gap ? 1 + SIDES : 1);
        }
      }
      gl.colorMask(true, true, true, true);
      gl.depthRange(0, 1);
      gl.bindVertexArray(null);
    },

    paint(print, gone = 0) {
      const { ratio, unit, text, room } = print, size = sizeOf(ratio) * ratio, larger = size * Math.sqrt(coarse), at = dot.at;
      drawn = 0;
      if (sky && film.sky) {
        const { data, dots } = film.sky, many = options.half ? Math.round(dots * 0.4) : dots, { width, height, x, y } = print, { near, far } = takes[0].camera;
        gl.useProgram(sky.handle);
        gl.uniform4fv(sky.at('u_data'), data);
        gl.uniform4f(sky.at('u_frame'), (2 * unit) / width, (2 * unit) / height, (x / width) * 2 - 1, 1 - (y / height) * 2);
        gl.uniform4f(sky.at('u_canvas'), width, height, print.top, print.bottom);
        gl.uniform2f(sky.at('u_depth'), (far + near) / (far - near), (2 * far * near) / (far - near));
        gl.uniform4fv(sky.at('u_text'), text);
        gl.uniform1f(sky.at('u_time'), print.time);
        gl.uniform1f(sky.at('u_dark'), print.dark);
        gl.uniform1f(sky.at('u_dot'), size);
        gl.uniform1f(sky.at('u_room'), room);
        gl.uniform1f(sky.at('u_many'), many);
        gl.uniform1f(sky.at('u_there'), 1 - gone);
        gl.uniform3f(sky.at('u_ink'), print.ink[0], print.ink[1], print.ink[2]);
        gl.uniform3f(sky.at('u_accent'), print.accent[0], print.accent[1], print.accent[2]);
        gl.depthRange(0, 1);
        gl.bindVertexArray(numbers);
        gl.drawArrays(gl.POINTS, 0, many);
      }
      for (const take of takes.slice(0, used)) {
        look(dot, take, print);
        gl.uniform3fv(at('u_lamp'), take.lamp);
        gl.uniform3fv(at('u_behind'), take.behind);
        gl.uniform4f(at('u_air'), mix(take.exposure.white, take.exposure.black, print.dark), take.air.from, 1 / (take.air.to - take.air.from), take.air.thick);
        gl.uniform1f(at('u_dark'), print.dark);
        gl.uniform1f(at('u_dot'), larger);
        gl.uniform1f(at('u_ratio'), ratio);
        gl.uniform4f(at('u_canvas'), print.width, print.height, print.top, print.bottom);
        gl.uniform2f(at('u_sides'), print.x, Math.min(take.reach * unit, 1e6));
        gl.uniform4fv(at('u_text'), text);
        gl.uniform3f(at('u_ink'), print.ink[0], print.ink[1], print.ink[2]);
        gl.uniform3f(at('u_accent'), print.accent[0], print.accent[1], print.accent[2]);
        for (const thing of take.things()) {
          const sculpture = here.get(thing.name), seen = sculpture && spot(thing, sculpture.piece, take, print);
          if (!seen || !sculpture.here) continue;
          const { piece } = sculpture, px = seen.zoom * thing.at.size * unit * ratio;
          put(dot, thing, piece, print.time);
          gl.uniform4f(at('u_shine'), thing.baked, thing.front * mix(thing.bright, 1, print.dark), thing.behind, thing.glow);
          gl.uniform1f(at('u_pale'), thing.pale);
          gl.uniform1f(at('u_grooves'), thing.grooves);
          gl.uniform2f(at('u_hair'), Number(thing.combed), thing.largest);
          gl.uniform1f(at('u_room'), room * thing.room);
          gl.uniform4fv(at('u_fade'), thing.fade);
          gl.uniform1f(at('u_inside'), thing.inside);
          gl.uniform4f(at('u_there'), thing.there * (1 - gone), thing.scattered + gone * 0.6, thing.haze, thing.outline);
          gl.uniform3f(at('u_drain'), take.drain[0], take.drain[1], thing.drained);
          // On its way down the drain, it can get everywhere.
          let blocks = thing.drained ? text.length / 4 : 0;
          for (let i = 0; i < text.length && !thing.drained; i += 4) {
            const far = Math.hypot(Math.max(Math.abs(print.x + seen.x * unit - text[i]) - text[i + 2], 0), Math.max(Math.abs(print.y - seen.y * unit - text[i + 1]) - text[i + 3], 0));
            if (text[i + 2] && far < seen.radius * unit + room * 3) blocks = i / 4 + 1;
          }
          gl.uniform1i(at('u_blocks'), blocks);
          gl.bindVertexArray(sculpture.dots);
          const copies = spread(dot, seen.flock);
          for (const { all, dense, parts } of sculpture.groups) {
            // Dots that wouldn't step forward anyway don't even have to be asked.
            const close = (FULL * px * px) / (larger * larger * dense), needed = piece.whole ? thing.finer : Math.min(thing.finer, close);
            // All of them as often as they are needed, and then as many as it takes for the rest.
            const often = Math.floor(needed), rest = Math.ceil(all * (needed - often));
            gl.uniform4f(at('u_crowd'), all, dense, thing.finer, piece.has.includes('d') ? 4 : 1);
            let before = 0;
            for (const [first, count] of parts) {
              const some = clamp(rest - before, 0, count);
              gl.uniform1f(at('u_from'), first - before);
              // In a flock, everybody gets the first helper, and then everybody gets the next one.
              for (let helper = 0; helper < (seen.flock ? often : Math.min(often, 1)); helper++) {
                gl.uniform1i(at('u_first'), helper);
                gl.drawArraysInstanced(gl.POINTS, first, count, seen.flock ? copies : often);
              }
              gl.uniform1i(at('u_first'), often);
              if (some) gl.drawArraysInstanced(gl.POINTS, first, some, copies);
              drawn += (count * often + some) * copies;
              before += count;
            }
          }
        }
      }
      // One step at a time, or everybody would see it.
      coarse += (clamp((coarse * drawn) / pace.budget, 1, COARSEST) - coarse) * 0.2;
      gl.depthRange(0, 1);
      gl.bindVertexArray(null);
    },

    keepUp: elapsed => pace.count(elapsed, drawn),

    destroy() {
      leaving.abort();
      for (const { dots, hull: shape, rows, open, bones } of here.values()) {
        gl.deleteVertexArray(dots);
        gl.deleteVertexArray(shape);
        gl.deleteBuffer(rows);
        gl.deleteBuffer(open);
        gl.deleteBuffer(bones);
      }
      for (const b of flocks.values()) gl.deleteBuffer(b);
      flocks.clear();
      here.clear();
      gl.deleteVertexArray(numbers);
      used = 0;
    },
  };
}
