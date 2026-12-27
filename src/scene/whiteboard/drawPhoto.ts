/** How far it is turned, its white edge, what it looks like at dusk, and the magnet that
 * holds it, see overview.css and pens.css. */
const TURNED = (1.4 * Math.PI) / 180
const EDGE = 6
const PAPER = ['#fdfaf1', '#e6dfd0']
const DUSK = '#72445a'
const MAGNET = { colour: '#3a4145', round: 10, down: 9 }
/** What they cast on the board: how far down, how soft, and how dark. The print casts two of
 * them, and one is smaller than itself, all around. */
type Shadow = [down: number, soft: number, colour: string]
const CLOSE: Shadow = [1, 3, '#24150440']
const LOW: Shadow = [6, 12, '#24150466']
const SMALLER = 6
const UNDER_MAGNET: Shadow = [1, 2, '#0f1a1f80']

/** Hangs the photo of the page where the pen is, on a picture of the board. */
export function drawPhoto(
  c: CanvasRenderingContext2D,
  [wide, high]: [number, number],
  photo: HTMLImageElement,
  { isDark, isDusk }: { isDark: boolean; isDusk: boolean },
) {
  // A shadow doesn't get larger with what casts it.
  const { a: size } = c.getTransform()
  const cast = ([down, soft, colour]: Shadow) => {
    c.shadowOffsetY = size * down
    c.shadowBlur = size * soft
    c.shadowColor = colour
  }
  c.translate(wide / 2, high / 2)
  c.rotate(TURNED)
  c.translate(-wide / 2, -high / 2)
  c.fillStyle = PAPER[+isDark]
  cast(LOW)
  c.fillRect(SMALLER, SMALLER, wide - 2 * SMALLER, high - 2 * SMALLER)
  cast(CLOSE)
  c.fillRect(0, 0, wide, high)
  c.shadowColor = 'transparent'
  const { naturalWidth, naturalHeight } = photo
  const [w, h] = [wide - 2 * EDGE, high - 2 * EDGE]
  // It fills all that is within the edge, and what is more than that is cut off.
  const by = Math.max(w / naturalWidth, h / naturalHeight)
  const from = [naturalWidth - w / by, naturalHeight - h / by].map((n) => n / 2)
  c.fillStyle = DUSK
  c.fillRect(EDGE, EDGE, w, h)
  if (isDusk) c.globalCompositeOperation = 'luminosity'
  c.drawImage(photo, from[0], from[1], w / by, h / by, EDGE, EDGE, w, h)
  c.globalCompositeOperation = 'source-over'
  c.fillStyle = MAGNET.colour
  cast(UNDER_MAGNET)
  c.beginPath()
  c.arc(wide / 2, MAGNET.down, MAGNET.round, 0, 2 * Math.PI)
  c.fill()
  c.shadowColor = 'transparent'
}
