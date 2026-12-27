import { build } from '../../../src/scene/program'
import type { Plan } from '../../../src/scene/room/plan'
import { shown } from '../../../src/scene/room/shown'
import { bindLaminate, laminate } from '../../../src/scene/whiteboard/laminate'
import { REACH, seenThere } from '../../../src/scene/whiteboard/opposite'
import { OUT } from '../../../src/scene/whiteboard/shapes'
import { made, veil, type Dot } from './dots'
import { DEEP, EDGE, ROWS } from './enamel'
import { renderer, type Screen } from './scene'

/** How many dots the picture has each way. All in it is so soft that a few are enough. And
 * how many are drawn for each of them, or it would be full of the noise that hides the steps
 * of the screen, which can't be packed. */
const DOTS = 256
const FINE = 8

const vertex = `#version 300 es
void main(){ gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1., 0, 1); }`

/** With the shader of the laminate itself, so that both are the same. */
const fragment = `#version 300 es
precision highp float;
out vec4 result;
${laminate}${shown}
uniform vec3 before;   // Where the reader is, from the middle of the board and its upper edge.
uniform float is;      // How large what is there looks in the board.
uniform vec2 inside;   // Where the first of the rows is, and how far it is from there to the last.
uniform vec3 rows[${ROWS.length}]; // How light the board is under it.
void main(){
  vec2 there = (gl_FragCoord.xy / ${(DOTS * FINE).toFixed(1)} * 2. - 1.) * ${REACH.toFixed(1)} * large;
  vec2 spot = mix(before.xy, there, is);
  vec3 made = uneven(spot);
  vec3 r = reflect(normalize(vec3(spot - before.xy, -before.z)), normalize(vec3(made.xy, 1)));
  float row = clamp((inside.x - spot.y) / inside.y, 0., .999) * ${(ROWS.length - 1).toFixed(1)};
  vec3 under = mix(rows[int(row)], rows[int(row) + 1], fract(row));
  result = shown(under + mirrored(spot, vec2(1e6), r) * (1. - .9 * made.z));
}`

/** How light a colour of the screen is. */
const linear = (tone: number) => {
  const c = tone / 255
  return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92
}

/**
 * The windows and lamps behind the reader, as the laminate shows them to somebody who has
 * just come: what has to lie over an enamel that shows none of them, and has the colours
 * `down` it. `mirrorAt` says where.
 */
export function mirroredOf(
  { size, board, top }: Screen,
  { plan, eye }: { plan: Plan; eye: number },
  down: Dot[],
) {
  const { canvas, materials, stage } = renderer
  const { gl } = stage
  const program = build(gl, vertex, fragment)
  const { at } = program
  canvas.width = canvas.height = DOTS * FINE
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.useProgram(program.program)
  if (!gl.getProgramParameter(program.program, gl.LINK_STATUS))
    throw new Error('The laminate: ' + gl.getProgramInfoLog(program.program))
  bindLaminate(gl, program, plan)
  // The walls are part of the enamel, for they are there all along it.
  gl.uniform3fv(at('shine'), [0, 0, 0, 0, 0, 0])
  gl.uniform3f(at('before'), 0, top - size[1] / 2 - OUT, eye)
  gl.uniform1f(at('is'), seenThere(plan.k, eye))
  const begins = EDGE + DEEP
  gl.uniform2f(at('inside'), -OUT - begins, board[1] - 2 * begins)
  gl.uniform3fv(
    at('rows'),
    down.flatMap((colour) => Array.from(colour, linear)),
  )
  stage.texture(program, 0, 'enamel', materials.enamel.texture)
  gl.disable(gl.DEPTH_TEST)
  gl.disable(gl.BLEND)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  gl.enable(gl.DEPTH_TEST)

  const wide = canvas.width
  const all = new Uint8Array(4 * wide * wide)
  gl.readPixels(0, 0, wide, wide, gl.RGBA, gl.UNSIGNED_BYTE, all)
  /** The mean of all that were drawn for that dot. The canvas has it upside down. */
  const seen = (x: number, y: number) => {
    const sum = [0, 0, 0]
    for (let j = 0; j < FINE; j++)
      for (let i = 0; i < FINE; i++) {
        const from = 4 * ((wide - 1 - y * FINE - j) * wide + x * FINE + i)
        for (const c of [0, 1, 2]) sum[c] += all[from + c] / FINE ** 2
      }
    return sum
  }
  /** How far down the enamel each row of dots is, as the shader has it. */
  const under = (y: number) => {
    const there = (1 - (2 * (y + 0.5)) / DOTS) * REACH * plan.k
    const from = top - size[1] / 2 - OUT
    const spot = from + (there - from) * seenThere(plan.k, eye)
    const t = (-OUT - begins - spot) / (board[1] - 2 * begins)
    const row = Math.min(0.999, Math.max(0, t)) * (ROWS.length - 1)
    const [a, b] = [down[Math.floor(row)], down[Math.floor(row) + 1]]
    return Array.from(a, (n, c) => n + (b[c] - n) * (row % 1))
  }
  return made(DOTS, DOTS, (x, y) => {
    const [r, g, b, a] = veil(under(y), seen(x, y))
    return [r, g, b, a < 0.004 ? 0 : a]
  })
}
