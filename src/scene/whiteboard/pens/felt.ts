import { chance } from '../../things/christmas/fir'

const [WIDE, HIGH] = [512, 64]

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

/** Threads at random, each where `at` says, that dark. */
function threads(
  pen: CanvasRenderingContext2D,
  count: number,
  at: (i: number) => { x: number; y: number; grey: number; seen: number },
) {
  for (let i = 0; i < count; i++) {
    const { x, y, grey, seen } = at(i)
    const long = 4 + 12 * chance(i, 3)
    const a = (chance(i, 4) - 0.5) * 2.2
    const [dx, dy] = [(long * Math.cos(a)) / 2, (long * Math.sin(a)) / 2]
    pen.strokeStyle = `rgb(${grey} ${grey} ${grey} / ${seen})`
    pen.lineWidth = 0.8 + 1.2 * chance(i, 5)
    // What goes over one end goes on at the other.
    for (const over of [0, WIDE, -WIDE]) {
      pen.beginPath()
      pen.moveTo(x + over - dx, y - dy)
      pen.quadraticCurveTo(x + over + dy, y - dx / 3, x + over + dx, y + dy)
      pen.stroke()
    }
  }
}

/** The felt of the eraser, once along its side: red is how light its threads are, green
 * is where it has blue ink in it, and blue where it has black. */
export function feltArt() {
  const grey = layer('#f00', (pen) => {
    pen.fillStyle = 'rgb(150 150 150)'
    pen.fillRect(0, 0, WIDE, HIGH)
    threads(pen, 1500, (i) => ({
      ...{ x: chance(i, 1) * WIDE, y: chance(i, 2) * HIGH },
      ...{ grey: chance(i, 6) > 0.5 ? 225 : 70, seen: 0.34 },
    }))
  })
  // More of it the further down, and in some places more than in others.
  const inked =
    (seed: number, count: number) => (pen: CanvasRenderingContext2D) => {
      pen.fillRect(0, 0, WIDE, HIGH)
      threads(pen, count, (i) => {
        const spot = Math.floor(chance(i, seed) * 5)
        const x =
          (chance(spot, seed + 1) + 0.16 * (chance(i, seed + 2) - 0.5)) * WIDE
        const low = chance(i, seed + 3) ** 2.2
        return {
          x,
          y: HIGH * (1.02 - 0.75 * low),
          grey: 255,
          seen: 0.3 * (1 - low),
        }
      })
    }
  const canvas = grey
  const pen = canvas.getContext('2d')!
  pen.globalCompositeOperation = 'lighter'
  pen.drawImage(layer('#0f0', inked(11, 420)), 0, 0)
  pen.drawImage(layer('#00f', inked(23, 620)), 0, 0)
  return canvas
}
