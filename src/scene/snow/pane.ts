import type { Mesh } from '../geometry'
import { buffers, build, type Program } from '../program'
import type { Renderer } from '../renderer'
import { seenAt, type Screen } from '../eyes'
import { ROOM } from './drift'
import { blow, fragment, vertex, type Ball } from './flurry'

/** Any less of the ball than this at the edge of the screen shows no snow. */
const LEAST = 6

/** The part of the picture that the ball is in, in its dots from the upper left. */
export function partOf(
  { model }: Pick<Ball, 'model'>,
  screen: Screen,
  ratio: number,
) {
  const { width, height } = screen
  const size = model[0] * ROOM
  const at = seenAt(screen, [model[12], model[13], model[14]])
  if (at.far < size) return
  // The side of it that is next to the reader looks the largest.
  const near = at.far / (at.far - size)
  const wide = size * at.near * near
  const across = (at.left - width / 2 + screen.aside) * near
  const up = (at.top - height / 2 + screen.low) * near
  const [x, y] = [
    width / 2 - screen.aside + across,
    height / 2 - screen.low + up,
  ]
  const [left, right] = [x - wide, x + wide].map((n) =>
    Math.min(width, Math.max(0, n)),
  )
  const [top, bottom] = [y - wide, y + wide].map((n) =>
    Math.min(height, Math.max(0, n)),
  )
  if (right - left < LEAST || bottom - top < LEAST) return
  const [l, t] = [left, top].map((n) => Math.floor(n * ratio))
  const [r, b] = [right, bottom].map((n) => Math.ceil(n * ratio))
  return { left: l, top: t, width: r - l, height: b - t }
}

/**
 * A small see-through canvas right before the ball. Only what moves in there is
 * drawn on it, so that the shelf behind it can stay as it is.
 */
export class Pane {
  private canvas = document.createElement('canvas')
  private gl: WebGL2RenderingContext
  private program: Program
  private count: number
  private ball?: Ball
  private renderer: Renderer
  private lost: () => void

  constructor(renderer: Renderer, flakes: Mesh, lost: () => void) {
    this.renderer = renderer
    this.lost = lost
    const { canvas } = this
    canvas.setAttribute('aria-hidden', 'true')
    canvas.style.cssText = 'position: absolute; pointer-events: none'
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      depth: false,
    })
    if (!gl) throw new Error('There is no second canvas')
    canvas.addEventListener('webglcontextlost', lost)
    renderer.canvas.addEventListener('webglcontextlost', lost)
    this.gl = gl
    this.program = build(gl, vertex, fragment)
    buffers(gl)
    gl.bufferData(gl.ARRAY_BUFFER, flakes.data, gl.STATIC_DRAW)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, flakes.corners, gl.STATIC_DRAW)
    this.count = flakes.corners.length
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }

  /** Goes where the ball is in the picture, and stays there until `hide`. */
  show(ball: Ball) {
    const { canvas, gl, renderer } = this
    const { canvas: shelf, width } = renderer
    const ratio = shelf.width / width
    const part = partOf(ball, renderer, ratio)
    if (!part) return false
    this.ball = ball
    if (canvas.width !== part.width) canvas.width = part.width
    if (canvas.height !== part.height) canvas.height = part.height
    for (const side of ['left', 'top', 'width', 'height'] as const)
      canvas.style[side] = part[side] / ratio + 'px'
    const under = part.top + part.height - shelf.height
    gl.viewport(-part.left, under, shelf.width, shelf.height)
    shelf.after(canvas)
    return true
  }

  hide() {
    this.canvas.remove()
  }

  /** Gives back all that it takes up. */
  close() {
    const { canvas, gl, lost, renderer } = this
    canvas.removeEventListener('webglcontextlost', lost)
    renderer.canvas.removeEventListener('webglcontextlost', lost)
    canvas.remove()
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }

  /** Draws all of it as it is by now, or says that this is not possible. */
  draw() {
    const { gl, program, ball, renderer } = this
    if (!ball || gl.isContextLost() || renderer.lost) return false
    gl.clear(gl.COLOR_BUFFER_BIT)
    blow(gl, program, renderer.last, ball, renderer.canvas.height)
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0)
    return true
  }
}
