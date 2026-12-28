import { rayOf } from '../eyes'
import type { Point } from '../geometry'
import type { Item } from '../item'
import { GLASS, GLOW, PAPER, SNOW, WINDOW } from '../kinds'
import type { Program } from '../program'
import type { Frame, Stage } from '../stage'
import { Patch } from './bounds'
import { CELLS, Heights } from './heights'
import { SIZE, tuning } from './shadow'
import { Sheets } from './sheet'
import { along } from './surface'

/** How much a look has to go down at the least, or it would never get there. */
const FLAT = 0.05
/** The view from the lamp is only moved in steps, so its edges hold still. */
const STEP = 32

const vertex = `#version 300 es
${along}
layout(location=0) in vec3 position;
uniform vec4 model[4], light[4];
void main(){
  vec4 world = ALONG(model, position) + model[3];
  gl_Position = ALONG(light, world) + light[3];
}`

const fragment = `#version 300 es
void main(){}`

const dot = (a: ArrayLike<number>, b: ArrayLike<number>) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** What lets the light through. */
const CLEAR = [WINDOW, GLASS, GLOW, SNOW]

/** The scene seen from the lamp: whatever it cannot see is in shadow. */
export class Shadows {
  readonly map: WebGLTexture
  readonly programs: Program[]
  private stage: Stage
  private program: Program
  private size: number
  private target: WebGLFramebuffer
  private compare: WebGLSampler
  private heights: Heights
  private sheets = new Sheets()

  constructor(stage: Stage) {
    this.stage = stage
    const { gl } = stage
    this.size = stage.phone ? SIZE.phone : SIZE.other
    this.map = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.map)
    gl.texStorage2D(
      gl.TEXTURE_2D,
      1,
      gl.DEPTH_COMPONENT16,
      this.size,
      this.size,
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

    this.heights = new Heights(stage)
    this.program = stage.program(vertex, fragment)
    this.programs = [this.program]
  }

  /** Runs before the picture is drawn. */
  draw(frame: Frame) {
    const { items, eye, width, height, lamp, view } = frame
    const { gl } = this.stage
    this.away = view.apart?.part ?? 0
    this.sheets.lay(items, lamp)
    const takes = ({ shelter = 0 }: Item) => shelter < 1
    // Once the desk takes shadows, the shelf listed before it is out of sight.
    const desk = items.findIndex((item) => item.casts === false && takes(item))
    // Pages have no use for the map, and leaves throw theirs without it.
    const near = items.filter(
      ({ solid, kind }, i) =>
        i >= desk && solid.count && kind !== PAPER && !CLEAR.includes(kind),
    )
    // The map lies flat on the desk, or stands up facing the reader. Anything
    // level with it is then the same depth all over, and cannot shade itself.
    const m = items[desk]?.model
    const x: Point = m ? [m[0], m[1], m[2]] : [1, 0, 0]
    const y: Point = m ? [m[4], m[5], m[6]] : [0, 1, 0]
    const z: Point = m ? [m[8], m[9], m[10]] : [0, 0, 1]
    const from: Point = m ? [m[12], m[13], m[14]] : [0, 0, 0]
    const steep = dot(z, lamp)
    const slant = (axis: Point, lean: number): Point => [
      axis[0] - z[0] * lean,
      axis[1] - z[1] * lean,
      axis[2] - z[2] * lean,
    ]
    const across = slant(x, dot(x, lamp) / steep)
    const along = slant(y, dot(y, lamp) / steep)
    // Where the lamp puts the shadow of a point, and how high the point is.
    const land = [across, along, z]
    const cover = ({ solid, model: t }: Item, patch: Patch) => {
      const [low, high] = solid.box
      for (let i = 0; i < 3; i++) {
        const axis = land[i]
        patch.low[i] = patch.high[i] =
          axis[0] * (t[12] - from[0]) +
          axis[1] * (t[13] - from[1]) +
          axis[2] * (t[14] - from[2])
        for (let k = 0; k < 3; k++) {
          const n =
            axis[0] * t[k * 4] + axis[1] * t[k * 4 + 1] + axis[2] * t[k * 4 + 2]
          patch.low[i] += Math.min(n * low[k], n * high[k])
          patch.high[i] += Math.max(n * low[k], n * high[k])
        }
      }
    }
    const reader = land.map((axis) => axis[2] * eye - dot(axis, from))
    const corners = [0, width, 0, width].map((left, i) => {
      const ray = rayOf(frame, [left, i < 2 ? 0 : height])
      // Whoever looks along the wall, or away from it, sees all of it on that side.
      const steep = Math.min(dot(z, ray), -FLAT)
      return land.map((axis) => dot(axis, ray) / steep)
    })
    // The part of the map the reader can see between two heights.
    const seen = (from: number, to: number, patch: Patch) => {
      patch.clear()
      for (let n = 0; n < 8; n++) {
        const h = n < 4 ? from : to
        const drop = Math.min(h, reader[2] * 0.8) - reader[2]
        for (let i = 0; i < 2; i++) {
          const at = reader[i] + drop * corners[n % 4][i]
          patch.low[i] = Math.min(patch.low[i], at)
          patch.high[i] = Math.max(patch.high[i], at)
        }
      }
    }

    // These two are for one thing after the other, as there are many in each picture.
    const patch = new Patch()
    const sight = new Patch()
    const thrown = new Patch()
    const shown = new Patch()
    const casters: Item[] = []
    for (const item of near) {
      cover(item, patch)
      if (item.casts !== false) {
        casters.push(item)
        thrown.add(patch)
      }
      if (!takes(item)) continue
      seen(patch.low[2], patch.high[2], sight)
      patch.trim(sight)
      if (!patch.empty) shown.add(patch)
    }
    // Only what can be seen, and only where a shadow could fall on it.
    const fit = new Patch()
    fit.add(shown)
    fit.trim(thrown)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target)
    gl.viewport(0, 0, this.size, this.size)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    // With nothing to draw, empty maps leave everything lit.
    if (fit.empty) {
      this.heights.clear()
      return
    }
    const low = [0, 1].map((i) => Math.floor(fit.low[i] / STEP - 0.25) * STEP)
    const wide = [0, 1].map(
      (i) => Math.ceil(fit.high[i] / STEP + 0.25) * STEP - low[i],
    )
    const top = Math.max(thrown.high[2], shown.high[2]) + 4
    const tall = top - shown.low[2] + 4

    const [u, v, w] = [2 / wide[0], 2 / wide[1], -2 / tall]
    const matrix = new Float32Array([
      ...[across[0] * u, along[0] * v, z[0] * w, 0],
      ...[across[1] * u, along[1] * v, z[1] * w, 0],
      ...[across[2] * u, along[2] * v, z[2] * w, 0],
      -(dot(across, from) + low[0]) * u - 1,
      -(dot(along, from) + low[1]) * v - 1,
      -(dot(z, from) + top) * w - 1,
      1,
    ])
    gl.useProgram(this.program.program)
    gl.uniform4fv(this.program.at('light'), matrix)
    this.stage.shapes(casters, this.program)

    // The round face of the lamp, as its light spreads over the map.
    const flat = Math.hypot(lamp[0], lamp[2])
    const right: Point = [lamp[2] / flat, 0, -lamp[0] / flat]
    const up: Point = [
      lamp[1] * right[2],
      lamp[2] * right[0] - lamp[0] * right[2],
      -lamp[1] * right[0],
    ]
    this.matrix = matrix
    this.reach = tall / steep
    this.disc = new Float32Array([
      dot(across, right) / wide[0],
      dot(along, right) / wide[1],
      dot(across, up) / wide[0],
      dot(along, up) / wide[1],
    ])
    const [a, b, c, d] = this.disc
    this.edge = [
      0.5 + tuning.WIDEST * Math.hypot(a, c),
      0.5 + tuning.WIDEST * Math.hypot(b, d),
    ]
    this.ground = new Float32Array([
      ...x.map((n) => n * wide[0]),
      ...y.map((n) => n * wide[1]),
    ])
    this.heights.look({ map: this.map, size: this.size, reach: this.reach }, [
      [wide[0] / CELLS, Math.hypot(dot(across, right), dot(across, up))],
      [wide[1] / CELLS, Math.hypot(dot(along, right), dot(along, up))],
    ])
  }

  private matrix = new Float32Array(16)
  private ground = new Float32Array(6)
  private disc = new Float32Array(4)
  private edge = [1, 1]
  private reach = 1
  private away = 0

  /** Hands the main picture what `shade` reads. */
  bind(main: Program) {
    const { gl } = this.stage
    gl.uniform4fv(main.at('light'), this.matrix)
    gl.uniform3fv(main.at('mapAxes'), this.ground)
    gl.uniform4fv(main.at('mapDisc'), this.disc)
    gl.uniform2fv(main.at('mapEdge'), this.edge)
    gl.uniform1f(main.at('reach'), this.reach)
    gl.uniform1f(main.at('away'), this.away)
    this.stage.texture(main, 3, 'depths', this.map)
    this.stage.texture(main, 4, 'shadows', this.map)
    this.stage.texture(main, 8, 'heights', this.heights.map)
    gl.bindSampler(4, this.compare)
    this.sheets.bind(main, this.stage)
  }

  release() {
    this.stage.gl.bindSampler(4, null)
  }
}
