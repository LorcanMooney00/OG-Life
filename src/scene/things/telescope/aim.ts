import { place, type Point } from '../../geometry'

/** How high the fork holds the tube, and how far along the tube that is. */
export const PIVOT = 187
const HELD = 144
/** How far up it points, in degrees. */
const UP = 38

const rad = Math.PI / 180
const eyepiece: Point = [
  -HELD * Math.cos(UP * rad),
  PIVOT - HELD * Math.sin(UP * rad),
  0,
]
/** Puts what was made along y, from the eyepiece on, where the tube is. */
export const aimed = place(eyepiece, 1, 0, 0, UP - 90)
