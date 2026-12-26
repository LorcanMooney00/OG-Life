/** Dots of the label along the pen and round it, for each unit of either. */
const [WIDE, HIGH] = [512, 256]

/** The label of a pen: red is what is printed in the ink of the pen, and green what is
 * printed in black. It goes all the way round, with its middle facing the reader. */
export function labelArt() {
  const canvas = document.createElement('canvas')
  canvas.width = WIDE
  canvas.height = HIGH
  const pen = canvas.getContext('2d')!
  pen.fillRect(0, 0, WIDE, HIGH)
  // Both kinds of print may be in one place.
  pen.globalCompositeOperation = 'lighter'
  const [ink, black] = ['#f00', '#0f0']
  const band = (colour: string, from: number, to: number) => {
    pen.fillStyle = colour
    pen.fillRect(from * WIDE, 0, (to - from) * WIDE, HIGH)
  }
  band(ink, 0.8, 0.94)
  band(ink, 0.765, 0.78)
  band(ink, 0.03, 0.045)
  const write = (words: string, size: number, down: number, colour: string) => {
    pen.fillStyle = colour
    pen.font = `700 ${size}px "Source Sans 3", sans-serif`
    pen.fillText(words, 0.09 * WIDE, down * HIGH, 0.64 * WIDE)
  }
  pen.textBaseline = 'middle'
  pen.letterSpacing = '2px'
  write('BOARD MARKER', 46, 0.46, ink)
  pen.letterSpacing = '1px'
  write('DRY WIPE  ·  BULLET TIP  ·  2 MM', 20, 0.58, black)
  return canvas
}
