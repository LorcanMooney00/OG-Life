import { build } from '../../../src/scene/program'
import type { Plan } from '../../../src/scene/room/plan'
import { shown } from '../../../src/scene/room/shown'
import { bindLaminate, laminate } from '../../../src/scene/whiteboard/laminate'
import { REACH, seenThere } from '../../../src/scene/whiteboard/opposite'
import { OUT } from '../../../src/scene/whiteboard/shapes'
import { between, PLACES } from './along'
import { made, mix, relit, veil, type Dot } from './dots'
import { DEEP, EDGE, ROWS, type enamelOf } from './enamel'
import { renderer, type Screen } from './scene'

/** How many dots the picture has each way: just enough for what wiping has left. And how
 * many are drawn for each of them. */
const DOTS = 512
const FINE = 2
/** On a very wide screen it ends before the board does. There it fades away. */
const FADES = 0.06

const vertex = `#version 300 es
void main(){ gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1., 0, 1); }`

const list = (name: string, { length }: unknown[]) => `
uniform vec3 ${name}[${length}];
vec3 in_${name}(float at){
  float i = clamp(at, 0., .999) * ${(length - 1).toFixed(1)};
  return mix(${name}[int(i)], ${name}[int(i) + 1], fract(i));
}`

/** With the shader of the laminate itself, so that both are the same. */
const fragment = `#version 300 es
precision highp float;
out vec4 result;
${laminate}${shown}
uniform vec3 before;   // Where the reader is, from the middle of the board and its upper edge.
uniform float is;      // How large what is there looks in the board.
uniform float half_;   // How far the board goes to each side.
// Where the first of the places and rows is that the light was measured at, and how far it is
// from there to the last. And how light the board is there under what it shows.
uniform vec4 inside;
${list('places', PLACES)}
${list('rows', ROWS)}
void main(){
  vec2 there = (gl_FragCoord.xy / ${(DOTS * FINE).toFixed(1)} * 2. - 1.) * ${REACH.toFixed(1)} * large;
  vec2 spot = mix(before.xy, there, is), to = (spot - inside.xy) / inside.zw;
  vec3 made = uneven(spot);
  vec3 r = reflect(normalize(vec3(spot - before.xy, -before.z)), normalize(vec3(made.xy, 1)));
  vec2 ends = max(half_ + vec2(spot.x, -spot.x), 0.);
  vec3 under = in_places(to.x) * in_rows(to.y) * (1. - .05 * made.z);
  result = shown(under + mirrored(spot, ends, r) * (1. - .9 * made.z));
  // Without what hides the steps of the screen, as that can't be packed.
  result.rgb -= (speck(gl_FragCoord.xy) - speck(gl_FragCoord.xy + 1.)) / 255.;
}`

/** How light a colour of the screen is. */
const linear = (tone: number) => {
  const c = tone / 255
  return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92
}

/**
 * The windows and lamps behind the reader, as the laminate shows them to somebody who has
 * just come, and what wiping has left on it: what has to lie over an enamel that has nothing
 * of that. `mirrorAt` says where.
 */
export function mirroredOf(
  { size, board, top }: Screen,
  { plan, eye }: { plan: Plan; eye: number },
  { along, middle }: ReturnType<typeof enamelOf>,
) {
  const { materials, stage } = renderer
  const { gl } = stage
  const program = build(gl, vertex, fragment)
  const { at } = program
  const wide = DOTS * FINE
  // With more steps than the screen has.
  gl.getExtension('EXT_color_buffer_float')
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
  gl.bindRenderbuffer(gl.RENDERBUFFER, gl.createRenderbuffer())
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA32F, wide, wide)
  gl.framebufferRenderbuffer(
    ...([gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0] as const),
    ...([gl.RENDERBUFFER, gl.getParameter(gl.RENDERBUFFER_BINDING)] as const),
  )
  gl.viewport(0, 0, wide, wide)
  gl.useProgram(program.program)
  if (!gl.getProgramParameter(program.program, gl.LINK_STATUS))
    throw new Error('The laminate: ' + gl.getProgramInfoLog(program.program))
  bindLaminate(gl, program, plan)
  gl.uniform3f(at('dusk'), 1, 1, 1)
  // The walls are part of the enamel, for they are there all along it.
  gl.uniform3fv(at('shine'), [0, 0, 0, 0, 0, 0])
  const before = top - size[1] / 2 - OUT
  gl.uniform3f(at('before'), 0, before, eye)
  const is = seenThere(plan.k, eye)
  gl.uniform1f(at('is'), is)
  gl.uniform1f(at('half_'), board[0] / 2)
  const begins = EDGE + DEEP
  gl.uniform4f(
    ...([at('inside'), begins - board[0] / 2, -OUT - begins] as const),
    ...([PLACES.at(-1)! * plan.k, 2 * begins - board[1]] as const),
  )
  const lights = (all: Dot[]) =>
    all.map((colour) => Array.from(colour).slice(0, 3).map(linear))
  gl.uniform3fv(at('places'), lights(along).flat())
  const rows = lights(middle)
  const least = rows.map((row) => row.map((n, c) => n / rows[0][c]))
  gl.uniform3fv(at('rows'), least.flat())
  stage.texture(program, 0, 'enamel', materials.enamel.texture)
  gl.disable(gl.DEPTH_TEST)
  gl.disable(gl.BLEND)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  gl.enable(gl.DEPTH_TEST)

  const all = new Float32Array(4 * wide * wide)
  gl.readPixels(0, 0, wide, wide, gl.RGBA, gl.FLOAT, all)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  /** The mean of all that were drawn for that dot. The first row is the lowest. */
  const seen = (x: number, y: number) => {
    const sum = [0, 0, 0]
    for (let j = 0; j < FINE; j++)
      for (let i = 0; i < FINE; i++) {
        const from = 4 * ((wide - 1 - y * FINE - j) * wide + x * FINE + i)
        for (const c of [0, 1, 2]) sum[c] += (255 * all[from + c]) / FINE ** 2
      }
    return sum
  }
  /** Where on the board a dot is, from its middle and from the upper edge of its frame. */
  const spot = (n: number, before: number) =>
    before + (((2 * n + 1) / DOTS - 1) * REACH * plan.k - before) * is
  /** What still.css has there already. */
  const under = (x: number, y: number) => {
    const across = (spot(x, 0) + board[0] / 2 - begins) / plan.k
    const down = (spot(y, -before) - OUT - begins) / (board[1] - 2 * begins)
    const row = Math.min(0.999, Math.max(0, down)) * (ROWS.length - 1)
    const [a, b] = [middle[Math.floor(row)], middle[Math.floor(row) + 1]]
    return relit(between(along, across), middle[0], mix(a, b, row % 1))
  }
  return made(DOTS, DOTS, (x, y) => {
    const [r, g, b, a] = veil(under(x, y), seen(x, y))
    const inside = Math.min(x, DOTS - 1 - x) / DOTS
    return [r, g, b, a < 0.004 ? 0 : a * Math.min(1, inside / FADES)]
  })
}
