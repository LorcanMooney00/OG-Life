import './april'
import { lightAlong, LONG } from './along'
import type { Dots } from './dots'
import { enamelOf, shadeOn } from './enamel'
import { frameOf } from './frame'
import { lightCss, type Light } from './light'
import { mirroredOf } from './mirrored'
import { pensOf } from './pens'
import { hang, type Screen } from './scene'
import { SCREENS } from './screens'
import { fieldOf, lightOnWall, paintOf, panellingOf, plasterOf } from './wall'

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

/** Makes all the pictures for one screen, and says how the light falls there. */
async function make(form: string, isDark: boolean): Promise<Light> {
  const screen: Screen = { ...SCREENS[form], isDark }
  const { look, plan, eye } = hang(screen)
  const { k } = plan
  const { board, tilts } = screen
  const h = board[1]
  const long = hang({ ...screen, board: [LONG, h] }).look
  /** How light its foot is from so many pixels under the top of it on. */
  const along = (y: number, high: number) =>
    lightAlong(long, k, { y, high, tilt: [0, tilts.down] })
  const wood = along(h - 12, 16)
  const line = along(h - 17, 2)
  const lip = along(h + 27, 4)

  const enamel = enamelOf(look, long, screen, { k, eye })
  const shade = shadeOn(look, screen, enamel.middle[2])
  const rows = { wood, line, lip }
  const of = (name: string) =>
    name + (form === 'wide' ? '-wide' : '') + (isDark ? '-dark' : '')
  const reflection = mirroredOf(screen, { plan, eye }, enamel.middle)
  await keepPicture(of('mirrored'), reflection)
  const { corners, rails } = frameOf(look, k, screen, rows, shade)
  await keepPicture(of('frame'), corners)
  await keepPicture(of('rails'), rails)
  const paint = paintOf(long, k, screen)
  const wall = lightOnWall(look, k, screen, paint)
  await keepPicture(of('light'), wall.shade)

  // These are the same on every screen.
  if (form === 'narrow') {
    const { lightest } = wall
    await keepPicture(of('plaster'), plasterOf(look, k, screen, lightest))
    await keepPicture(
      of('panelling'),
      panellingOf(look, k, screen, wall, paint),
    )
    await keepPicture(of('field'), fieldOf(look, k, screen, paint))
    for (const pen of ['blue', 'green', 'black'] as const)
      await keepPicture(of(pen), pensOf(look, k, screen, wood, pen))
  }
  return { enamel, along: rows, paint }
}

try {
  const lights = new Map<string, Light>()
  for (const form of Object.keys(SCREENS))
    for (const isDark of [false, true])
      lights.set(form + isDark, await make(form, isDark))
  const of = (form: string, isDark: boolean) => lights.get(form + isDark)!
  await keep('light.css', lightCss(of))
  await keep('done')
} catch (error) {
  await keep('failed', String((error as Error).stack))
}
