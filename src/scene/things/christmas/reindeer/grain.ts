import { chance } from '../fir'

/** Down the picture are the rings, over and over, and across it each wood goes from where the
 * lamp is on it to deep shade. So every spot can have the light it needs, much more of it or
 * much less than what the lamp does by itself. */
const [WIDE, HIGH] = [128, 256]

type Wood = {
  /** From where the light is on its edges to where hardly any gets to it. */
  shades: string[]
  /** What the rings are drawn with, and the fibres, dark and light. */
  ring: string
  fibres: [dark: string, light: string]
  rings: number
  seed: number
}
const oak: Wood = {
  shades: ['#e6bd86', '#cfa06a', '#976a3f', '#58381f', '#29180d'],
  ring: '104, 60, 24',
  fibres: ['92, 52, 20', '250, 214, 156'],
  ...{ rings: 10, seed: 3 },
}
const walnut: Wood = {
  shades: ['#c48f5f', '#5a3520', '#331c11', '#1b0e08', '#0a0503'],
  ring: '20, 9, 4',
  fibres: ['16, 8, 4', '168, 116, 74'],
  ...{ rings: 8, seed: 11 },
}

function draw(pen: CanvasRenderingContext2D, wood: Wood, left: number) {
  const { shades, ring, fibres, rings, seed } = wood
  const wide = WIDE / 2
  const across = pen.createLinearGradient(left, 0, left + wide, 0)
  shades.forEach((shade, i) => across.addColorStop(i / 4, shade))
  pen.fillStyle = across
  pen.fillRect(left, 0, wide, HIGH)
  // Each ring darkens slowly and ends in a line, no two of them as wide.
  const parts = Array.from({ length: rings }, (_, i) => 0.5 + chance(i, seed))
  const all = parts.reduce((sum, n) => sum + n)
  let y = 0
  for (const [i, n] of parts.entries()) {
    const high = (n / all) * HIGH
    const deep = 0.42 + 0.3 * chance(i, seed + 1)
    const down = pen.createLinearGradient(0, y, 0, y + high)
    for (const [at, much] of [
      [0, 0],
      [0.45, 0.16],
      [0.86, 0.62],
      [0.95, 1],
      [1, 0],
    ])
      down.addColorStop(at, `rgba(${ring}, ${much * deep})`)
    pen.fillStyle = down
    pen.fillRect(left, y, wide, high)
    y += high
  }
  for (let i = 0; i < 90; i++) {
    const light = i % 3 === 0
    const much = 0.08 + 0.2 * chance(i, seed + 2)
    pen.fillStyle = `rgba(${fibres[Number(light)]}, ${light ? much / 2 : much})`
    const thick = 0.6 + 1.6 * chance(i, seed + 3)
    pen.fillRect(left, chance(i, seed + 4) * HIGH, wide, thick)
  }
}

/** Oiled oak on the left and dark walnut on the right, for `art`. */
export function birchArt() {
  const canvas = document.createElement('canvas')
  canvas.width = WIDE
  canvas.height = HIGH
  const pen = canvas.getContext('2d')!
  draw(pen, oak, 0)
  draw(pen, walnut, WIDE / 2)
  return canvas
}
