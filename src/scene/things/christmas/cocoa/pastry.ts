/** From the sugar on it over pale to well baked. */
const crust = ['#fbf3e4', '#efcd92', '#dda256', '#b26c2b']
/** At each end the strip is of one colour, or the other end of it would shine through. */
const END = 0.125

/** Where in the strip pastry is that was baked so well, from 0 to 1. */
export const baked = (t: number) =>
  END + (1 - 2 * END) * Math.max(0, Math.min(1, t))

/** A strip of all of those, each running into the next. */
export function pastryArt() {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 4
  const pen = canvas.getContext('2d')!
  const strip = pen.createLinearGradient(0, 0, canvas.width, 0)
  crust.forEach((colour, i) =>
    strip.addColorStop(baked(i / (crust.length - 1)), colour),
  )
  pen.fillStyle = strip
  pen.fillRect(0, 0, canvas.width, canvas.height)
  return canvas
}
