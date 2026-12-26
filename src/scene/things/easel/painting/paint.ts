/** From the shade beside a thick line of paint to the light on its edge. */
const MUCH = [-0.3, -0.13, -0.04, 0, 0.04, 0.13, 0.3]

const known = new Map<string, string[]>()

/** A paint as `#rrggbb`, from its darkest to its palest shade. The one in the middle is the
 * paint itself. */
export function shadesOf(paint: string) {
  let shades = known.get(paint)
  if (!shades) {
    const plain = [1, 3, 5].map((i) => parseInt(paint.slice(i, i + 2), 16))
    shades = MUCH.map((much) => {
      const to = much > 0 ? 255 : 20
      const mixed = plain.map((n) => Math.round(n + (to - n) * Math.abs(much)))
      return `rgb(${mixed.join()})`
    })
    known.set(paint, shades)
  }
  return shades
}
