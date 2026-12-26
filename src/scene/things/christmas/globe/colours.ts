/**
 * What everything in the globe is made of: how it looks out in the cold, and in
 * the light of the fire. Snow goes from `shade` to `frost`, the more of the cold
 * light there is on it, so those three stay in line.
 */
const paints = {
  fir0: ['#050d0c', '#1c1c08'],
  fir1: ['#10291f', '#4a3816'],
  fir2: ['#1f4a38', '#7a5a26'],
  shade: ['#3f66b6', '#e07a22'],
  snow: ['#7299df', '#ee8c30'],
  frost: ['#d3e2ff', '#fb9d42'],
  log0: ['#3c3240', '#954c17'],
  log1: ['#4a3d48', '#b56722'],
  beam: ['#4d3022', '#8a4a1b'],
  board0: ['#33241f', '#b4662a'],
  board1: ['#2b1e1b', '#99521e'],
  dark: ['#0d0b10', '#2a1408'],
  stone0: ['#3b4252', '#8d6240'],
  stone1: ['#4a5163', '#a5764a'],
  stone2: ['#2f3543', '#6e482c'],
  red0: ['#3a1016', '#7d1812'],
  red1: ['#4a161c', '#b02a1c'],
  red2: ['#5a2226', '#cf5a34'],
  cream: ['#7d8196', '#d9a868'],
  gold: ['#5a4a30', '#d29a3c'],
  green: ['#1c2a22', '#4f5a26'],
  blue: ['#1c2434', '#4a4a52'],
  ember: ['#ff5a12', '#ff5a12'],
  flame: ['#ff9a24', '#ff9a24'],
  core: ['#ffdf8e', '#ffdf8e'],
  pane: ['#ffb84a', '#ffb84a'],
} satisfies Record<string, [cold: string, lit: string]>
export type Paint = keyof typeof paints

const names = Object.keys(paints)
/** Dots for each. Fewer, and one would run into the next where they are small. */
const WIDE = 8

/** Where in the picture below a colour is. How lit it is goes down. */
export const columnOf = (paint: Paint) =>
  (names.indexOf(paint) + 0.5) / names.length

/** All of them side by side, from the cold at the top to the firelight below. */
export function globeArt() {
  const canvas = document.createElement('canvas')
  canvas.width = names.length * WIDE
  canvas.height = WIDE
  const pen = canvas.getContext('2d')!
  const fill = (row: 0 | 1, top: number, high: number) => {
    // Snow has no steps between its three.
    const across = pen.createLinearGradient(0, 0, canvas.width, 0)
    Object.entries(paints).forEach(([name, colours], i) => {
      const isSnow = name === 'shade' || name === 'snow' || name === 'frost'
      for (const side of isSnow ? [0.5] : [0, 1])
        across.addColorStop((i + side) / names.length, colours[row])
    })
    pen.fillStyle = across
    pen.fillRect(0, top, canvas.width, high)
  }
  fill(0, 0, WIDE)
  for (let y = 1; y < WIDE; y++) {
    pen.globalAlpha = y / (WIDE - 1)
    fill(1, y, 1)
  }
  return canvas
}
