import { mix } from '../easing'
import type { Point } from '../geometry'
import { PLAIN } from '../kinds'
import { along } from '../light/surface'
import type { Program } from '../program'
import type { Frame } from '../stage'
import type { Renderer } from '../renderer'
import { facing, type Side } from './fold'
import { bindLight, light } from './light'
import type { Materials } from './materials'
import type { Plan } from './plan'
import { shown } from './shown'

/** Where the pictures are that every surface sees. Those of its own come before it. */
const SEEN = 8

/** `spread` is what a surface works out at the corners of its triangles, in a function
 * of that name. In between it goes evenly from one to the next, at no cost. */
const vertex = (spread: string, isThin: boolean) => `#version 300 es
${along}
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in float shade;
uniform vec4 model[4], camera[4];
${isThin ? 'centroid ' : ''}out vec3 at;
out vec3 facing;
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
const head = (phone: boolean, isThin: boolean) => `#version 300 es
precision highp float;
${phone ? '#define PHONE' : ''}
${isThin ? 'centroid ' : ''}in vec3 at;
in vec3 facing;
in vec2 st;
in float open;
out vec4 result;
${light}${shown}`

/**
 * Asks for the shader of a surface in the room, which is `main` and what it needs, and
 * `spread` for what is enough to know at the corners of its triangles. If those are thinner
 * than a dot, each is looked at where the dot has some of it. In the middle of the dot is what
 * is above or below, which may be far lighter, and single dots would flash along its edge.
 */
export const paintFor = (
  { stage }: Renderer,
  main: string,
  spread = '',
  isThin = false,
) => stage.program(vertex(spread, isThin), head(stage.phone, isThin) + main)

/** What there is of the light of the room for whoever is right in front of the books, and in
 * that of the lamp over them. The bookcase goes over to the light of the room as they step
 * back, and so does everything around it. */
const DUSK = { light: [0.36, 0.3, 0.24], dark: [0.62, 0.58, 0.53] }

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
  const { part = 1 } = frame.view?.apart ?? {}
  const dusk = DUSK[plan.isDark ? 'dark' : 'light']
  gl.uniform3fv(
    program.at('dusk'),
    dusk.map((n) => mix(n, 1, part)),
  )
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
