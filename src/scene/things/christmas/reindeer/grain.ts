import { chance } from '../fir'

const [LONG, WIDE] = [256, 256]

/** Pale birch, for `art`: its rings go down the picture, and its grain across. */
export function birchArt() {
  const canvas = document.createElement('canvas')
  canvas.width = LONG
  canvas.height = WIDE
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#ead8b8'
  pen.fillRect(0, 0, LONG, WIDE)
  // Each ring darkens slowly and ends in a line, no two of them as wide.
  const rings = 13
  let y = 0
  const wide = Array.from({ length: rings }, (_, i) => 0.6 + 0.9 * chance(i, 5))
  const all = wide.reduce((sum, n) => sum + n)
  for (const [i, n] of wide.entries()) {
    const high = (n / all) * WIDE
    const deep = 0.16 + 0.22 * chance(i, 9)
    const shade = pen.createLinearGradient(0, y, 0, y + high)
    shade.addColorStop(0, 'rgba(176, 122, 66, 0)')
    shade.addColorStop(0.55, `rgba(176, 122, 66, ${0.25 * deep})`)
    shade.addColorStop(0.93, `rgba(160, 104, 54, ${deep})`)
    shade.addColorStop(1, 'rgba(176, 122, 66, 0)')
    pen.fillStyle = shade
    pen.fillRect(0, y, LONG, high)
    y += high
  }
  // Fine fibres along it.
  for (let i = 0; i < 420; i++) {
    const [x, top] = [chance(i, 1) * LONG, chance(i, 2) * WIDE]
    const long = 14 + 60 * chance(i, 3)
    pen.fillStyle =
      i % 3
        ? `rgba(130, 86, 46, ${0.05 + 0.1 * chance(i, 4)})`
        : 'rgba(255, 248, 230, .14)'
    for (const over of [0, -LONG]) pen.fillRect(x + over, top, long, 1)
  }
  return canvas
}
