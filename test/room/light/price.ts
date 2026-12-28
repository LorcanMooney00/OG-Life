import type { Point } from '../../../src/scene/geometry'
import type { Frame } from '../../../src/scene/stage'
import type { Renderer } from '../../../src/scene/renderer'
import type { Painter, Plan } from '../../../src/scene/room/plan'

type Words = [from: string, to: string][]
type Draw = () => void

/**
 * How long the graphics chip takes for each of these, in milliseconds. Each is drawn many
 * times over itself, half through, as the chip would leave out whatever is hidden by the
 * next one. They take turns for a number of rounds, and the best of each one counts, as
 * something else on the computer may slow down any of them.
 */
function timed({ stage }: Renderer, draws: Draw[], rounds: number) {
  const { gl } = stage
  const dot = new Uint8Array(4)
  const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot)
  gl.enable(gl.BLEND)
  gl.blendColor(0, 0, 0, 0.5)
  gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA)
  gl.depthFunc(gl.ALWAYS)
  const took = (draw: Draw, times: number) => {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    wait()
    const began = performance.now()
    for (let n = 0; n < times; n++) draw()
    wait()
    return performance.now() - began
  }
  const best = draws.map(() => [Infinity, Infinity])
  for (let round = 0; round < rounds; round++)
    draws.forEach((draw, i) => {
      best[i][0] = Math.min(best[i][0], took(draw, 44))
      best[i][1] = Math.min(best[i][1], took(draw, 4))
    })
  gl.disable(gl.BLEND)
  gl.depthFunc(gl.LEQUAL)
  return best.map(([many, few]) => (many - few) / 40)
}

/** What each surface of the room is drawn with in the picture that `show` makes. */
function drawing(renderer: Renderer, show: Draw) {
  const seen: [Frame, Point][] = []
  renderer.painters.forEach((painter, i) => {
    const { draw } = Object.getPrototypeOf(painter) as Painter
    painter.draw = (frame, shift) => {
      seen[i] = [frame, shift]
      draw.call(painter, frame, shift)
    }
  })
  show()
  for (const painter of renderer.painters)
    delete (painter as { draw?: unknown }).draw
  return seen
}

/** How much of the picture that covers. */
function covered({ stage, canvas }: Renderer, draw: Draw) {
  const { gl } = stage
  const { width, height } = canvas
  gl.clearColor(0, 0, 0, 0)
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
  draw()
  const all = new Uint8Array(width * height * 4)
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, all)
  let count = 0
  for (let i = 3; i < all.length; i += 4) count += all[i] ? 1 : 0
  return count / (width * height)
}

/** What each surface of the room costs in that picture, and how much of it it covers. */
export function price(renderer: Renderer, show: Draw, rounds = 6) {
  const seen = drawing(renderer, show)
  const draws = renderer.painters.map(
    (painter, i) => () => painter.draw(...seen[i]),
  )
  const parts = draws.map((draw) => covered(renderer, draw))
  return timed(renderer, draws, rounds).map((ms, i) => ({
    ...{ name: renderer.painters[i].constructor.name, ms, part: parts[i] },
  }))
}

/** What one of them costs there with some words of its shader changed, to see how much
 * each of its parts takes. */
export function race(
  renderer: Renderer,
  { plan, show, rounds = 10 }: { plan: Plan; show: Draw; rounds?: number },
  name: string,
  trials: Record<string, Words>,
) {
  const { stage, painters } = renderer
  const i = painters.findIndex((painter) => painter.constructor.name === name)
  const seen = drawing(renderer, show)[i]
  const { program } = stage
  const Kind = painters[i].constructor as new (of: Renderer) => Painter
  const made = Object.values(trials).map((words) => {
    const changed = (text: string) =>
      words.reduce((all, [from, to]) => {
        if (!all.includes(from) && !text.includes('ALONG(camera'))
          throw new Error(`There is no "${from}" in ${name}`)
        return all.replaceAll(from, to)
      }, text)
    stage.program = (vertex, fragment) =>
      program(changed(vertex), changed(fragment))
    const painter = new Kind(renderer)
    painter.arrange(plan)
    return painter
  })
  stage.program = program
  const draws = made.map((painter) => () => painter.draw(...seen))
  const costs = timed(renderer, draws, rounds)
  return Object.keys(trials).map((title, k) => ({ title, ms: costs[k] }))
}
