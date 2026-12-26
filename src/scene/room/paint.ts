import { place, type Point } from '../geometry'
import { along } from '../light/surface'
import type { Program } from '../program'
import type { Frame, Renderer } from '../renderer'
import { PLAIN } from '../shaders'
import { bindLight, light } from './light'
import type { Plan } from './plan'

const vertex = `#version 300 es
${along}
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in float shade;
uniform vec4 model[4], camera[4];
out vec3 at, facing;
out vec2 st;
out float open;
void main(){
  at = position; facing = normal; st = uv; open = shade;
  gl_Position = ALONG(camera, ALONG(model, position) + model[3]) + camera[3];
}`

/** What the shader of a surface begins with: where it is in the room, which way it
 * faces, its texture position, how open it is, and all of the light. */
const head = (phone: boolean) => `#version 300 es
precision highp float;
${phone ? '#define PHONE' : ''}
in vec3 at, facing;
in vec2 st;
in float open;
out vec4 result;
${light}`

/** Asks for the shader of a surface in the room, which is `main` and what it needs. */
export const paintFor = ({ stage }: Renderer, main: string) =>
  stage.program(vertex, head(stage.phone) + main)

/** Gets it ready for a picture, and says how to draw with it. */
export function paintWith(
  { stage, saved }: Renderer,
  program: Program,
  { frame, shift, plan }: { frame: Frame; shift: Point; plan: Plan },
) {
  const { gl } = stage
  const [x, y, z] = shift
  gl.useProgram(program.program)
  gl.uniform4fv(program.at('camera'), frame.camera)
  gl.uniform3f(program.at('viewer'), -x, -y, frame.eye - z)
  const dots = stage.canvas.height / frame.height
  gl.uniform1f(program.at('fine'), 1 / (dots * frame.eye))
  bindLight(gl, program, plan)
  const model = place(shift)
  return {
    gl,
    at: program.at,
    /** Draws the solids with these names. */
    draw: (...names: string[]) =>
      stage.shapes(
        names.map((name) => ({ solid: saved(name), model, kind: PLAIN })),
        program,
      ),
  }
}

/** Two looks of one colour, as a shader takes it. */
export const tone = (light: string, dark: string) => (isDark: boolean) =>
  [1, 3, 5].map(
    (i) => (parseInt((isDark ? dark : light).slice(i, i + 2), 16) / 255) ** 2.2,
  )
