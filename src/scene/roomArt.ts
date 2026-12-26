// The pictures that the room around the board is drawn from, and the light it is in.

export const loaded = new Map<string, HTMLImageElement>()
export const addressIn = (value: string) =>
  /url\(["']?([^"')]+)/.exec(value)?.[1]
export const FLOOR = '/board/floor.webp'
export const CASTOR = '/board/castor.webp'

async function load(address: string) {
  const image = new Image()
  image.src = address
  await image.decode()
  loaded.set(address, image)
}

/** What the room looks like in the light that is chosen. */
export function colours() {
  const style = getComputedStyle(document.documentElement)
  const [wall, skirting, lamp, dusk, night, enamel, left, right] = [
    ...['--wall', '--skirting', '--lamp', '--dusk', '--night'],
    ...['--enamel', '--post-left', '--post-right'],
  ].map((name) => style.getPropertyValue(name).trim())
  return { wall, skirting, lamp, dusk, night, enamel, posts: [left, right] }
}

/** Fetches whatever isn't here yet. Without a picture there is only its colour. */
export function loadRoom() {
  const { wall, skirting, enamel, posts } = colours()
  const styled = [wall, skirting, enamel, ...posts].map(addressIn)
  const missing = [FLOOR, CASTOR, ...styled].filter(
    (address) => address && !loaded.has(address),
  )
  return Promise.allSettled(missing.map((address) => load(address!)))
}

/** Something to draw with on a canvas that stands for so much, in its own measure. */
export function penOn(
  canvas: HTMLCanvasElement,
  [width, height]: number[],
  [across, down]: number[],
) {
  canvas.width = Math.ceil(width * across)
  canvas.height = Math.ceil(height * down)
  const pen = canvas.getContext('2d')!
  pen.scale(canvas.width / width, canvas.height / height)
  return pen
}
export type Colours = ReturnType<typeof colours>
