import type { Program } from './program'

// A shader takes a while to build and to draw for the first time. Asking for a result makes
// the whole page wait for it, so all of this only ever asks whether one is there yet.

const pause = () => new Promise((done) => setTimeout(done, 4))

/** Waits for everything asked for so far. */
export async function drawn(gl: WebGL2RenderingContext) {
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
  if (!sync) return
  gl.flush()
  while (gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.UNSIGNALED)
    await pause()
  gl.deleteSync(sync)
}

async function finished(gl: WebGL2RenderingContext, programs: Program[]) {
  const aside = gl.getExtension('KHR_parallel_shader_compile')
  // The web view of an Android app doesn't have that, and builds one after another.
  if (!aside) return drawn(gl)
  const busy = ({ program }: Program) =>
    !gl.getProgramParameter(program, aside.COMPLETION_STATUS_KHR)
  while (programs.some(busy)) await pause()
}

/** Why the device can't build it, or nothing if it can. Not every device gives a reason. */
function wrongWith(gl: WebGL2RenderingContext, { program }: Program) {
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return ''
  const shaders = gl.getAttachedShaders(program) ?? []
  const said = shaders.map((shader) => gl.getShaderInfoLog(shader))
  const why = [gl.getProgramInfoLog(program), ...said].filter(Boolean)
  return why.join(' ') || 'It gave no reason.'
}

/** Waits for those that there are no books without, and throws if one can't be built. */
export async function built(gl: WebGL2RenderingContext, programs: Program[]) {
  await finished(gl, programs)
  const wrong = programs.map((one) => wrongWith(gl, one)).join(' ')
  if (wrong.trim())
    throw new Error('Could not build the book renderer. ' + wrong)
}

/** Waits for the others. What this device can't build of them is left out, and the books
 * still come. */
export async function leaveOut(
  gl: WebGL2RenderingContext,
  programs: Program[],
) {
  await finished(gl, programs)
  for (const program of programs) {
    const wrong = wrongWith(gl, program)
    program.isLeftOut = !!wrong
    if (wrong) console.warn('The room lacks what a shader draws. ' + wrong)
  }
}
