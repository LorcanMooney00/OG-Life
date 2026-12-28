import type { Aim } from './eyes'
import type { Matrix, Point } from './geometry'
import type { Item } from './item'
import type { Apart } from './light/apart'
import type { Evening, hang } from './light/lamp'
import type { Job } from './light/whole'
import type { Program } from './program'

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

/** One moment to draw, shared by every pass. */
export type Frame = ReturnType<typeof hang> &
  Aim & {
    items: Item[]
    view: Light
    camera: Matrix
    eye: number
    width: number
    height: number
  }
/** What a pass in `light` may use. */
export type Stage = {
  gl: WebGL2RenderingContext
  canvas: HTMLCanvasElement
  /** Phones get smaller maps and fewer samples. */
  phone: boolean
  program: (vs: string, fs: string) => Program
  /** Gets the shader for whole pictures ready for one of its jobs. */
  whole: (job: Job) => Program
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
