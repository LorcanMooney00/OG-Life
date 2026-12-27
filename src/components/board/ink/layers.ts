import type { Outline } from '../../../scene/whiteboard/ink'

/** A stroke that a style brings along as a picture, and where it goes in its box. */
export type Layer = {
  outline: Outline
  left: number
  top: number
  /** How much larger it is there. */
  across: number
  down: number
}
/** What CSS says of the pictures in a box: each of them, how large, and where. */
export type Look = [images: string, sizes: string, places: string]

/** What a length comes to, where a hundred percent are that much. */
export function lengthOf(css = '', all: number) {
  let sum = 0
  for (const [, sign, n, unit] of css.matchAll(/([-+]?) ?([\d.]+)(px|%)/g))
    sum += Number(sign + n) * (unit === '%' ? all / 100 : 1)
  return sum
}

/** The parts of a list. A comma in an address or in brackets doesn't end one. */
const listOf = (css: string) =>
  (css.match(/(?:url\("[^"]*"\)|\([^)]*\)|[^,(])+/g) ?? []).map((one) =>
    one.trim(),
  )
/** The one or two lengths in one of them. */
const pairOf = (css: string): (string | undefined)[] =>
  css.match(/calc\([^)]*\)|[^\s,]+/g) ?? []

/** What is drawn in such a picture, and how large it is there. The ones that only thin the
 * ink have no lines. */
function drawnIn(image: string) {
  const svg = image.startsWith('url("data:') ? decodeURIComponent(image) : ''
  const size = svg.match(/viewBox='0 0 ([\d.]+) ([\d.]+)'/)
  const path = [...svg.matchAll(/ d='([^']+)'/g)].map(([, d]) => d).join('')
  if (!size || !path) return
  const outline: Outline = svg.includes('evenodd') ? [path, 'evenodd'] : [path]
  return { outline, wide: +size[1], high: +size[2] }
}
/** The same few come again on every line. */
const known = new Map<string, ReturnType<typeof drawnIn>>()

/** All the strokes in a box of that size. One that is wider than the box ends with it. */
export function layersOf(
  [images, sizes, places]: Look,
  width: number,
  height: number,
): Layer[] {
  if (!images.includes('url(')) return []
  const [large, spots] = [sizes, places].map(listOf)
  return listOf(images).flatMap((image, i) => {
    if (!known.has(image)) known.set(image, drawnIn(image))
    const drawn = known.get(image)
    if (!drawn) return []
    const [wide, high = wide] = pairOf(large[i % large.length])
    const [x, y] = pairOf(spots[i % spots.length])
    const across = Math.min(width, lengthOf(wide, width))
    const down = lengthOf(high, height)
    if (across <= 0 || down <= 0) return []
    return {
      outline: drawn.outline,
      left: lengthOf(x, width - across),
      top: lengthOf(y, height - down),
      ...{ across: across / drawn.wide, down: down / drawn.high },
    }
  })
}
