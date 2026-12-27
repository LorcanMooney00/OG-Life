import type { Matrix } from '../geometry'
import { FULL } from '../light/clear'
import { toReader } from '../light/toReader'
import type { Program } from '../program'
import type { Frame } from '../renderer'
import { drift } from './drift'
import type { Weather } from './weather'

// What moves in the snow globe: its snow, and what goes over the light of its
// fire. While the shelf moves this is a part of its picture, and else it is drawn
// on a small pane before it. Both use this, so that they look the same.

/** How far in front of its middle the ball ends. Whatever is in there is behind the
 * snow, and what hides the ball hides that too. */
const FACE = 92

/** The least that a flake is from its middle to its edge, in dots. */
const LEAST = 0.9

export const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in float occlusion;
uniform vec4 camera[4];
uniform vec4 ball; // Its middle, and how large one step in it is.
uniform vec2 fire; // How far its light and its flames have died down.
uniform float dots; // Of the whole picture, half of its height.
${drift}
${toReader}
out vec2 st;
out vec3 tint;
out float strong;
// The corners of a dot that fits in a triangle.
const vec2 corners[3] = vec2[](vec2(0, 2), vec2(1.732, -1), vec2(-1.732, -1));
void main(){
  vec3 at;
  if (occlusion > 0.) {
    Flake flake = drift(position, normal, uv.y, occlusion < .75);
    // All of it falls before the cabin, wherever one sees that from.
    flake.at += toReader(flake.at, ball.xyz);
    st = corners[gl_VertexID % 3];
    // Any smaller than a dot of the screen, and it would come and go as it moves
    // from one to the next. It gets fainter instead.
    vec3 mid = ball.xyz + flake.at * ball.w;
    float far = camera[0].w * mid.x + camera[2].w * mid.z + camera[3].w;
    float least = ${LEAST.toFixed(1)} * far / (ball.w * camera[1].y * dots);
    float size = uv.x * flake.size, shown = max(size, least);
    at = flake.at + vec3(st * shown, 0) + toReader(vec3(st * shown, 0), ball.xyz);
    tint = mix(vec3(.737, .831, 1.), vec3(1., .66, .36), flake.warm);
    strong = flake.shine * size * size / (shown * shown);
  } else {
    at = position;
    st = uv;
    tint = vec3(0);
    strong = dot(normal.xy, fire);
  }
  at = ball.xyz + at * ball.w;
  gl_Position = camera[0] * at.x + camera[1] * at.y + camera[2] * at.z + camera[3];
  vec2 front = ball.xz + wayToReader(ball.xyz) * ${FACE.toFixed(1)} * ball.w;
  vec4 face = camera[0] * front.x + camera[2] * front.y + camera[3];
  gl_Position.z = gl_Position.w * face.z / face.w;
}`

// The colour is light that is added, and the last number is how much it hides.
export const fragment = `#version 300 es
precision mediump float;
in vec2 st;
in vec3 tint;
in float strong;
uniform float on;
out vec4 result;
void main(){
  float far = length(st), near = max(1. - far, 0.);
  if (tint.b == 0.) { result = vec4(0, 0, 0, strong * near * near * (3. - 2. * near)); return; }
  float heart = 1. - smoothstep(.6, 1., far);
  result = vec4(tint * near * near * near * .5 + mix(tint, vec3(1), .45) * heart, heart) * strong * on;
}`

/** The ball it is in, as it stands before the reader. */
export type Ball = { model: Matrix; weather: Weather }

/** Says where all of it is by now, in a picture that is so many dots high. */
export function blow(
  gl: WebGL2RenderingContext,
  { program, at }: Program,
  { camera, eye, view }: Pick<Frame, 'camera' | 'eye' | 'view'>,
  { model, weather }: Ball,
  high: number,
) {
  /** How far the lamp is up. */
  const on = Math.min(view.dim / FULL, 1) * (1 - view.settle)
  gl.useProgram(program)
  gl.uniform4fv(at('camera'), camera)
  gl.uniform1f(at('eye'), eye)
  gl.uniform1f(at('apart'), view.apart?.part ?? 0)
  gl.uniform4f(at('ball'), model[12], model[13], model[14], model[0])
  gl.uniform3fv(at('snow'), weather.snow)
  gl.uniform3fv(at('rest'), weather.rest)
  gl.uniform2fv(at('fire'), weather.fire)
  gl.uniform1f(at('dots'), high / 2)
  gl.uniform1f(at('on'), on)
}
