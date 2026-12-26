/** Dots of the label along the pen and round it. */
const [WIDE, HIGH] = [512, 256]
/** The words begin here and end there at the latest, as parts of its length. */
const [FROM, TO] = [0.1, 0.72]

/** The label of a pen: red is where there are bands around it, and green where there are
 * words. It goes all the way round, with its middle facing the reader. */
export function labelArt() {
  const canvas = document.createElement('canvas')
  canvas.width = WIDE
  canvas.height = HIGH
  const pen = canvas.getContext('2d')!
  pen.fillRect(0, 0, WIDE, HIGH)
  pen.fillStyle = '#f00'
  // The bands, a broad one and a fine one at the cap, and one at the end.
  for (const [from, to] of [
    [0.8, 0.94],
    [0.765, 0.78],
    [0.03, 0.045],
  ])
    pen.fillRect(from * WIDE, 0, (to - from) * WIDE, HIGH)
  pen.fillStyle = '#0f0'
  pen.textBaseline = 'middle'
  pen.letterSpacing = '3px'
  pen.font = '700 40px "Source Sans 3", sans-serif'
  pen.fillText('BOARD MARKER', FROM * WIDE, 0.48 * HIGH, (TO - FROM) * WIDE)
  pen.fillRect(FROM * WIDE, 0.585 * HIGH, (TO - FROM) * WIDE, 5)
  return canvas
}
