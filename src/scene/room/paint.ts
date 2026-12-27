import type { Point } from '../geometry'
import { PLAIN } from '../kinds'
import { along } from '../light/surface'
import type { Program } from '../program'
import type { Frame, Renderer } from '../renderer'
import { facing, type Side } from './fold'
import { bindLight, light } from './light'
import type { Materials } from './materials'
import type { Plan } from './plan'
import { shown } from './shown'

/** Where the pictures are that every surface sees. Those of its own come before it. */
const SEEN = 8

/** `spread` is what a surface works out at the corners of its triangles, in a function
 * of that name. In between it goes evenly from one to the next, at no cost. */
const vertex = (spread: string) => `#version 300 es
${along}
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in float shade;
uniform vec4 model[4], camera[4];
out vec3 at, facing;
out vec2 st;
out float open;
${spread && light + spread}
void main(){
  at = position; facing = normal; st = uv; open = shade;
  ${spread && 'spread();'}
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
${light}${shown}`

/** Asks for the shader of a surface in the room, which is `main` and what it needs, and
 * `spread` for what is enough to know at the corners of its triangles. */
export const paintFor = ({ stage }: Renderer, main: string, spread = '') =>
  stage.program(vertex(spread), head(stage.phone) + main)

const nothing = () => {}

/** Which room each shader was told about, and which wall of that. It keeps that in mind until
 * it changes. */
const known = new WeakMap<Program, { plan: Plan; side: Side }>()

/** Gets it ready for a picture, and says how to draw with it. `tell` hands over what
 * stays the same in each picture of the room, as the light does. */
export function paintWith(
  { stage, saved, materials }: Renderer,
  program: Program,
  {
    frame,
    shift,
    plan,
    side = 'books',
  }: { frame: Frame; shift: Point; plan: Plan; side?: Side },
  tell: (gl: WebGL2RenderingContext, at: Program['at']) => void,
) {
  const { gl } = stage
  if (program.isLeftOut) return { made: nothing, draw: nothing }
  const { model, viewer, ahead } = facing(plan, side, frame, shift)
  gl.useProgram(program.program)
  gl.uniform4fv(program.at('camera'), frame.camera)
  gl.uniform3fv(program.at('viewer'), viewer)
  gl.uniform3fv(program.at('ahead'), ahead)
  const dots = stage.canvas.height / frame.height
  gl.uniform1f(program.at('fine'), 1 / (dots * frame.eye * frame.lens))
  const had = known.get(program)
  if (had?.plan !== plan || had.side !== side) {
    bindLight(gl, program, plan, side)
    tell(gl, program.at)
    known.set(program, { plan, side })
  }
  const behind = materials[plan.isDark ? 'evening' : 'day']
  stage.texture(program, SEEN, 'surroundings', behind.texture)
  return {
    /** Lets the shader find what it is made of under these names. */
    made: (...names: (keyof Materials)[]) =>
      names.forEach((name, i) =>
        stage.texture(program, i, name, materials[name].texture),
      ),
    /** Draws the solids with these names. */
    draw: (...names: string[]) =>
      stage.shapes(
        names.map((name) => ({ solid: saved(name), model, kind: PLAIN })),
        program,
      ),
  }
}

/** Two looks of one colour, in the light that a shader reckons with. */
export function tone(light: string, dark: string) {
  const looks = [light, dark].map((look) =>
    [1, 3, 5].map((i) => {
      const c = parseInt(look.slice(i, i + 2), 16) / 255
      return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92
    }),
  )
  return (isDark: boolean) => looks[+isDark]
}
