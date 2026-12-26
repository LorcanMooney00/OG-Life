import {
  CASTOR,
  addressIn,
  colours,
  loaded,
  penOn,
  type Colours,
} from './roomArt'

// The stand of the board. Its canvases are there from the start of the turn, where
// Chrome would only draw a style once it comes close to the screen, and too late then.

/** In each picture of a tube there are 3 dots for a pixel, 64 across and 120 down. */
const DOTS = 3
/** From here down it is the same all along. */
const SAME = 345
const REST = 15

/** As sharp as the screen, if the picture is. */
const sharp = () => {
  const each = Math.min(DOTS, devicePixelRatio)
  return [each, each]
}

/** Draws the lower end of a tube, so wide from there in the picture, as long as that. */
function stretch(
  pen: CanvasRenderingContext2D,
  image: HTMLImageElement,
  [from, width]: number[],
  [top, height]: number[],
) {
  pen.drawImage(
    image,
    ...([from * DOTS, SAME, width * DOTS, REST] as const),
    ...([0, top, width, height] as const),
  )
}

/** What there is of the tube beside the frame, with the knob to turn the board. */
export function drawPost(
  canvas: HTMLCanvasElement,
  { of, height }: { of: string; height: number },
  { posts }: Colours,
) {
  const pen = penOn(canvas, [42, height], sharp())
  const image = loaded.get(addressIn(of) ?? '')
  if (!image) return
  const from = of === posts[0] ? 0 : 22
  stretch(pen, image, [from, 42], [118, height - 118])
  pen.drawImage(
    image,
    ...([from * DOTS, 0, 42 * DOTS, 120 * DOTS] as const),
    ...([0, 0, 42, 120] as const),
  )
}

/** The tube alone, for the foot and for the bar between the two. */
export function drawTube(
  canvas: HTMLCanvasElement,
  { of, height }: { of: string; height: number },
) {
  const pen = penOn(canvas, [14, height], sharp())
  const image = loaded.get(addressIn(of) ?? '')
  if (image) stretch(pen, image, [25, 14], [0, height])
}

export function drawCastor(
  canvas: HTMLCanvasElement,
  _: null,
  { night }: Colours,
) {
  const pen = penOn(canvas, [32, 41], sharp())
  const image = loaded.get(CASTOR)
  if (!image) return
  pen.drawImage(image, 0, 0, 32, 41)
  pen.globalCompositeOperation = 'source-atop'
  pen.fillStyle = night
  pen.fillRect(0, 0, 32, 41)
}

/** The light in the enamel of the board, laid over the element that has it as a style.
 * Chrome would draw that anew in every picture. */
export function layEnamel(on: HTMLElement) {
  const image = loaded.get(addressIn(colours().enamel) ?? '')
  if (!image) return
  const canvas = document.createElement('canvas')
  penOn(canvas, [image.width, image.height], [1, 1]).drawImage(image, 0, 0)
  on.replaceChildren(canvas)
}

/** The foot keeps the light off the floor. */
export function drawFootShade(
  canvas: HTMLCanvasElement,
  _: null,
  { dusk }: Colours,
) {
  const pen = penOn(canvas, [2, 2], [16, 32])
  const shade = pen.createRadialGradient(1, 1, 0, 1, 1, 1)
  shade.addColorStop(0, `rgb(${dusk} / 0.6)`)
  shade.addColorStop(1, `rgb(${dusk} / 0)`)
  pen.fillStyle = shade
  pen.fillRect(0, 0, 2, 2)
}
