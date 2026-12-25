/** The two people's birthstones. A petal takes the one of whoever ticked. */
export type Stone = 'emerald' | 'ruby'
/** From the darkest to the palest. */
type Shade = 0 | 1 | 2 | 3 | 4 | 5

const stones: Record<Stone, string[]> = {
  emerald: ['#012e1e', '#02452c', '#035c39', '#07784a', '#3fa877', '#a3dbbf'],
  ruby: ['#5e0619', '#840b26', '#a81131', '#c42a4c', '#dd6f8a', '#f1bcc6'],
}
const others = {
  leaf0: '#2c3517',
  leaf1: '#39441d',
  leaf2: '#475325',
  leaf3: '#5f6b36',
  garnet0: '#5a0d18',
  garnet1: '#63101c',
  garnet2: '#6e1220',
  garnet3: '#7e1a28',
  gold0: '#d9a441',
  gold1: '#edc468',
  cream: '#efe4cb',
  ink: '#17100b',
}
/** A shade is in the stone of whoever ticked, and a name is always the same. */
export type Tone = number | keyof typeof others

const all = [...stones.emerald, ...stones.ruby, ...Object.values(others)]

/** Where along the picture below a colour is. */
export function spotOf(tone: Tone, stone: Stone) {
  const i =
    typeof tone === 'string'
      ? stones.emerald.length * 2 + Object.keys(others).indexOf(tone)
      : (stone === 'ruby' ? stones.emerald.length : 0) + (tone as Shade)
  return (i + 0.5) / all.length
}

/** Every colour side by side, so that bricks of all colours are one shape. */
export function paletteArt() {
  const canvas = document.createElement('canvas')
  canvas.width = all.length
  canvas.height = 1
  const pen = canvas.getContext('2d')!
  all.forEach((colour, i) => {
    pen.fillStyle = colour
    pen.fillRect(i, 0, 1, 1)
  })
  return canvas
}
