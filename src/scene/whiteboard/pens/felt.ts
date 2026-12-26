import { chance } from '../../things/christmas/fir'

const [WIDE, HIGH] = [512, 64]

/** Where something this wide is to be drawn: what goes over one end goes on at the other. */
const places = (x: number, half: number) =>
  [x, x - WIDE, x + WIDE].filter((at) => at + half > 0 && at - half < WIDE)

/** One of the three things that the picture of the felt says, in a colour of its own. */
function layer(colour: string, draw: (pen: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDE
  canvas.height = HIGH
  const pen = canvas.getContext('2d')!
  draw(pen)
  pen.globalCompositeOperation = 'multiply'
  pen.fillStyle = colour
  pen.fillRect(0, 0, WIDE, HIGH)
  return canvas
}

/** Short threads at random, pressed together, so they lie rather flat. Many of them are
 * one stroke, as each stroke takes a phone its time. */
function threads(pen: CanvasRenderingContext2D) {
  pen.fillStyle = 'rgb(128 128 128)'
  pen.fillRect(0, 0, WIDE, HIGH)
  pen.lineCap = 'round'
  for (let i = 0; i < 2400; i++) {
    if (i % 120 === 0) {
      const grey = i % 240 ? 235 : 30
      pen.strokeStyle = `rgb(${grey} ${grey} ${grey} / ${0.16 + 0.3 * chance(i, 6)})`
      pen.lineWidth = 0.6 + 0.7 * chance(i, 5)
      pen.beginPath()
    }
    const [x, y] = [chance(i, 1) * WIDE, chance(i, 2) * HIGH]
    const long = 3 + 7 * chance(i, 3)
    const a = (chance(i, 4) - 0.5) * 1.5
    const [dx, dy] = [(long * Math.cos(a)) / 2, (long * Math.sin(a)) / 2]
    for (const at of places(x, long)) {
      pen.moveTo(at - dx, y - dy)
      pen.quadraticCurveTo(at + dy, y - dx / 4, at + dx, y + dy)
    }
    if (i % 120 === 119) pen.stroke()
  }
}

/** Ink that has gone up into it from below, further in some places than in others. */
const inked =
  (seed: number, spots: number) => (pen: CanvasRenderingContext2D) => {
    pen.fillRect(0, 0, WIDE, HIGH)
    for (let i = 0; i < spots; i++) {
      const wide = WIDE * (0.03 + 0.09 * chance(i, seed))
      const high = HIGH * (0.16 + 0.36 * chance(i, seed + 1) ** 2)
      for (const at of places(chance(i, seed + 2) * WIDE, wide)) {
        pen.setTransform(wide, 0, 0, high, at, HIGH)
        const soft = pen.createRadialGradient(0, 0, 0, 0, 0, 1)
        const seen = 0.25 + 0.4 * chance(i, seed + 3)
        soft.addColorStop(0, `rgb(255 255 255 / ${seen})`)
        soft.addColorStop(0.5, `rgb(255 255 255 / ${seen * 0.55})`)
        soft.addColorStop(1, 'rgb(255 255 255 / 0)')
        pen.fillStyle = soft
        pen.fillRect(-1, -1, 2, 1)
      }
    }
    pen.resetTransform()
  }

/** The felt of the eraser, once along its side: red is how light its threads are, green
 * is where it has blue ink in it, and blue where it has black. */
export function feltArt() {
  const canvas = layer('#f00', threads)
  const pen = canvas.getContext('2d')!
  pen.globalCompositeOperation = 'lighter'
  pen.drawImage(layer('#0f0', inked(11, 12)), 0, 0)
  pen.drawImage(layer('#00f', inked(23, 15)), 0, 0)
  return canvas
}
