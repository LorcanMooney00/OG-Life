/** The cabin, from the middle of the glass: half its width, inside and out, and
 * where its floors, its ridge, its open front and its back are. */
export const WIDE = 37
export const OUTER = 39.5
export const FLOOR = -34
export const LOFT = 3.5
export const RIDGE = 45
export const [BACK, FRONT] = [-28, 16]
/** How far out the roof reaches, to the sides and to the front and back. */
export const EAVE = 53
export const [ROOF_BACK, ROOF_FRONT] = [-34, 22]
/** How much the roof drops for each step to the side. */
export const SLOPE = 0.87
/** How high the roof is over a spot, on its lower side. */
export const under = (x: number) => RIDGE - SLOPE * Math.abs(x)
/** The middle of the hearth. */
export const HEARTH = 6
