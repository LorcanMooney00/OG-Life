import '../../../src/styles/fonts.css'
import type { Point } from '../../../src/scene/geometry'
import { image } from '../../../src/scene/image'
import { Renderer, type Frame } from '../../../src/scene/renderer'
import {
  fetchMaterials,
  makeMaterials,
} from '../../../src/scene/room/materials'
import type { Painter, Plan } from '../../../src/scene/room/plan'
import { lyingOn, type Name } from '../../../src/scene/whiteboard/lying'
import { Pens } from '../../../src/scene/whiteboard/pens'
import { sheets, type Shot } from './shots'
import { StandIn } from './standIn'
import { steady } from './steady'

// The pens on their own, on a stand-in for the ledge, as the reader sees them: from
// close, enlarged to look at their form, and from afar. In the address: `dark`, `phone`,
// `steady` for where it flickers while it glides by, `joined` for all of the room in
// place of the stand-in, and `sheet`, which is one of those in `shots`.

const params = new URLSearchParams(location.search)
const isDark = params.has('dark')
document.documentElement.dataset.appearance = isDark ? 'dark' : 'light'
await document.fonts.load('700 20px "Source Sans 3"')

/** The screen that the reader has. */
const [WIDE, HIGH] = params.has('phone') ? [390, 844] : [1280, 800]
const renderer = new Renderer(params.has('phone'))
const { gl } = renderer.stage
renderer.resize(WIDE, HIGH)
const { eye } = renderer

const k = 1
const front = -270 * k
const [left, foot] = [1010, -262]
export const plan: Plan = {
  ...{ k, wall: -300 * k, floor: -960, rail: -400 },
  bookcase: { left: -760, right: 760, top: 560, foot: -560, front: 40 },
  board: { left, right: left + 1714, top: 200, foot, front },
  pens: { blue: left + 430, green: left + 978, black: left + 1280 },
  isDark,
}

const walnut = renderer.picture(await image('/walnut.webp'), 'wood')
renderer.materials = makeMaterials(await fetchMaterials(), walnut, (one) =>
  renderer.picture(one),
)
const pens = renderer.painters.find((one) => one instanceof Pens)!
const painters: Painter[] = params.has('joined')
  ? renderer.painters
  : [pens, new StandIn(renderer)]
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
  const shift: Point = [
    -(spot[0] + aside / size),
    of === 'end' ? -spot[1] : -(foot + (down ?? 300) / size),
    eye - front - eye / size,
  ]
  const at = spot.map((n, axis) => n + shift[axis])
  const near = eye / (eye - at[2])
  const middle = [at[0] * near + nudge, at[1] * near + up + nudge * 0.6]
  const camera = renderer.camera()
  for (const [row, long, part] of [
    [0, WIDE, wide],
    [1, HIGH, high],
  ])
    for (let i = 0; i < 16; i += 4)
      camera[i + row] =
        (long / part) *
        (camera[i + row] - ((2 * middle[row]) / long) * camera[i + 3])
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.clearColor(0, 0, 0, 1)
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
  const frame = { camera, eye, width: wide, height: high } as Frame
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
