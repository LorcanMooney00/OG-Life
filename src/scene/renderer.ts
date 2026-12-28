import { pause } from '../lib/pause'
import { isChristmas } from '../lib/season'
import { Canvas } from './canvas'
import { Dresser } from './dresser'
import { cameraOf, SEES, STRAIGHT_AHEAD, type Aim } from './eyes'
import type { Mesh, Point } from './geometry'
import { plain, textureOf } from './image'
import type { Item, Picture, Solid } from './item'
import { Bloom } from './light/bloom'
import { around } from './light/bounds'
import { bindLamp, hang } from './light/lamp'
import { Mirror } from './light/mirror'
import { noiseTexture } from './light/noise'
import { Relief, type Carved } from './light/relief'
import { Shadows } from './light/shadowMap'
import * as whole from './light/whole'
import { buffers, build, orderOf, type Program } from './program'
import { built, drawn, leaveOut } from './ready'
import { Ceiling } from './room/ceiling'
import { Floor } from './room/floor'
import { Panelling } from './room/panelling'
import type { Materials } from './room/materials'
import { SOME_ROOM, type Painter, type Plan } from './room/plan'
import { Walls } from './room/walls'
import { scrapOf } from './scrap'
import * as flurry from './snow/flurry'
import type { Inked } from './whiteboard/inked'
import { Pens } from './whiteboard/pens'
import { Whiteboard } from './whiteboard/whiteboard'
import { fragment, vertex } from './shaders'
import type { Frame, Light, Stage } from './stage'

/** Draws the scene: has every pass at hand, and makes them take their turns. */
export class Renderer extends Canvas {
  /** How the last picture was drawn, which a pane before it has to match. */
  last!: Pick<Frame, 'camera' | 'eye' | 'view'>
  private gl: WebGL2RenderingContext
  private main: Program
  private whole: Program
  private shadows: Shadows
  private mirror?: Mirror
  private bloom: Bloom
  private flurry?: Program
  readonly noises: WebGLTexture
  private relief: Relief
  private white: Picture
  private solids = new Map<string, Solid>()
  private dresser: Dresser

  readonly stage: Stage
  /** The room around the bookcase, and the whiteboard in it, see `furnish`. */
  readonly painters: Painter[] = []
  /** What those are made of. */
  materials!: Materials
  /** What is written on the board while its page isn't there, which `Wall` knows. */
  inked?: Inked

  constructor(light: boolean) {
    super(light)
    const canvas = this.canvas
    canvas.className = 'book-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      powerPreference: 'high-performance',
    })
    if (!gl) throw new Error('WebGL is unavailable')
    this.gl = gl
    const stage: Stage = {
      gl,
      canvas,
      phone: light,
      program: (vs, fs) => this.program(vs, fs),
      whole: (job) => {
        gl.useProgram(this.whole.program)
        gl.uniform1i(this.whole.at('job'), whole.number(job))
        return this.whole
      },
      texture: (program, unit, name, texture) => {
        gl.activeTexture(gl.TEXTURE0 + unit)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.uniform1i(program.at(name), unit)
      },
      shapes: (items, program) => this.dresser.shapes(items, program),
      dressed: (items, program) => this.dresser.dressed(items, program),
    }
    this.stage = stage
    // First, because its map needs an answer from the graphics chip. Safari
    // gives none until every shader asked for so far is built.
    this.shadows = new Shadows(stage)
    this.main = this.program(vertex, fragment(light))
    this.whole = this.program(whole.vertex, whole.fragment)
    this.relief = new Relief(stage)
    if (!light) this.mirror = new Mirror(stage)
    this.bloom = new Bloom(stage, this.shadows)
    if (isChristmas(new Date())) this.flurries()
    this.noises = noiseTexture(gl)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    this.white = this.picture(plain('#fff'))
    this.dresser = new Dresser(stage, this.white, () => this.flurries())
  }

  /** Makes the room, bit by bit, as the page stands still for as long as each of them takes.
   * What is in front goes first, for nothing to be worked out twice. */
  async furnish() {
    for (const Part of [Pens, Whiteboard, Panelling, Walls, Floor, Ceiling]) {
      await pause()
      this.painters.push(new Part(this))
    }
  }

  /** Asks the context itself, since the event for it comes a moment later. */
  get lost() {
    return this.gl.isContextLost()
  }

  /** This device can't build all that the board is made of. The pictures of it are better
   * than what would be left. */
  get lacksBoard() {
    const boards = this.painters.filter((one) => one instanceof Whiteboard)
    return boards.some(({ programs }) => programs.some((one) => one.isLeftOut))
  }

  private program(vs: string, fs: string) {
    return build(this.gl, vs, fs)
  }

  /** Until then `picture` would make the whole page wait. */
  canCarve() {
    return built(this.gl, [this.whole])
  }

  /**
   * Waits until this device has built every shader and drawn with it, or throws
   * if it cannot. The main one takes far longer to build than the rest, so they
   * have their turn first.
   */
  async ready() {
    const { gl, shadows, mirror, bloom, main } = this
    const frame = this.scrap()
    const passes = mirror ? [shadows, mirror, bloom] : [shadows, bloom]
    await built(
      gl,
      passes.flatMap((pass) => pass.programs),
    )
    if (this.flurry) await built(gl, [this.flurry])
    await leaveOut(
      gl,
      this.painters.flatMap((painter) => painter.programs),
    )
    shadows.draw(frame)
    mirror?.draw(frame)
    bloom.gather(frame)
    this.arrange(SOME_ROOM)
    this.room(frame, [0, 0, 0])
    // With these still on their way, asking after the main one would make the
    // whole page wait for them.
    await drawn(gl)
    await built(gl, [main])
    this.paint(frame, this.white)
    await drawn(gl)
    if (this.lost) throw new Error('Lost the graphics context')
  }

  /** One moment with a scrap of all there is, to try every shader on. */
  private scrap() {
    // The canvas stays as small as it was made, since a new size takes a while.
    this.width = this.canvas.width
    this.height = this.canvas.height
    const [items, view] = scrapOf(
      (name, mesh) => this.solid(name, mesh),
      !!this.flurry,
    )
    return this.frame(items, view)
  }

  picture(
    source: HTMLCanvasElement | HTMLImageElement,
    carved?: Carved,
  ): Picture {
    const gl = this.gl
    const texture = textureOf(gl, source, this.light ? 4 : 8)
    if (carved) this.relief.carve(texture, source, carved)
    const { width, height } = source
    // What was drawn for it takes up memory until a browser gets round to clearing up.
    if (source instanceof HTMLCanvasElement) source.width = source.height = 0
    return { texture, width, height }
  }

  drop(picture: Picture) {
    this.gl.deleteTexture(picture.texture)
  }

  /** Reuses the buffer with this name, so moving parts never pile up. */
  solid(name: string, mesh: Mesh): Solid {
    const gl = this.gl
    let solid = this.solids.get(name)
    const box = around(mesh)
    if (!solid) {
      solid = { ...buffers(gl), count: 0, from: 0, order: 0, box }
      this.solids.set(name, solid)
    }
    // A moving part changes shape, but not which corners make up a triangle.
    const order = orderOf(mesh.corners)
    if (solid.order !== order) {
      gl.bindVertexArray(solid.vao)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.corners, gl.STATIC_DRAW)
      solid.count = mesh.corners.length
      solid.order = order
    }
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER, solid.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.DYNAMIC_DRAW)
    solid.box = box
    return solid
  }

  saved = (name: string) => this.solids.get(name)!

  /** Puts the room and the board in their places. */
  arrange(plan: Plan) {
    for (const painter of this.painters) painter.arrange(plan)
  }

  /** What draws snow, which only a part of the year needs. */
  private flurries() {
    return (this.flurry ??= this.program(flurry.vertex, flurry.fragment))
  }

  /** With a `room` that is drawn around it as well, moved by its `shift` and as far as one
   * sees `until`, and seen by somebody who looks at it like that. */
  draw(
    items: Item[],
    grain: Picture,
    view: Light,
    room?: { shift: Point; until: number },
    aim?: Aim,
  ) {
    if (this.lost) return
    const frame = this.frame(items, view, room?.until, aim)
    if (items.length) {
      this.shadows.draw(frame)
      this.mirror?.draw(frame)
      this.bloom.gather(frame)
    }
    this.paint(frame, grain, room?.shift)
  }

  private frame(
    items: Item[],
    view: Light,
    until = SEES.shelf,
    { turned, lens, aside, low }: Aim = STRAIGHT_AHEAD,
  ): Frame {
    const { eye, width, height } = this
    const screen = { eye, width, height, turned, lens, aside, low }
    const camera = cameraOf(screen, until)
    this.last = { camera, eye, view }
    return { items, view, camera, ...screen, ...hang(view) }
  }

  /** The room, and the whiteboard on its wall. */
  private room(frame: Frame, shift: Point) {
    const { gl } = this
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    for (const painter of this.painters) painter.draw(frame, shift)
    // All of the bookcase is in front of that. It has units of its own, in which the
    // same wall is further away.
    gl.clear(gl.DEPTH_BUFFER_BIT)
  }

  /** The picture itself, once the passes above have left theirs. */
  private paint(frame: Frame, grain: Picture, shift?: Point) {
    const { items, view, camera, eye } = frame
    const { gl, main, stage } = this
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    // Where a part of the room is left out, one sees the page, which has its colour.
    gl.clearColor(0, 0, 0, shift ? 0 : 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    if (shift) this.room(frame, shift)
    const { height: high } = this.canvas
    for (const { model, weather } of items)
      if (weather)
        flurry.blow(gl, this.flurries(), frame, { model, weather }, high)
    gl.useProgram(main.program)
    gl.uniform4fv(main.at('camera'), camera)
    bindLamp(gl, main, frame)
    gl.uniform1f(main.at('eye'), eye)
    gl.uniform1f(main.at('dim'), view.dim)
    stage.texture(main, 2, 'grain', grain.texture)
    stage.texture(main, 5, 'noises', this.noises)
    this.shadows.bind(main)
    this.mirror?.bind(main)
    this.bloom.bind(main)
    this.dresser.dressed(items, main)
    this.shadows.release()
  }
}
