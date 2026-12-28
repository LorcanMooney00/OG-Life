import '../../../src/styles/fonts.css'
import { cameraOf, QUARTER, seenAt, SEES } from '../../../src/scene/eyes'
import type { Point } from '../../../src/scene/geometry'
import { image } from '../../../src/scene/image'
import { Renderer } from '../../../src/scene/renderer'
import type { Frame } from '../../../src/scene/stage'
import { folded } from '../../../src/scene/room/fold'
import {
  fetchMaterials,
  makeMaterials,
} from '../../../src/scene/room/materials'
import type { Plan } from '../../../src/scene/room/plan'
import { eyesFor } from '../../../src/scene/walk'
import { lyingOn, type Name } from '../../../src/scene/whiteboard/lying'
import { sheets, type Shot } from './shots'
import { steady } from './steady'

// What lies on the ledge of the board, as the reader sees it: from close, enlarged to
// look at its form, and from afar. In the address: `dark`, `phone`, `steady` for where
// anything flickers while the room glides by, and `sheet`, which is one of those in
// `shots`.

const params = new URLSearchParams(location.search)
const isDark = params.has('dark')
document.documentElement.dataset.appearance = isDark ? 'dark' : 'light'
await document.fonts.load('700 20px "Source Sans 3"')

/** The screen that the reader has. */
const [WIDE, HIGH] = params.has('phone') ? [390, 844] : [1280, 800]
const renderer = new Renderer(params.has('phone'))
await renderer.furnish()
const { gl } = renderer.stage
renderer.resize(WIDE, HIGH)
const { eye } = renderer

const k = 1
const front = -270 * k
const [left, foot] = [1420, -262]
export const plan: Plan = {
  ...{ k, size: 0.35, wall: -300 * k, corner: left - 330 },
  ...{ floor: -954, rail: -394, ceiling: 1126 },
  bookcase: { left: -760, right: 760, top: 560, foot: -560, front: 40 },
  board: { left, right: left + 1714, top: 200, foot, front },
  pens: { blue: left + 430, green: left + 978, black: left + 1280 },
  isDark,
}

const walnut = renderer.picture(await image('/walnut.webp'), 'wood')
renderer.materials = await makeMaterials(
  await fetchMaterials(),
  walnut,
  (one) => renderer.picture(one),
)
const { painters } = renderer
for (const { programs } of painters)
  for (const { program } of programs)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      for (const shader of gl.getAttachedShaders(program) ?? [])
        console.error(gl.getShaderInfoLog(shader))
for (const painter of painters) painter.arrange(plan)

const spots = new Map(lyingOn(plan).map((one) => [one.name, one]))
const spotOf = (name: Name | 'end'): Point => {
  if (name === 'end') return [plan.board.right - 24, plan.board.top - 40, front]
  const { x, z } = spots.get(name)!
  return [x, foot - 1, front + z]
}

/** Draws a part of what the reader sees, with so many dots for each pixel. */
function draw(
  { of, wide, high, size = 1, aside = 0, down, up = 0 }: Shot,
  dots: number,
  nudge = 0,
) {
  const { canvas } = renderer
  canvas.width = Math.round(wide * dots)
  canvas.height = Math.round(high * dots)
  const spot = spotOf(of)
  const eyes: Point = [
    spot[0] + aside / size,
    of === 'end' ? spot[1] : foot + (down ?? 300) / size,
    front + eye / size,
  ]
  const shift = eyesFor(folded(plan, 'board', eyes), eye)
  const at = folded(plan, 'board', spot).map((n, axis) => n + shift[axis])
  const aim = { turned: QUARTER, lens: 1, aside: 0, low: 0 }
  const seen = seenAt({ eye, width: 0, height: 0, ...aim }, at as Point)
  // Of all that they see, only the part around it is on the canvas.
  const screen = {
    ...{ ...aim, eye, width: wide, height: high },
    ...{ aside: seen.left + nudge, low: seen.top - up - nudge * 0.6 },
  }
  const camera = cameraOf(screen, SEES.room)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.clearColor(0, 0, 0, 1)
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
  const frame = { ...screen, camera } as Frame
  for (const painter of painters) painter.draw(frame, shift)
  return canvas
}

/** All of them one under the other, or where they flicker. */
const shots = sheets[params.get('sheet') ?? 'form']
const drawn = (shot: Shot) => {
  if (!params.has('steady')) return draw(shot, shot.dots)
  const { map, half, most, top } = steady(draw, shot)
  console.info([half, most, top].map((n) => n.toFixed(1)).join(' '))
  return map
}
const page = document.createElement('canvas')
const sizes = shots.map(({ wide, high, dots, larger = 1 }) => [
  wide * dots * larger,
  high * dots * larger,
])
page.width = Math.max(...sizes.map(([w]) => w))
page.height = sizes.reduce((sum, [, h]) => sum + h + 6, 0)
const pen = page.getContext('2d')!
let y = 0
shots.forEach((shot, i) => {
  const [w, h] = sizes[i]
  pen.imageSmoothingEnabled = false
  pen.drawImage(drawn(shot), 0, y, w, h)
  y += h + 6
})
document.body.append(page)
Object.assign(window, {
  test: { renderer, painters, plan, draw, page, sheets },
})
document.body.dataset.ready = ''
