import type { Matrix, Point } from './geometry'
import { GLASS, GLOW, SNOW } from './kinds'
import type { Box } from './light/bounds'
import type { Sheet } from './light/sheet'
import type { Weather } from './snow/weather'

export type Picture = { texture: WebGLTexture; width: number; height: number }
/** A shape that the graphics chip has, see `Renderer.solid`. */
export type Solid = {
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
