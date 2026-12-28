import type { Program } from '../program'
import type { Picture } from '../item'
import type { Renderer } from '../renderer'
import type { Block } from '../room/plan'
import { drawInk } from './drawInk'
import type { Ink } from './ink'

/** The board with the picture on it. That lies over all that one sees there, and no light
 * changes it, as a browser lays the page over it. Or it would look different when the two
 * take turns. */
export const withInk = `
uniform sampler2D ink;
uniform vec4 written; // The board: left, top, how wide and how high.
uniform float clear;  // How much of the picture one sees.
vec3 withInk(vec3 board, vec2 p){
  if (clear == 0.) return board;
  vec4 pen = clear * texture(ink, vec2(p.x - written.x, written.y - p.y) / written.zw);
  return pen.rgb + board * (1. - pen.a);
}
`

/** It comes and goes in so many milliseconds. When the page takes over, both of them are
 * there for half of that, or the board would be empty while a browser paints the page. */
const TAKES = 320
/** The first unit that nothing else on the enamel needs. */
const UNIT = 7

/**
 * What is written on the board, for as long as the page isn't there that says so: from the
 * shelves, whichever book is open. It is a picture that is only made once the reader sees
 * any of the room, and is gone again when they stand in front of the board.
 */
export class Inked {
  /** What it says. */
  ink?: Ink
  /** Whether that is to be seen, for whoever draws the room. */
  isOn = false
  /** Whether the page lies over it until it is there. It comes all at once then, as with
   * both of them the writing would look bold. */
  isCovered = false
  /** Has the room drawn once more. */
  come = () => {}
  private renderer: Renderer
  private picture?: Picture
  /** The light that it was made for, or is being made for. */
  private made?: { isDark: boolean }
  /** How far it has come, from 0 to 1. */
  private there = 0
  private last = 0

  constructor(renderer: Renderer) {
    this.renderer = renderer
  }

  /** Whether the page can go. */
  get isThere() {
    return this.there === 1
  }

  /** Has something else written there, or nothing. */
  write(ink?: Ink) {
    if (JSON.stringify(ink) === JSON.stringify(this.ink)) return
    this.wipe()
    this.ink = ink
  }
  private wipe() {
    if (this.picture) this.renderer.drop(this.picture)
    this.picture = this.made = undefined
    this.there = 0
  }

  /** Has the enamel show as much of it as there is in this picture of the room. */
  show(program: Program, board: Block, isDark: boolean) {
    this.move(isDark)
    const { picture, renderer, there } = this
    const { gl, texture } = renderer.stage
    const { left, right, top, foot } = board
    gl.uniform1f(program.at('clear'), picture ? Math.min(1, 2 * there) : 0)
    gl.uniform4f(program.at('written'), left, top, right - left, top - foot)
    // Without one it has to find something there as well.
    if (picture) texture(program, UNIT, 'ink', picture.texture)
    else texture(program, 1, 'ink', renderer.noises)
  }

  /** Goes on with it from the last picture of the room to this one. */
  private move(isDark: boolean) {
    const { ink, isCovered, isOn, there } = this
    const now = performance.now()
    const step = isOn && isCovered ? 1 : Math.min(40, now - this.last) / TAKES
    this.last = now
    if (isOn && ink && this.made?.isDark !== isDark) void this.make(ink, isDark)
    if (isOn ? !this.picture || there === 1 : !there) {
      // It may say something else when the reader is back.
      if (!isOn) this.write()
      return
    }
    this.there = Math.max(0, Math.min(1, there + (isOn ? step : -step)))
    this.come()
  }

  private async make(ink: Ink, isDark: boolean) {
    this.wipe()
    const made = (this.made = { isDark })
    const { renderer } = this
    const isOver = () => this.made !== made
    // A phone may have no memory left for it. Then the page stays, if it is open.
    const canvas = await drawInk(ink, isDark, isOver).catch(() => undefined)
    if (!canvas || renderer.lost) return
    const { gl } = renderer.stage
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    this.picture = renderer.picture(canvas)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    this.come()
  }
}
