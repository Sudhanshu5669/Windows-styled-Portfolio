import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { compiler } from '../src/plate/program';

const LINK_STATUS = 1, COMPLETION_STATUS_KHR = 2, SYNC_STATUS = 3, SIGNALED = 4, UNSIGNALED = 5;

/** As much of WebGL as it takes to compile something. Firefox has no background to do that in. */
function browser(hasBackground: boolean) {
  const state = { finished: false };
  /** What would make the page wait for a program that isn't finished. */
  const waits = vi.fn();
  const gl = {
    LINK_STATUS, SYNC_STATUS, SIGNALED, UNSIGNALED,
    getExtension: () => (hasBackground ? { COMPLETION_STATUS_KHR } : null),
    createProgram: () => ({}),
    createShader: () => ({}),
    shaderSource() {},
    compileShader() {},
    attachShader() {},
    linkProgram: vi.fn(),
    fenceSync: () => ({}),
    flush() {},
    getSyncParameter: () => (state.finished ? SIGNALED : UNSIGNALED),
    getProgramParameter(_: WebGLProgram, what: number) {
      if (what === COMPLETION_STATUS_KHR) return state.finished;
      if (!state.finished) waits();
      return true;
    },
    isContextLost: () => false,
  };
  return { state, waits, gl, ...compiler(gl as unknown as WebGL2RenderingContext) };
}

describe('compiling shaders', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  test('never makes the page wait', () => {
    for (const hasBackground of [true, false]) {
      const { state, waits, compile } = browser(hasBackground), program = compile('', '');
      expect(program.ready()).toBe(false);
      vi.runAllTimers();
      expect(program.ready()).toBe(false);
      state.finished = true;
      expect(program.ready()).toBe(true);
      expect(waits).not.toHaveBeenCalled();
    }
  });

  test('goes on in the background, where there is one, and nobody has to stop drawing', () => {
    const { gl, parallel, compile, busy } = browser(true);
    compile('', '');
    expect(parallel).toBe(true);
    expect(gl.linkProgram).toHaveBeenCalledOnce();
    expect(busy()).toBe(false);
  });

  test('starts after this frame where there is no background, and nobody draws until it is finished', () => {
    const { state, gl, parallel, compile, busy } = browser(false);
    expect(parallel).toBe(false);
    expect(busy()).toBe(false);
    compile('', '');
    compile('', '');
    expect(gl.linkProgram).not.toHaveBeenCalled();
    expect(busy()).toBe(true);
    vi.runAllTimers();
    expect(gl.linkProgram).toHaveBeenCalledTimes(2);
    expect(busy()).toBe(true);
    state.finished = true;
    expect(busy()).toBe(false);
  });
});
