// Runs one drawing at a time on one canvas.
//
// The canvas can be larger than the drawing. On a wide screen it lies behind the
// whole page: the drawing sits in its own box (the stage), scrolls with it, and
// the dots are free to leave for the margins. They never cross any text.
//
// Per frame: one transform-feedback pass that moves the dots, then two draw
// calls (invisible discs that hide what is behind a surface, then the dots).
// A drawing that is as wide as the page does the same for the dots of its sides, and one
// with a film in it draws the sculptures of that in front (see film/index.ts).
// It allocates next to nothing while it runs, and only runs while it can be seen.

import type { Camera, Figure, Moment } from './figure';
import { figureFor, type FigureName } from './figures';
import { createProjector, type Film, type Print, type Projector } from './film';
import { compiler, type Compiler, type Program } from './program';
import { DRAW_FRAGMENT, DRAW_VERTEX, MAX_TEXT, moveShader, NO_FRAGMENT } from './shaders';
import { countBelow, FULL_SIZE, outwards, STRIDE, Stipple } from './stipple';

const STATE_BYTES = 32; // position + strength, velocity + accent
const CAMERA_DISTANCE = 4.2;
/** Skip a frame rather than run faster than this. Saves battery at 120 Hz. */
const MIN_FRAME_MS = 10.5;
const SLOW_FRAME_MS = 21;
/** Where a drawing is frozen for visitors who prefer reduced motion. */
const STILL_TIME = 21;
/** Seconds between looks at where the text is. */
const LOOK = 0.5;
/** How far from text the dots begin to shrink, in CSS pixels. */
const ROOM = 48;
/** Seconds it takes the sculptures of a film to fall apart when somebody goes to another page. */
const LEAVING = 0.45;
/** Enough for a sharp picture on any laptop. Larger screens get a slightly softer one instead of a slower one. */
const MAX_PIXELS = 8e6;

type Rgb = readonly [number, number, number];

export interface Palette {
  ink: Rgb;
  accent: Rgb;
  dark: boolean;
}

/** An element, or a range of text when its box is much larger than the words in it. */
type Block = Pick<Element, 'getBoundingClientRect'>;

export interface EngineOptions {
  /** Whether there is a title in the top left corner of a drawing's box. Asked again when the canvas changes size. */
  beside(stage: HTMLElement): boolean;
  /** The column of text. Drawings that fill the whole page stay out of it. */
  column: HTMLElement;
  /** How much of the window the menu covers at the top, in CSS pixels. */
  menu: number;
  /** Everything the dots have to keep clear of. */
  text(): Block[];
  dots: number;
  maxPixelRatio: number;
  still: boolean;
  palette: Palette;
  /** Called while a figure has an anchor: centre and radius in CSS pixels, within its box. */
  onAnchor?(x: number, y: number, radius: number, shown: boolean): void;
}

export interface Engine {
  /** Draws something. `stage` is the box it is composed for. */
  show(name: FigureName, stage: HTMLElement, variant?: number): void;
  /** Gets another drawing ready, so that switching to it later costs nothing. Does a little at a time, and returns true while there is more to do. */
  prepare(name: FigureName): boolean;
  /** Only does the part of that which goes on in the background, and returns true until it's finished. That can take seconds. */
  compile(name: FigureName): boolean;
  /** Whether there is a background. In Firefox there isn't, so there the drawing on show stands still for as long as that takes. */
  readonly parallel: boolean;
  /** Tells the drawing that somebody clicked on it. */
  tap(): void;
  setPalette(palette: Palette): void;
  setStill(still: boolean): void;
  /** Seconds the drawing has been watched. */
  readonly time: number;
  destroy(): void;
}

type Pair<T> = [T, T];

/** Dots, and where they are. There is one buffer for this frame and one for the next, and they take turns. */
interface Crowd {
  state: Pair<WebGLBuffer>;
  feedback: Pair<WebGLTransformFeedback>;
  random: WebGLBuffer;
}

/** Dots that know where they belong in a drawing. */
interface Group extends Crowd {
  layout: Pair<WebGLVertexArrayObject>;
  /** How many of them to draw. */
  dots: number;
  /** Which of them hide something. The others have no part in the first of the two draw calls. */
  hiding: Uint32Array;
}

interface Loaded {
  name: FigureName;
  variant: number;
  figure: Figure;
  beside: Camera;
  move: Program;
  /** The dots that all drawings share, and the ones that only its sides have. */
  groups: Group[];
  sides?: Stipple;
}

interface Request {
  name: FigureName;
  variant: number;
  stage: HTMLElement;
}

/** Returns null when WebGL2 is unavailable, so the page can do without. */
export function createEngine(canvas: HTMLCanvasElement, options: EngineOptions): Engine | null {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: true,
    stencil: false,
    powerPreference: 'low-power',
    premultipliedAlpha: true,
  });
  if (!gl) return null;

  const { dots } = options;

  // --- GPU resources. Rebuilt from scratch if the browser drops the context. ---

  let shaders: Compiler;
  let everyone: Crowd; // the dots that all drawings share
  let draw: Program;
  let programs = new Map<string, Program>();
  let loaded = new Map<string, Loaded>();
  let projector: { film: Film; plays: Projector } | null = null;

  function buffer(data: ArrayBufferView | ArrayBuffer | number, usage: number): WebGLBuffer {
    const b = gl!.createBuffer();
    gl!.bindBuffer(gl!.ARRAY_BUFFER, b);
    if (typeof data === 'number') gl!.bufferData(gl!.ARRAY_BUFFER, data, usage);
    else gl!.bufferData(gl!.ARRAY_BUFFER, data as BufferSource, usage);
    return b;
  }

  function setUp(): void {
    const g = gl!;
    shaders = compiler(g);
    programs = new Map();
    loaded = new Map();
    draw = shaders.compile(DRAW_VERTEX, DRAW_FRAGMENT);

    // Dots start as invisible dust scattered over the whole canvas.
    const dust = new Float32Array(dots * 8);
    for (let i = 0; i < dots; i++) {
      // Same left-to-right ordering as Stipple.finish, so they do not have to cross.
      dust[i * 8] = -1.5 + (3 * i) / dots + (Math.random() - 0.5) * 0.5;
      dust[i * 8 + 1] = (Math.random() - 0.5) * 2.4;
      dust[i * 8 + 2] = (Math.random() - 0.5) * 0.8;
    }
    everyone = gather(dots, dust);
    // For the joints of a rig. Uniform blocks look for their numbers in place 0 unless told otherwise.
    g.bindBufferBase(g.UNIFORM_BUFFER, 0, g.createBuffer());

    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.enable(g.DEPTH_TEST);
    g.depthFunc(g.LEQUAL);
    g.clearColor(0, 0, 0, 0);
  }

  /** Makes this many dots. `dust` has eight numbers for each, as in the shaders (a_pos and a_vel). Without it, all of them are zero. */
  function gather(count: number, dust: Float32Array | number = count * STATE_BYTES): Crowd {
    const g = gl!, seeds = new Uint8Array(count * 4), MOST = 65536; // the browser doesn't give out more random bytes at once
    for (let i = 0; i < seeds.length; i += MOST) crypto.getRandomValues(seeds.subarray(i, i + MOST));
    const state: Crowd['state'] = [buffer(dust, g.DYNAMIC_COPY), buffer(dust, g.DYNAMIC_COPY)];
    const random = buffer(seeds, g.STATIC_DRAW);
    g.bindBuffer(g.ARRAY_BUFFER, null);
    const feedback = state.map(to => {
      const tf = g.createTransformFeedback();
      g.bindTransformFeedback(g.TRANSFORM_FEEDBACK, tf);
      g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER, 0, to);
      return tf;
    }) as Crowd['feedback'];
    g.bindTransformFeedback(g.TRANSFORM_FEEDBACK, null);
    return { state, feedback, random };
  }

  /** Tells dots where they belong. */
  function seat(crowd: Crowd, stipple: Stipple): Group {
    const g = gl!, finished = stipple.finish(), hiding = Stipple.hiding(finished), marks = buffer(finished, g.STATIC_DRAW), list = g.createBuffer();
    const layout = crowd.state.map(state => {
      const vao = g.createVertexArray();
      g.bindVertexArray(vao);
      g.bindBuffer(g.ARRAY_BUFFER, state);
      g.enableVertexAttribArray(0);
      g.vertexAttribPointer(0, 4, g.FLOAT, false, STATE_BYTES, 0);
      g.enableVertexAttribArray(1);
      g.vertexAttribPointer(1, 4, g.FLOAT, false, STATE_BYTES, 16);
      g.bindBuffer(g.ARRAY_BUFFER, marks);
      g.enableVertexAttribArray(2);
      g.vertexAttribPointer(2, 4, g.SHORT, true, STRIDE, 0);
      g.enableVertexAttribArray(3);
      g.vertexAttribPointer(3, 4, g.BYTE, true, STRIDE, 8);
      g.enableVertexAttribArray(4);
      g.vertexAttribIPointer(4, 4, g.UNSIGNED_BYTE, STRIDE, 12);
      g.bindBuffer(g.ARRAY_BUFFER, crowd.random);
      g.enableVertexAttribArray(5);
      g.vertexAttribPointer(5, 4, g.UNSIGNED_BYTE, true, 0, 0);
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, list);
      return vao;
    }) as Group['layout'];
    g.bufferData(g.ELEMENT_ARRAY_BUFFER, hiding, g.STATIC_DRAW);
    g.bindVertexArray(null);
    return { ...crowd, layout, dots: stipple.count, hiding };
  }

  /** Whoever plays this film. */
  function screen(film: Film): Projector {
    if (projector?.film !== film) {
      projector?.plays.destroy();
      const plays = createProjector(gl!, shaders, film, { half: dots < FULL_SIZE, onLoad: () => { if (still) later(); } });
      projector = { film, plays };
    }
    return projector.plays;
  }

  /** Moves the dots of this drawing. */
  function programFor({ glsl }: Figure): Program {
    let move = programs.get(glsl);
    if (!move) programs.set(glsl, move = shaders.compile(moveShader(glsl), NO_FRAGMENT, ['v_pos', 'v_vel']));
    return move;
  }

  const isWhole = ({ figure, sides }: Loaded) => Boolean(sides) || !figure.sides;

  /**
   * Gets a drawing ready, one step every time somebody asks for it, so that no frame has to wait for all of it. Nothing until it
   * has everything, or while the browser is too busy to take any of it.
   */
  function load(name: FigureName, variant: number): Loaded | null {
    const key = `${name}:${variant}`;
    let entry = loaded.get(key);
    if (!entry) {
      const figure = figureFor(name, variant), move = programFor(figure);
      if (shaders.busy()) return null;

      const stipple = new Stipple(dots, 7);
      figure.build(stipple);
      entry = { name, variant, figure, beside: { ...figure.camera, ...figure.beside }, move, groups: [seat(everyone, stipple)] };
      loaded.set(key, entry);
    } else if (!isWhole(entry)) {
      const { sides } = entry.figure, scale = dots / FULL_SIZE;
      entry.sides = new Stipple(Math.round(sides!.dots * scale), 7, scale, outwards);
      sides!.build(entry.sides);
      entry.groups.push(seat(gather(entry.sides.count), entry.sides));
    }
    return isWhole(entry) ? entry : null;
  }

  // --- What is on show ---

  let still = options.still;
  let time = still ? STILL_TIME : 0;
  let since = 0;
  let now = 0; // which state buffer is current
  let current: Loaded | null = null;
  let stage: HTMLElement | null = null; // the box it is in
  let wanted: Request | null = null;
  let asked: Request | null = null; // the latest one, kept in case the browser drops the context

  let palette = options.palette;
  let ink: number[] = [...palette.ink];
  let accent: number[] = [...palette.accent];
  let dark = palette.dark ? 1 : 0;
  let room = ROOM;

  const cam = { yaw: 0, pitch: 0, at: [0, 0, 0] };
  /** Where the middle of the drawing is on the canvas, and CSS pixels per world unit. */
  const view = { x: 0, y: 0, unit: 0 };
  /** How far that still is from where it should be, after a change of drawing. */
  const drift = { x: 0, y: 0, unit: 1 };
  let fresh = true;
  /** The blocks of text: middle and half the size, first from the corner of the stage and then on the canvas. */
  const blocks = new Float32Array(MAX_TEXT * 4), clear = new Float32Array(MAX_TEXT * 4);
  let looked = -1;
  const matrix = new Float32Array(9);
  const live = new Float32Array(4);
  const lived = new Float32Array(4);

  let width = 0, height = 0, ratio = 1, quality = 1, beside = false;

  let mouse: { x: number; y: number } | null = null; // client coordinates
  let pressed = false;
  let leanX = 0, leanY = 0, touch = 0;
  const pointer = { x: 0, y: 0 };
  /** What a film has to know to draw itself, and how long ago the last one was on. */
  const print: Print = { width: 0, height: 0, ratio: 1, unit: 1, x: 0, y: 0, top: 0, bottom: 0, ink, accent, dark, text: clear, room, time: 0 };
  let parted = Infinity;
  const moment: Moment = {
    time: 0, dt: 0, since: 0, still: false, pointer: null, pressed: false, beside: false, scrolled: 0, top: 0, bottom: 0, unit: 1, half: 0, column: 0, project,
  };

  function measure(): void {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const r = Math.min(devicePixelRatio || 1, options.maxPixelRatio, Math.sqrt(MAX_PIXELS / (w * h || 1))) * quality;
    const pw = Math.max(1, Math.round(w * r)), ph = Math.max(1, Math.round(h * r));
    width = w;
    height = h;
    ratio = r;
    if (stage) beside = options.beside(stage);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
  }

  /** Works out where the drawing goes. `page` is the canvas and `box` the drawing's own place in it. */
  function place(dt: number, page: DOMRect, box: DOMRect, { fit, shift = [0, 0] }: Camera): void {
    const unit = Math.min(box.width / 2 / fit[0], box.height / 2 / fit[1]);
    const x = box.left - page.left + box.width / 2 + shift[0] * unit;
    const y = box.top - page.top + box.height / 2 + shift[1] * unit;

    // It follows the page exactly while scrolling, but glides to a new place.
    if (fresh && view.unit) {
      drift.x = view.x - x;
      drift.y = view.y - y;
      drift.unit = view.unit / unit;
    }
    fresh = false;
    const left = still ? 0 : Math.exp(-dt * 3.2);
    drift.x *= left;
    drift.y *= left;
    drift.unit = 1 + (drift.unit - 1) * left;
    view.x = x + drift.x;
    view.y = y + drift.y;
    view.unit = unit * drift.unit;
  }

  /** Text scrolls along with the stage, so once in a while is often enough to look where it is. */
  function look(page: DOMRect, box: DOMRect): void {
    if (fresh || still || time > looked + LOOK) {
      looked = time;
      blocks.fill(0);
      options.text().slice(0, MAX_TEXT).forEach((block, i) => {
        const r = block.getBoundingClientRect();
        blocks[i * 4] = (r.left + r.right) / 2 - box.left;
        blocks[i * 4 + 1] = (r.top + r.bottom) / 2 - box.top;
        blocks[i * 4 + 2] = r.width / 2;
        blocks[i * 4 + 3] = r.height / 2;
      });
    }
    for (let i = 0; i < clear.length; i += 4) {
      // An empty one goes where no dot will ever be.
      clear[i] = blocks[i + 2] ? blocks[i] + box.left - page.left : -1e4;
      clear[i + 1] = blocks[i + 1] + box.top - page.top;
      clear[i + 2] = blocks[i + 2];
      clear[i + 3] = blocks[i + 3];
    }
  }

  function aim(dt: number, target: Camera): void {
    const k = still ? 1 : 1 - Math.exp(-dt * 3.2);
    cam.yaw += (target.yaw - cam.yaw) * k;
    cam.pitch += (target.pitch - cam.pitch) * k;
    for (let i = 0; i < 3; i++) cam.at[i] += (target.at[i] - cam.at[i]) * k;

    // The view leans a little with the pointer, which gives the dots their depth.
    const lean = mouse && !still ? target.lean ?? 1 : 0;
    leanX += (lean * Math.max(-1.4, Math.min(1.4, pointer.x)) - leanX) * (1 - Math.exp(-dt * 3));
    leanY += (lean * Math.max(-1.4, Math.min(1.4, pointer.y)) - leanY) * (1 - Math.exp(-dt * 3));
    const yaw = cam.yaw - leanX * 0.09, pitch = cam.pitch + leanY * 0.05;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    matrix.set([cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy]);
  }

  /** Where a place in the drawing turns up, and how much larger things look there. */
  function project(px: number, py: number, pz: number) {
    const m = matrix, x = px - cam.at[0], y = py - cam.at[1], z = pz - cam.at[2];
    const zoom = CAMERA_DISTANCE / (CAMERA_DISTANCE - (m[2] * x + m[5] * y + m[8] * z));
    return { x: (m[0] * x + m[3] * y + m[6] * z) * zoom, y: (m[1] * x + m[4] * y + m[7] * z) * zoom, zoom };
  }

  /** The first draw call only goes through the dots that `hide` something. */
  function paint(groups: Group[], hide = false): void {
    for (const { layout, dots, hiding } of groups) {
      gl!.bindVertexArray(layout[now]);
      if (hide) gl!.drawElements(gl!.POINTS, countBelow(hiding, dots), gl!.UNSIGNED_INT, 0);
      else gl!.drawArrays(gl!.POINTS, 0, dots);
    }
  }

  /** From here on, this frame is the last one. */
  function remember({ joints }: Figure): void {
    lived.set(live);
    joints?.copyWithin(joints.length / 2, 0);
  }

  function frame(dt: number): void {
    const g = gl!;
    let first = false;
    if (wanted) {
      const next = load(wanted.name, wanted.variant), { film } = figureFor(wanted.name, wanted.variant);
      // There is more to a film, and none of it has to wait until its dots can move.
      if (film && !current?.figure.film) screen(film).load(still);
      if (next?.move.ready() && draw.ready()) {
        // A new drawing lets the dots drift first. Something else held up in the same cave does not.
        if (next.move !== current?.move) since = 0;
        current = next;
        stage = wanted.stage;
        beside = options.beside(stage); // the same box can be next to a title on one page, and not on another
        wanted = null;
        fresh = first = true;
      } else if (still) {
        later(); // no loop is running, so ask again
      }
    }
    if (!current || !stage || !width || !height) return;

    time += dt;
    since += dt;

    const page = canvas.getBoundingClientRect(), box = stage.getBoundingClientRect();
    if (!box.width) return; // the page has changed, and the next drawing is on its way
    const camera = beside ? current.beside : current.figure.camera;
    look(page, box);
    place(dt, page, current.figure.everywhere ? page : box, camera);
    const { unit } = view;

    let onStage = false;
    if (mouse) {
      const within = (r: DOMRect) => mouse!.x >= r.left && mouse!.x <= r.right && mouse!.y >= r.top && mouse!.y <= r.bottom;
      pointer.x = (mouse.x - page.left - view.x) / unit;
      pointer.y = -(mouse.y - page.top - view.y) / unit;
      onStage = within(box);
      touch += ((within(page) ? 1 : 0) - touch) * (1 - Math.exp(-dt * 10));
    } else {
      touch *= Math.exp(-dt * 10);
    }
    aim(dt, camera); // before the figure gets to see the moment, because it may ask where things turn up

    moment.time = time;
    moment.dt = dt;
    moment.since = since;
    moment.still = still;
    moment.pointer = mouse ? pointer : null;
    moment.pressed = pressed && onStage;
    moment.beside = beside;
    moment.scrolled = scrollY / unit;
    moment.top = (page.top + view.y - options.menu) / unit;
    moment.bottom = (page.top + view.y - box.bottom) / unit;
    moment.unit = unit;
    moment.half = width / 2 / unit;
    moment.column = options.column.clientWidth / 2 / unit;
    const turn = current.figure.turn?.(moment) ?? current.variant;
    const other = turn !== current.variant && load(current.name, turn);
    if (other) {
      current = other;
      first = true;
    }
    const { figure } = current, { joints } = figure;
    remember(figure);
    figure.live?.(moment, live);
    if (first || still) remember(figure);
    const plays = figure.film ? screen(figure.film) : null;
    if (plays) {
      plays.load(still);
      plays.shoot(moment);
      print.top = box.top - page.top - figure.film!.beyond[0] * box.height;
      print.bottom = box.bottom - page.top + figure.film!.beyond[1] * box.height;
      parted = 0;
    } else {
      parted += dt;
    }

    const fade = still ? 1 : 1 - Math.exp(-dt * 6);
    for (let i = 0; i < 3; i++) {
      ink[i] += (palette.ink[i] - ink[i]) * fade;
      accent[i] += (palette.accent[i] - accent[i]) * fade;
    }
    dark += ((palette.dark ? 1 : 0) - dark) * fade;
    room += ((figure.room ?? ROOM) - room) * fade;

    // Move.
    const next = 1 - now;
    const { move, groups, sides } = current, { aside } = figure, wide = aside && !beside;
    // The sides end where the canvas does, after a first frame that puts all of them in their places. Next to a
    // title there is no room for them.
    if (sides) groups[1].dots = !wide ? 0 : first ? sides.count : sides.before(moment.half + 0.3);
    g.useProgram(move.handle);
    g.uniform1f(move.at('u_time'), time);
    g.uniform1f(move.at('u_dt'), dt);
    g.uniform1f(move.at('u_since'), since);
    g.uniform1f(move.at('u_dark'), dark);
    g.uniform4fv(move.at('u_live'), live);
    g.uniform4fv(move.at('u_lived'), lived);
    g.uniform4f(move.at('u_pointer'), pointer.x, pointer.y, 0.2, touch * (pressed ? 34 : 15));
    g.uniformMatrix3fv(move.at('u_cam'), false, matrix);
    g.uniform3f(move.at('u_at'), cam.at[0], cam.at[1], cam.at[2]);
    g.uniform1f(move.at('u_dist'), CAMERA_DISTANCE);
    if (figure.data) g.uniform4fv(move.at('u_data'), figure.data);
    if (joints) g.bufferData(g.UNIFORM_BUFFER, joints, g.STREAM_DRAW);
    g.uniform1i(move.at('u_wide'), wide ? 1 : 0);
    if (wide) g.uniform1fv(move.at('u_aside'), aside);

    g.enable(g.RASTERIZER_DISCARD);
    groups.forEach(({ layout, feedback, dots }, i) => {
      // The sides don't come from another drawing, so they start in their places.
      g.uniform1f(move.at('u_snap'), still || (first && i) ? 1 : 0);
      g.uniform1f(move.at('u_grow'), i && !still ? since : 60);
      g.bindVertexArray(layout[now]);
      g.bindTransformFeedback(g.TRANSFORM_FEEDBACK, feedback[next]);
      g.beginTransformFeedback(g.POINTS);
      g.drawArrays(g.POINTS, 0, dots);
      g.endTransformFeedback();
    });
    g.bindTransformFeedback(g.TRANSFORM_FEEDBACK, null);
    g.disable(g.RASTERIZER_DISCARD);
    now = next;

    // Draw.
    g.viewport(0, 0, canvas.width, canvas.height);
    g.depthMask(true);
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    g.useProgram(draw.handle);
    g.uniformMatrix3fv(draw.at('u_cam'), false, matrix);
    g.uniform3f(draw.at('u_at'), cam.at[0], cam.at[1], cam.at[2]);
    g.uniform1f(draw.at('u_dist'), CAMERA_DISTANCE);
    const dot = Math.max(0.82, Math.min(2, unit * (figure.grain ?? 0.0044)));
    g.uniform4f(draw.at('u_frame'), (2 * unit) / width, (2 * unit) / height, unit * ratio, dot * ratio);
    g.uniform4f(draw.at('u_canvas'), (view.x / width) * 2 - 1, 1 - (view.y / height) * 2, width, height);
    g.uniform4fv(draw.at('u_text'), clear);
    g.uniform1f(draw.at('u_room'), room);
    g.uniform1f(draw.at('u_thin'), figure.thin ?? 0.045);
    g.uniform1f(draw.at('u_far'), figure.far ?? CAMERA_DISTANCE * 4);
    g.uniform3f(draw.at('u_ink'), ink[0], ink[1], ink[2]);
    g.uniform3f(draw.at('u_accent'), accent[0], accent[1], accent[2]);
    g.uniform1i(draw.at('u_wide'), wide ? 1 : 0);
    if (wide) g.uniform1fv(draw.at('u_aside'), aside);
    g.uniform1i(draw.at('u_bleeds'), wide || plays ? 1 : 0);
    g.uniform1i(draw.at('u_backdrop'), plays ? 1 : 0);

    // What is left of a film that has just ended falls apart. Without motion there is no such thing.
    const reel = plays ?? (parted < LEAVING && !still ? projector?.plays : null);
    if (reel) Object.assign(print, { width, height, ratio, unit, x: view.x, y: view.y, ink, accent, dark, room, time });
    if (plays) {
      if (plays.ready) plays.hide(print);
      else if (still) later(); // no loop is running, so ask again
      g.useProgram(draw.handle);
    } else {
      g.uniform1i(draw.at('u_hide'), 1);
      g.colorMask(false, false, false, false);
      paint(groups, true);
      g.colorMask(true, true, true, true);
    }

    g.uniform1i(draw.at('u_hide'), 0);
    g.depthMask(false);
    paint(groups);
    if (reel?.ready) reel.paint(print, plays ? 0 : parted / LEAVING);
    g.bindVertexArray(null);

    if (figure.anchor && options.onAnchor) {
      const { p, size, shown } = figure.anchor(time), { x, y, zoom } = project(...p);
      options.onAnchor(
        page.left - box.left + view.x + x * unit,
        page.top - box.top + view.y - y * unit,
        size * zoom * unit,
        shown && since > 0.6 || (still && shown),
      );
    }
  }

  // --- When to run ---

  let handle = 0;
  let last = 0;
  let onScreen = true;
  let lost = false;
  let slow = 0, counted = 0;

  function tick(stamp: number): void {
    // The next frame is asked for at the very end. So a drawing that fails does it once, and not sixty times a second.
    handle = 0;
    const elapsed = stamp - last;
    if (elapsed >= MIN_FRAME_MS) {
      last = stamp;
      if (!shaders.busy()) {
        // First, because a canvas of another size is empty.
        keepUp(elapsed);
        frame(Math.min(elapsed, 34) / 1000);
      }
    }
    handle = requestAnimationFrame(tick);
  }

  /** Struggling? Then draw fewer pixels rather than fewer frames. A film draws fewer dots. */
  function keepUp(elapsed: number): void {
    if (current?.figure.film) return projector?.plays.keepUp(elapsed);
    if (elapsed >= 200) return;
    slow += elapsed;
    if (++counted < 50) return;
    if (slow / 50 > SLOW_FRAME_MS && quality > 0.5) {
      quality *= 0.8;
      measure();
    }
    slow = counted = 0;
  }

  function update(): void {
    const seen = onScreen || (asked && figureFor(asked.name, asked.variant).everywhere);
    const run = seen && !still && !lost && !document.hidden;
    if (run && !handle) {
      last = performance.now();
      handle = requestAnimationFrame(tick);
    } else if (!run && handle) {
      cancelAnimationFrame(handle);
      handle = 0;
      // The stage has gone, but a canvas behind the whole page has not.
      if (!seen) gl!.clear(gl!.COLOR_BUFFER_BIT);
    }
  }

  let pending = 0;
  /** Paint a single frame soon. Used when there is no loop running. */
  function later(): void {
    if (pending || lost) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      if (handle || lost) return;
      if (shaders.busy()) later();
      else frame(0);
    });
  }

  // --- Listeners ---

  const listeners = new AbortController();
  const on = { signal: listeners.signal, passive: true } as const;

  const size = new ResizeObserver(() => {
    measure();
    if (!handle) later();
  });
  size.observe(canvas);
  const sight = new IntersectionObserver(entries => {
    onScreen = entries[entries.length - 1].isIntersecting;
    update();
  });

  document.addEventListener('visibilitychange', update, on);
  addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY }; }, on);
  addEventListener('pointerdown', e => { pressed = true; mouse = { x: e.clientX, y: e.clientY }; }, on);
  const release = (e: PointerEvent) => {
    pressed = false;
    if (e.pointerType !== 'mouse') mouse = null;
  };
  addEventListener('pointerup', release, on);
  addEventListener('pointercancel', release, on);
  addEventListener('blur', () => { pressed = false; }, on); // whoever lets go in another window doesn't do so here
  document.documentElement.addEventListener('pointerleave', () => { mouse = null; pressed = false; }, on);

  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); // tells the browser we can recover
    lost = true;
    projector?.plays.destroy(); // nobody needs the files anymore that are still on their way to it
    projector = null;
    update();
  }, { signal: listeners.signal });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    current = null;
    wanted = asked;
    setUp();
    update();
    if (still) later();
  }, on);

  // --- Go ---

  setUp();
  measure();
  update();

  return {
    get time() { return time; },
    get parallel() { return shaders.parallel; },
    show(name, box, variant = 0) {
      if (box !== asked?.stage) {
        sight.disconnect();
        sight.observe(box);
        onScreen = true; // until it reports back
      }
      asked = wanted = { name, variant, stage: box };
      looked = -1; // the last drawing may stay on for a while, and the text is another one already
      update();
      if (!handle) later();
    },
    prepare(name) {
      const { variants = 1 } = figureFor(name);
      for (let i = 0; i < variants && !lost; i++) {
        const known = loaded.get(`${name}:${i}`);
        if (known && isWhole(known)) continue;
        load(name, i);
        return true;
      }
      return false;
    },
    compile(name) {
      return !lost && !programFor(figureFor(name)).ready();
    },
    tap() {
      current?.figure.tap?.();
      if (!handle) later();
    },
    setPalette(next) {
      palette = next;
      if (still) { ink = [...next.ink]; accent = [...next.accent]; }
      if (!handle) later();
    },
    setStill(next) {
      if (still === next) return;
      still = next;
      update();
      if (still) later();
    },
    destroy() {
      listeners.abort();
      size.disconnect();
      sight.disconnect();
      if (handle) cancelAnimationFrame(handle);
      if (pending) cancelAnimationFrame(pending);
      handle = pending = 0;
      lost = true;
      projector?.plays.destroy();
      // Hands the GPU memory back now instead of whenever the canvas is collected.
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
