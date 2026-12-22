import { STRIDE, type Matrix, type Mesh, type Point } from './geometry'
import {
  depthFragment,
  depthVertex,
  fragment,
  PLAIN,
  vertex,
  WINDOW,
} from './shaders'

export type Picture = { texture: WebGLTexture; width: number; height: number }
type Solid = { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; count: number }
export type Item = {
  solid: Solid
  model: Matrix
  kind: number
  colour?: string
  art?: Picture
  back?: Picture
  grainScale?: number
  casts?: boolean
  /** Drawn over everything before it. */
  held?: boolean
  /** 1 ignores shadows, 0 receives them in full. */
  shelter?: number
}
export type Light = {
  /** How far back the scene reaches, so shadows cover all of it. */
  depth: number
  pool: Point
  /** 0 is lamplight, 1 is the plain light of the finished page. */
  settle: number
  dim: number
}

const direction: Point = [-0.5, 0.62, 0.86]
const size = Math.hypot(...direction)
const lamp = direction.map((n) => n / size) as Point

function linear(hex: string) {
  return [1, 3, 5].map((i) =>
    Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2),
  )
}

export class Renderer {
  readonly canvas = document.createElement('canvas')
  lost = false
  width = 0
  height = 0
  /** Distance from the reader to the page. */
  eye = 2000
  private gl: WebGL2RenderingContext
  private main: ReturnType<Renderer['program']>
  private depth: ReturnType<Renderer['program']>
  private map: WebGLTexture
  private target: WebGLFramebuffer
  private compare: WebGLSampler
  private white: Picture
  private solids = new Map<string, Solid>()
  private mapSize: number
  private ratio = 1
  private slow = 0

  private light: boolean

  constructor(light: boolean) {
    this.light = light
    const canvas = this.canvas
    canvas.className = 'book-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      powerPreference: 'high-performance',
    })
    if (!gl) throw new Error('WebGL is unavailable')
    this.gl = gl
    canvas.addEventListener('webglcontextlost', () => (this.lost = true))
    this.main = this.program(vertex, fragment)
    this.depth = this.program(depthVertex, depthFragment)
    this.mapSize = light ? 1024 : 2048
    this.map = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.map)
    gl.texStorage2D(
      gl.TEXTURE_2D,
      1,
      gl.DEPTH_COMPONENT24,
      this.mapSize,
      this.mapSize,
    )
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.NEAREST],
      [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, name, value)
    this.target = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target)
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.DEPTH_ATTACHMENT,
      gl.TEXTURE_2D,
      this.map,
      0,
    )
    gl.drawBuffers([gl.NONE])
    gl.readBuffer(gl.NONE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    // The same map is read twice: raw depths, and filtered comparisons.
    this.compare = gl.createSampler()
    for (const [name, value] of [
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
      [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.samplerParameteri(this.compare, name, value)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    const dot = document.createElement('canvas')
    dot.width = dot.height = 1
    const pen = dot.getContext('2d')!
    pen.fillStyle = '#fff'
    pen.fillRect(0, 0, 1, 1)
    this.white = this.picture(dot)
  }

  private program(vs: string, fs: string) {
    const gl = this.gl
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
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(
        'Could not build the book renderer. ' +
          (gl.getAttachedShaders(program) ?? [])
            .map((shader) => gl.getShaderInfoLog(shader))
            .join(' '),
      )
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

  picture(source: HTMLCanvasElement | HTMLImageElement): Picture {
    const gl = this.gl
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    )
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic')
    if (sharp)
      gl.texParameteri(
        gl.TEXTURE_2D,
        sharp.TEXTURE_MAX_ANISOTROPY_EXT,
        this.light ? 4 : 8,
      )
    return { texture, width: source.width, height: source.height }
  }

  drop(picture: Picture) {
    this.gl.deleteTexture(picture.texture)
  }

  /** Reuses the buffer with this name, so moving parts never pile up. */
  solid(name: string, mesh: Mesh): Solid {
    const gl = this.gl
    let solid = this.solids.get(name)
    if (!solid) {
      solid = {
        vao: gl.createVertexArray(),
        buffer: gl.createBuffer(),
        count: 0,
      }
      gl.bindVertexArray(solid.vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, solid.buffer)
      let offset = 0
      for (const [i, length] of [3, 3, 2, 1].entries()) {
        gl.enableVertexAttribArray(i)
        gl.vertexAttribPointer(i, length, gl.FLOAT, false, STRIDE * 4, offset)
        offset += length * 4
      }
      this.solids.set(name, solid)
    }
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER, solid.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.data), gl.DYNAMIC_DRAW)
    solid.count = mesh.data.length / STRIDE
    return solid
  }

  saved(name: string) {
    return this.solids.get(name)!
  }

  resize(width: number, height: number) {
    this.width = width
    this.height = height
    this.eye = 2.3 * Math.max(height, width * 0.62)
    const budget = this.light ? 1.9e6 : 3.6e6
    const ratio =
      this.ratio *
      Math.min(devicePixelRatio, 2, Math.sqrt(budget / (width * height)))
    const w = Math.round(width * ratio)
    const h = Math.round(height * ratio)
    if (this.canvas.width !== w) this.canvas.width = w
    if (this.canvas.height !== h) this.canvas.height = h
  }

  /** Trade a little sharpness for smooth motion on slower devices. */
  pace(frame: number) {
    this.slow = frame > 23 ? this.slow + 1 : Math.max(0, this.slow - 0.5)
    if (this.slow < 7 || this.ratio < 0.6) return
    this.slow = 0
    this.ratio *= 0.8
    this.resize(this.width, this.height)
  }

  /** Where a point in the scene lands on screen, in CSS pixels. */
  project([x, y, z]: Point) {
    const near = this.eye / (this.eye - z)
    return [this.width / 2 + x * near, this.height / 2 - y * near]
  }

  draw(items: Item[], grain: Picture, view: Light) {
    const { gl, main, depth, eye, width, height } = this
    if (this.lost) return
    const reach = 1.24 * Math.hypot(width, height) * (1 + view.depth / eye)
    const [near, far] = [eye * 0.2, eye * 5]
    const a = (far + near) / (far - near)
    const camera = new Float32Array([
      ...[(2 * eye) / width, 0, 0, 0],
      ...[0, (2 * eye) / height, 0, 0],
      ...[0, 0, -a, -1],
      ...[0, 0, a * eye - (2 * far * near) / (far - near), eye],
    ])
    // Look at the scene from the lamp to find what is in shadow.
    const flat = Math.hypot(lamp[0], lamp[2])
    const right: Point = [lamp[2] / flat, 0, -lamp[0] / flat]
    const up: Point = [
      lamp[1] * right[2],
      lamp[2] * right[0] - lamp[0] * right[2],
      -lamp[1] * right[0],
    ]
    const s = 2 / reach
    const d = -s / 1.6
    const middle = view.depth / 2
    const shadow = new Float32Array([
      ...[right[0] * s, up[0] * s, lamp[0] * d, 0],
      ...[right[1] * s, up[1] * s, lamp[1] * d, 0],
      ...[right[2] * s, up[2] * s, lamp[2] * d, 0],
      ...[right[2] * s * middle, up[2] * s * middle, lamp[2] * d * middle, 1],
    ])

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target)
    gl.viewport(0, 0, this.mapSize, this.mapSize)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.useProgram(depth.program)
    gl.uniformMatrix4fv(depth.at('light'), false, shadow)
    for (const item of items) {
      if (item.casts === false || item.kind === WINDOW) continue
      gl.uniformMatrix4fv(depth.at('model'), false, item.model)
      gl.bindVertexArray(item.solid.vao)
      gl.drawArrays(gl.TRIANGLES, 0, item.solid.count)
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.useProgram(main.program)
    gl.uniformMatrix4fv(main.at('camera'), false, camera)
    gl.uniformMatrix4fv(main.at('light'), false, shadow)
    gl.uniform3fv(main.at('lamp'), lamp)
    gl.uniform3fv(main.at('pool'), view.pool)
    gl.uniform1f(main.at('eye'), eye)
    gl.uniform1f(main.at('reach'), reach)
    gl.uniform1f(main.at('settle'), view.settle)
    gl.uniform1f(main.at('dim'), view.dim)
    const bind = (unit: number, name: string, texture: WebGLTexture) => {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.uniform1i(main.at(name), unit)
    }
    bind(2, 'grain', grain.texture)
    bind(3, 'depths', this.map)
    bind(4, 'shadows', this.map)
    gl.bindSampler(4, this.compare)
    let held = false
    for (const item of items) {
      if (item.held && !held) {
        held = true
        gl.clear(gl.DEPTH_BUFFER_BIT)
      }
      const art = item.art ?? this.white
      bind(0, 'art', art.texture)
      bind(1, 'back', (item.back ?? this.white).texture)
      gl.uniform2f(main.at('texel'), 1.5 / art.width, 1.5 / art.height)
      gl.uniform1f(main.at('shelter'), item.shelter ?? 0)
      gl.uniform1i(main.at('kind'), item.kind ?? PLAIN)
      gl.uniform1f(main.at('grainScale'), item.grainScale ?? 1)
      gl.uniform3fv(main.at('colour'), linear(item.colour ?? '#ffffff'))
      gl.uniformMatrix4fv(main.at('model'), false, item.model)
      gl.bindVertexArray(item.solid.vao)
      gl.drawArrays(gl.TRIANGLES, 0, item.solid.count)
    }
    gl.bindVertexArray(null)
    gl.bindSampler(4, null)
  }
}
