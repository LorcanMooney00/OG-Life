import { pause } from '../lib/pause'
import { isChristmas } from '../lib/season'
import { Mesh, place, type Matrix, type Point } from './geometry'
import { plain } from './image'
import { GLASS, GLOW, LEATHER, PLAIN, SNOW, WINDOW, WOOD } from './kinds'
import { Bloom } from './light/bloom'
import type { Apart } from './light/apart'
import { bindLamp, EVENING, hang, type Evening } from './light/lamp'
import { Mirror } from './light/mirror'
import { Relief, type Carved } from './light/relief'
import { NOISE, noiseTile } from './light/noise'
import { around, Shadows, type Box } from './light/shadow'
import type { Sheet } from './light/sheet'
import * as whole from './light/whole'
import { buffers, build, orderOf, type Program } from './program'
import { built, drawn, leaveOut } from './ready'
import { Floor } from './room/floor'
import { Panelling } from './room/panelling'
import type { Materials } from './room/materials'
import { SOME_ROOM, type Painter, type Plan } from './room/plan'
import { Walls } from './room/walls'
import * as flurry from './snow/flurry'
import { Weather } from './snow/weather'
import { Pens } from './whiteboard/pens'
import { Whiteboard } from './whiteboard/whiteboard'
import { fragment, vertex } from './shaders'

export type Picture = { texture: WebGLTexture; width: number; height: number }
type Solid = {
  vao: WebGLVertexArrayObject
  buffer: WebGLBuffer
  corners: WebGLBuffer
  /** How many corners to draw, and how many to skip first. */
  count: number
  from: number
  /** Which corners those are, see `orderOf`. */
  order: number
  box: Box
}
export type Item = {
  solid: Solid
  model: Matrix
  kind: number
  colour?: string
  art?: Picture
  back?: Picture
  grainScale?: number
  casts?: boolean
  /** How clearly it shows, if it is only the outline of something to come. */
  faint?: number
  /** Drawn over everything before it. */
  held?: boolean
  /** 1 ignores shadows, 0 receives them in full. */
  shelter?: number
  /** How far its foil has warmed, from 0 to 1. */
  warmth?: number
  /** How far its snow and its fire are, if it is those. */
  weather?: Weather
  /** What stands close to it, as `occlude` reads it. */
  crowd?: number[]
  /** What stands between the desk and the light, as `past` and `roomy` read it. */
  aloft?: number[]
  /** A spot on its varnished face and the way that faces, in its own space. */
  varnish?: [spot: Point, way: Point]
  /** The curl of a cover or a leaf, which its shadow is worked out from. */
  sheet?: Sheet
}
/** Whether what is behind it shows through. It goes last. */
export const isClear = ({ kind }: Item) =>
  kind === GLASS || kind === GLOW || kind === SNOW
export type Light = {
  /** The middle of the pool of lamplight, and how wide it is. */
  pool: Point
  /** How far back the things are that it falls on. */
  depth: number
  evening: Evening
  /** 0 is lamplight, 1 is the plain light of the finished page. */
  settle: number
  dim: number
  /** For a reader who has stepped back from the bookcase. */
  apart?: Apart
}

export type { Program }
/** One moment to draw, shared by every pass. */
export type Frame = ReturnType<typeof hang> & {
  items: Item[]
  view: Light
  camera: Matrix
  eye: number
  width: number
  height: number
  /** See `Renderer`. */
  low: number
}
/** What a pass in `light` may use. */
export type Stage = {
  gl: WebGL2RenderingContext
  canvas: HTMLCanvasElement
  /** Phones get smaller maps and fewer samples. */
  phone: boolean
  program: (vs: string, fs: string) => Program
  /** Gets the shader for whole pictures ready for one of its jobs. */
  whole: (job: whole.Job) => Program
  texture: (
    program: Program,
    unit: number,
    name: string,
    texture: WebGLTexture,
  ) => void
  /** Draws the shapes alone, setting only `model`. Skips the clear window. */
  shapes: (items: Item[], program: Program) => void
  /** Draws them with their colour and artwork, in units 0 and 1. */
  dressed: (items: Item[], program: Program) => void
}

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

/** How far away the reader is from a scene of this size. */
export const eyeAt = (width: number, height: number) =>
  2.3 * Math.max(height, width * 0.62)

/** How far one sees, in so many times the way to the page: from in front of the shelves,
 * and in the room, where the bookcase is a long way off in the units of its own. */
export const SEES = { shelf: 9, room: 12 }
/** The same for whoever stands even further back in the room, so far from its wall. */
export const seesFrom = (wall: number) => Math.max(SEES.room, 1.02 * wall)

export class Renderer {
  readonly canvas = document.createElement('canvas')
  width = 0
  height = 0
  /** Distance from the reader to the page. */
  eye = 2000
  /** How far the reader looks down in the room, in pixels of the screen. They keep their
   * head level for it, so nothing leans: all of the picture is only that much further up. */
  low = 0
  /** How the last picture was drawn, which a pane before it has to match. */
  last!: Pick<Frame, 'camera' | 'view'>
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
  private ratio = 1
  private slow = 0
  private isStill = false

  private light: boolean
  readonly stage: Stage
  /** The room around the bookcase, and the whiteboard in it, see `furnish`. */
  readonly painters: Painter[] = []
  /** What those are made of. */
  materials!: Materials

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
      shapes: (items, program) => this.shapes(items, program),
      dressed: (items, program) => this.dressed(items, program),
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
    this.noises = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.noises)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      NOISE,
      NOISE,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      noiseTile(),
    )
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    )
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    this.white = this.picture(plain('#fff'))
  }

  /** Makes the room, bit by bit, as the page stands still for as long as each of them takes.
   * What is in front goes first, for nothing to be worked out twice. */
  async furnish() {
    for (const Part of [Pens, Whiteboard, Panelling, Walls, Floor]) {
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

  /**
   * A shader is slow the first time it draws, too. One scrap of leather over
   * polished wood uses them all, so none has to start while a book is moving.
   */
  private scrap() {
    // The canvas stays as small as it was made, since a new size takes a while.
    this.width = this.canvas.width
    this.height = this.canvas.height
    const scrap = {
      solid: this.solid('scrap', new Mesh().sheet(-9, -9, 9, 9, 0)),
      model: place([0, 0, 0]),
    }
    return this.frame(
      [
        {
          ...scrap,
          kind: WOOD,
          casts: false,
          varnish: [
            [0, 0, 0],
            [0, 0, 1],
          ],
        },
        { ...scrap, kind: LEATHER },
        ...(this.flurry
          ? [{ ...scrap, kind: SNOW, weather: new Weather() }]
          : []),
      ],
      { depth: 0, pool: [0, 0, 64], evening: EVENING, settle: 0, dim: 1 },
    )
  }

  picture(
    source: HTMLCanvasElement | HTMLImageElement,
    carved?: Carved,
  ): Picture {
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

  resize(width: number, height: number) {
    this.width = width
    this.height = height
    this.eye = eyeAt(width, height)
    const budget = this.light ? 1.9e6 : 3.6e6
    const ratio =
      (this.isStill ? 1 : this.ratio) *
      Math.min(devicePixelRatio, 2, Math.sqrt(budget / (width * height)))
    const w = Math.round(width * ratio)
    const h = Math.round(height * ratio)
    if (this.canvas.width !== w) this.canvas.width = w
    if (this.canvas.height !== h) this.canvas.height = h
  }

  /**
   * Draws at a size and a sharpness of its own, whatever the screen is like. The
   * canvas is empty after it, so what is on show has to be drawn again.
   */
  apart<T>(width: number, height: number, sharp: number, draw: () => T): T {
    const { canvas } = this
    const had = [this.width, this.height, canvas.width, canvas.height] as const
    const size = (...[wide, high, w, h]: typeof had) => {
      this.width = wide
      this.height = high
      this.eye = eyeAt(wide, high)
      canvas.width = w
      canvas.height = h
    }
    size(width, height, Math.round(width * sharp), Math.round(height * sharp))
    try {
      return draw()
    } finally {
      size(...had)
    }
  }

  /** Trade a little sharpness for smooth motion on slower devices. */
  pace(frame: number) {
    this.slow = frame > 23 ? this.slow + 1 : Math.max(0, this.slow - 0.5)
    if (this.slow < 7 || this.ratio < 0.6) return
    this.slow = 0
    this.ratio *= 0.8
    this.resize(this.width, this.height)
  }

  /** Whether the pictures were made coarser, for a device that is slow to draw them. */
  get isCoarse() {
    return this.ratio < 1
  }
  /** That is only for as long as anything moves. */
  hold(isStill: boolean) {
    if (isStill === this.isStill) return
    this.isStill = isStill
    if (this.isCoarse) this.resize(this.width, this.height)
  }

  /** Where a point in the scene lands on screen, in CSS pixels. */
  project([x, y, z]: Point) {
    const near = this.eye / (this.eye - z)
    return [this.width / 2 + x * near, this.height / 2 - y * near]
  }

  private put({ solid, model }: Item, program: Program) {
    const { gl } = this
    gl.uniform4fv(program.at('model'), model)
    gl.bindVertexArray(solid.vao)
    gl.drawElements(
      gl.TRIANGLES,
      solid.count,
      gl.UNSIGNED_INT,
      solid.from * Uint32Array.BYTES_PER_ELEMENT,
    )
  }

  private shapes(items: Item[], program: Program) {
    for (const item of items)
      if (item.kind !== WINDOW && !item.faint && !isClear(item))
        this.put(item, program)
    this.gl.bindVertexArray(null)
  }

  /** What draws snow, which only a part of the year needs. */
  private flurries() {
    return (this.flurry ??= this.program(flurry.vertex, flurry.fragment))
  }

  /** Lets what is behind the next things show through them, or stops that. */
  private see(faint: number, clear = false) {
    const { gl } = this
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

  private dressed(items: Item[], program: Program) {
    const { gl, stage } = this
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

  /** With a `room` that is drawn around it as well, moved by its `shift` and as far as one
   * sees `until`. */
  draw(
    items: Item[],
    grain: Picture,
    view: Light,
    room?: { shift: Point; until: number },
  ) {
    if (this.lost) return
    const frame = this.frame(items, view, room?.until, room && this.low)
    if (items.length) {
      this.shadows.draw(frame)
      this.mirror?.draw(frame)
      this.bloom.gather(frame)
    }
    this.paint(frame, grain, room?.shift)
  }

  /** How the reader sees the scene, as far as that, if they look so far down. */
  camera(until = SEES.shelf, low = 0): Matrix {
    const { eye, width, height } = this
    const [near, far] = [eye * 0.2, eye * until]
    const a = (far + near) / (far - near)
    const up = (2 * low) / height
    return new Float32Array([
      ...[(2 * eye) / width, 0, 0, 0],
      ...[0, (2 * eye) / height, 0, 0],
      ...[0, -up, -a, -1],
      ...[0, up * eye, a * eye - (2 * far * near) / (far - near), eye],
    ])
  }

  private frame(items: Item[], view: Light, until?: number, low = 0): Frame {
    const { eye, width, height } = this
    const camera = this.camera(until, low)
    this.last = { camera, view }
    return { items, view, camera, eye, width, height, low, ...hang(view) }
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
    const { width: wide } = this.canvas
    for (const { model, weather } of items)
      if (weather)
        flurry.blow(gl, this.flurries(), frame, { model, weather }, wide)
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
    this.dressed(items, main)
    this.shadows.release()
  }
}
