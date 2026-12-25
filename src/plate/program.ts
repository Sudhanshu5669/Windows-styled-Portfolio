/** A pair of shaders, and where its uniforms are. */
export interface Program {
  handle: WebGLProgram;
  at(name: string): WebGLUniformLocation | null;
  /** Until this is true, using it would make the page wait. */
  ready(): boolean;
}

export interface Compiler {
  compile(vertex: string, fragment: string, outputs?: string[]): Program;
  /** Whether the browser compiles in the background. Firefox doesn't: there, nobody can draw until it's finished. */
  parallel: boolean;
  /** True while nobody can draw. Whoever tries it anyway makes the whole page wait. */
  busy(): boolean;
}

export function compiler(gl: WebGL2RenderingContext): Compiler {
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const reached = (fence: WebGLSync) => gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.UNSIGNALED;
  /** How many programs it will start with in a moment, and the fence behind the latest one. */
  let soon = 0, last: WebGLSync | null = null;

  return {
    parallel: !!parallel,
    busy() {
      if (last && reached(last)) last = null;
      return !!(soon || last);
    },
    compile(vertex, fragment, outputs) {
      const handle = gl.createProgram();
      const start = () => {
        for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
          const shader = gl.createShader(type)!;
          gl.shaderSource(shader, source);
          gl.compileShader(shader);
          gl.attachShader(handle, shader);
        }
        if (outputs) gl.transformFeedbackVaryings(handle, outputs, gl.INTERLEAVED_ATTRIBS);
        gl.linkProgram(handle);
      };
      let fence: WebGLSync | null = null;
      if (parallel) start();
      else {
        // Firefox can't say how far it is, and asking whether it worked makes the page wait. But it does everything in
        // order. So once it gets to a fence behind the program, the program is finished. It starts when this frame is on
        // the screen, because there won't be another one until then.
        soon++;
        setTimeout(() => {
          start();
          fence = last = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          soon--;
        });
      }

      const locations = new Map<string, WebGLUniformLocation | null>();
      let checked = false;
      return {
        handle,
        at(name) {
          let location = locations.get(name);
          if (location === undefined) {
            location = gl.getUniformLocation(handle, name);
            locations.set(name, location);
          }
          return location;
        },
        ready() {
          if (checked) return true;
          if (parallel ? !gl.getProgramParameter(handle, parallel.COMPLETION_STATUS_KHR) : !fence || !reached(fence)) return false;
          if (!gl.getProgramParameter(handle, gl.LINK_STATUS) && !gl.isContextLost()) {
            const logs = (gl.getAttachedShaders(handle) ?? []).map(s => gl.getShaderInfoLog(s)).join('\n');
            throw new Error(`Drawing shader failed: ${gl.getProgramInfoLog(handle)}\n${logs}`);
          }
          return (checked = true);
        },
      };
    },
  };
}
