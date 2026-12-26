import { STRIDE } from './geometry'

export type Program = {
  program: WebGLProgram
  at: (name: string) => WebGLUniformLocation | null
  /** This device can't build it. What it is for is left out then. */
  isLeftOut?: boolean
}

/** Asks for a shader. Whether it could be built is only known later. */
export function build(
  gl: WebGL2RenderingContext,
  vs: string,
  fs: string,
): Program {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  const found = new Map<string, WebGLUniformLocation | null>()
  return {
    program,
    at: (name: string) => {
      if (!found.has(name))
        found.set(name, gl.getUniformLocation(program, name))
      return found.get(name)!
    },
  }
}

/** Why the device can't build it, or nothing if it can. */
export function wrongWith(gl: WebGL2RenderingContext, { program }: Program) {
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return ''
  const shaders = gl.getAttachedShaders(program) ?? []
  const said = shaders.map((shader) => gl.getShaderInfoLog(shader))
  return [gl.getProgramInfoLog(program), ...said].filter(Boolean).join(' ')
}

/** One number for all corners of a mesh, to tell them from those of another. The same
 * part often has as many again in a room of another size, but others. */
export function orderOf(corners: Uint32Array) {
  let sum = corners.length
  for (let i = 0; i < corners.length; i++)
    sum = (Math.imul(sum, 31) + corners[i]) | 0
  return sum
}

/** Buffers for a mesh, laid out as every shader reads them. */
export function buffers(gl: WebGL2RenderingContext) {
  const [vao, buffer, corners] = [
    gl.createVertexArray(),
    gl.createBuffer(),
    gl.createBuffer(),
  ]
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, corners)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  let offset = 0
  for (const [i, length] of [3, 3, 2, 1].entries()) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, length, gl.FLOAT, false, STRIDE * 4, offset)
    offset += length * 4
  }
  return { vao, buffer, corners }
}
