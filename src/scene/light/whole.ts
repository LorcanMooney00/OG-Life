import { blur } from './bloom'
import { carve } from './relief'
import { survey } from './heights'

/**
 * Everything that goes over a whole picture, in one shader. Nearly all it takes
 * to build one this small is there as soon as it reads a picture at all, so
 * three of them would take three times as long.
 */
const jobs = { carve, survey, blur }
export type Job = keyof typeof jobs

/** The number a job goes by in the shader. */
export const number = (job: Job) => Object.keys(jobs).indexOf(job)

// One triangle, large enough to cover it all.
export const vertex = `#version 300 es
out vec2 spot;
void main(){
  spot = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.;
  gl_Position = vec4(spot * 2. - 1., 0, 1);
}`

export const fragment = `#version 300 es
precision highp float;
uniform highp sampler2D source;
uniform int job;
in vec2 spot;
out vec4 result;
${Object.values(jobs).join('')}
void main(){
  ${Object.keys(jobs)
    .map((name, i) => `if (job == ${i}) result = ${name}();`)
    .join('\n  else ')}
}`
