import { isClear, type Item, type Picture } from './item'
import { PLAIN, WINDOW } from './kinds'
import type { Program } from './program'
import type { Stage } from './stage'

const alone = Array<number>(12).fill(0)
const clear = Array<number>(40).fill(0)

const colours = new Map<string, number[]>()
function linear(hex: string) {
  const known = colours.get(hex)
  if (known) return known
  const made = [1, 3, 5].map((i) =>
    Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2),
  )
  colours.set(hex, made)
  return made
}

/** Draws the things in the scene, as shapes alone or with all that they have on. */
export class Dresser {
  private stage: Stage
  private white: Picture
  private flurries: () => Program

  /** `white` is for what has no artwork, and `flurries` asks for what draws snow. */
  constructor(stage: Stage, white: Picture, flurries: () => Program) {
    this.stage = stage
    this.white = white
    this.flurries = flurries
  }

  private put({ solid, model }: Item, program: Program) {
    const { gl } = this.stage
    gl.uniform4fv(program.at('model'), model)
    gl.bindVertexArray(solid.vao)
    gl.drawElements(
      gl.TRIANGLES,
      solid.count,
      gl.UNSIGNED_INT,
      solid.from * Uint32Array.BYTES_PER_ELEMENT,
    )
  }

  /** For `shapes` in `Stage`. */
  shapes(items: Item[], program: Program) {
    for (const item of items)
      if (item.kind !== WINDOW && !item.faint && !isClear(item))
        this.put(item, program)
    this.stage.gl.bindVertexArray(null)
  }

  /** Lets what is behind the next things show through them, or stops that. */
  private see(faint: number, clear = false) {
    const { gl } = this.stage
    gl.depthMask(!faint && !clear)
    if (!faint && !clear) return gl.disable(gl.BLEND)
    gl.enable(gl.BLEND)
    // Light that is added, over as much as that leaves of what is behind it.
    if (clear) return gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.blendColor(0, 0, 0, faint)
    gl.blendFuncSeparate(
      gl.CONSTANT_ALPHA,
      gl.ONE_MINUS_CONSTANT_ALPHA,
      gl.ZERO,
      gl.ONE,
    )
  }

  /** And for `dressed`. */
  dressed(items: Item[], program: Program) {
    const { stage } = this
    const { gl } = stage
    let held = false
    for (const item of items) {
      if (item.held && !held) {
        held = true
        gl.clear(gl.DEPTH_BUFFER_BIT)
      }
      if (item.weather) {
        const snow = this.flurries()
        gl.useProgram(snow.program)
        this.see(0, true)
        this.put(item, snow)
        this.see(0)
        gl.useProgram(program.program)
        continue
      }
      const art = item.art ?? this.white
      stage.texture(program, 0, 'art', art.texture)
      stage.texture(program, 1, 'back', (item.back ?? this.white).texture)
      gl.uniform2f(program.at('texel'), 1.5 / art.width, 1.5 / art.height)
      gl.uniform1f(program.at('shelter'), item.shelter ?? 0)
      gl.uniform1f(program.at('warmth'), item.warmth ?? 0)
      gl.uniform4fv(program.at('crowd'), item.crowd ?? alone)
      gl.uniform4fv(program.at('aloft'), item.aloft ?? clear)
      gl.uniform1i(program.at('kind'), item.kind ?? PLAIN)
      gl.uniform1i(program.at('order'), item.sheet?.order ?? 0)
      gl.uniform1f(program.at('grainScale'), item.grainScale ?? 1)
      gl.uniform3fv(program.at('colour'), linear(item.colour ?? '#ffffff'))
      const through = item.faint || isClear(item)
      if (through) this.see(item.faint ?? 0, isClear(item))
      this.put(item, program)
      if (through) this.see(0)
    }
    gl.bindVertexArray(null)
  }
}
