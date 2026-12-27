import './april'
import { LONG } from './along'
import { bareWall, type Bare } from './bare'
import { brightest, veil, type Dots } from './dots'
import { enamelOf, shadeOn } from './enamel'
import { CUT, frameOf, railsAlong } from './frame'
import { lightCss, type Light } from './light'
import { mirroredOf } from './mirrored'
import { pensOf } from './pens'
import { hang, type Screen } from './scene'
import { SCREENS, type Form } from './screens'
import { fieldOf, paintOf, panellingOf, plasterOf, shadeOnWall } from './wall'

const keep = (name: string, body?: BodyInit) =>
  fetch('/keep/' + name, { method: 'POST', body })

async function keepPicture(name: string, { wide, high, data }: Dots) {
  const canvas = new OffscreenCanvas(wide, high)
  const bytes = Uint8ClampedArray.from(data, (n, i) =>
    i % 4 < 3 ? n : n * 255,
  )
  canvas.getContext('2d')!.putImageData(new ImageData(bytes, wide, high), 0, 0)
  await keep(name + '.png', await canvas.convertToBlob())
}

/** The light on the wall is the same on every screen, by day and in the evening. */
const walls: Bare[] = []

/** Makes all the pictures for one screen, and says how the light falls there. */
async function make(form: Form, isDark: boolean): Promise<Light> {
  const screen: Screen = { ...SCREENS[form], isDark }
  const { look, plan, eye } = hang(screen)
  const { k } = plan
  const [w, h] = screen.board
  const long = hang({ ...screen, board: [LONG * k, h] }).look
  const isFirst = form === 'narrow'
  const of = (name: string) =>
    name + (form === 'wide' ? '-wide' : '') + (isDark ? '-dark' : '')

  const enamel = enamelOf(look, long, screen, { k, eye })
  const reflection = mirroredOf(screen, { plan, eye }, enamel)
  await keepPicture(of('mirrored'), reflection)

  // The reader is in front of the middle of the board.
  const along = railsAlong(long, k, screen, (x) => (x - w / 2) / eye)
  const shade = shadeOn(look, screen, enamel.middle[2])
  const drawn = { look, long, eye, k }
  const { corners, rails } = frameOf(drawn, screen, along, shade, CUT[form])
  await keepPicture(of('frame'), corners)
  await keepPicture(of('rails'), rails)
  const seen = { wood: along.wood, eye }
  for (const pen of ['blue', 'green', 'black'] as const)
    await keepPicture(of(pen), pensOf(look, k, screen, seen, pen))

  const cloudy = bareWall(long, k, screen, false)
  if (isFirst)
    walls[+isDark] = isDark ? cloudy : bareWall(long, k, screen, true)
  const wall = walls[+isDark]
  const dimmed = shadeOnWall(look, k, screen, cloudy)
  await keepPicture(of('light'), dimmed)

  // These are the same on every screen.
  const paint = paintOf(long, k, screen)
  if (isFirst) {
    await keepPicture(of('bare'), wall.light)
    await keepPicture(of('plaster'), plasterOf(long, k, screen, wall.lightest))
    const strip = panellingOf(look, k, screen, dimmed, paint)
    await keepPicture(of('panelling'), strip)
    await keepPicture(of('field'), fieldOf(look, k, screen, paint))
  }
  return { enamel, along, paint, far: veil(wall.lightest, brightest(paint)) }
}

try {
  const lights = new Map<string, Light>()
  for (const form of ['narrow', 'wide'] as const)
    for (const isDark of [false, true])
      lights.set(form + isDark, await make(form, isDark))
  await keep(
    'light.css',
    lightCss((form, isDark) => lights.get(form + isDark)!),
  )
  await keep('done')
} catch (error) {
  await keep('failed', String((error as Error).stack))
}
