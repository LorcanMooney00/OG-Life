import './april'
import { LONG } from './along'
import { bareWall, type Bare } from './bare'
import { brightest, veil, type Dots, type Size } from './dots'
import { enamelOf, shadeOn } from './enamel'
import {
  cornersOf,
  CUT,
  HIGHER,
  lightestOf,
  railsAlong,
  railsOf,
  sidesOf,
  TALL,
  type Part,
} from './frame'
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
  const { ends: smaller, ...usual } = SCREENS[form]
  const screen: Screen = { ...usual, isDark }
  const { look, plan, eye } = hang(screen)
  const { k } = plan
  const [w, h] = screen.board
  /** The same with a board of another size. The bookcase, which the lamp hangs over, goes no
   * further up than it does beside most boards. */
  const withBoard = (...board: Size): Part => {
    const other = { ...screen, board, beside: Math.min(board[1], HIGHER) }
    return { look: hang(other).look, screen: other }
  }
  const longer = withBoard(LONG * k, h)
  const long = longer.look
  const isFirst = form === 'narrow'
  const lit = (name: string) => name + (isDark ? '-dark' : '')
  const of = (name: string) => lit(name + (isFirst ? '' : '-wide'))

  const enamel = enamelOf(look, long, screen, { k, eye })
  const reflection = mirroredOf(screen, { plan, eye }, enamel)
  await keepPicture(of('mirrored'), reflection)

  // The reader is in front of the middle of the board.
  const aside = (x: number) => (x - w / 2) / eye
  const along = railsAlong(longer, k, aside)
  // The upper rail of a higher one is further up in the room, and closer to the lamp.
  const { top, under } = railsAlong(withBoard(LONG * k, HIGHER), k, aside)
  const higher = { top, under }
  const lightest = lightestOf(along, higher)
  const shade = shadeOn(long, longer.screen, enamel.middle[2])
  const rails = railsOf(longer, shade, { k, eye }, lightest, CUT[form])
  await keepPicture(of('rails'), rails)
  // On most boards one sees no more of the frame at the start. Its ends are from one that has
  // both of them on the screen, if there is any.
  const small = withBoard(...smaller)
  const beside = shadeOn(small.look, small.screen, enamel.middle[2])
  await keepPicture(of('frame'), cornersOf(small, beside))
  if (!isFirst)
    await keepPicture(lit('sides'), sidesOf(withBoard(smaller[0], TALL)))
  const seen = { wood: along.wood, eye }
  for (const pen of ['blue', 'green', 'black'] as const)
    await keepPicture(of(pen), pensOf(look, k, screen, seen, pen))

  const cloudy = bareWall(long, k, screen, false)
  if (isFirst)
    walls[+isDark] = isDark ? cloudy : bareWall(long, k, screen, true)
  const wall = walls[+isDark]
  const dimmed = shadeOnWall(small.look, k, small.screen, cloudy)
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
  const far = veil(wall.lightest, brightest(paint))
  const tall: Size = [h / k / 1000, HIGHER / k / 1000]
  return { enamel, along, higher, tall, paint, far }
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
