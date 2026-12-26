import type { Renderer } from '../../../src/scene/renderer'
import type { Plan } from '../../../src/scene/room/plan'

/**
 * What each surface of the room costs the graphics chip, by itself: milliseconds for one
 * picture, how much of the screen it covers, and what it would be for a whole screen.
 * Each is drawn many times over itself, half through, as the chip would leave out
 * whatever is hidden by the next one.
 */
export function price(renderer: Renderer, show: () => void, times = 60) {
  const { gl } = renderer.stage
  const names = renderer.painters.map((painter) => painter.constructor.name)
  const drawn: (() => void)[] = []
  renderer.painters.forEach((painter, i) => {
    const { draw } = Object.getPrototypeOf(painter) as typeof painter
    painter.draw = (frame, shift) => {
      drawn[i] = () => draw.call(painter, frame, shift)
      draw.call(painter, frame, shift)
    }
  })
  show()
  const { width, height } = renderer.canvas
  const dot = new Uint8Array(4)
  const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot)
  const clear = () => {
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
  }
  const costs = drawn.map((again, i) => {
    clear()
    again()
    const all = new Uint8Array(width * height * 4)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, all)
    let covered = 0
    for (let k = 3; k < all.length; k += 4) covered += all[k] ? 1 : 0
    gl.enable(gl.BLEND)
    gl.blendColor(0, 0, 0, 0.5)
    gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA)
    gl.depthFunc(gl.ALWAYS)
    const took = (count: number) => {
      const runs = Array.from({ length: 7 }, () => {
        clear()
        wait()
        const began = performance.now()
        for (let n = 0; n < count; n++) again()
        wait()
        return performance.now() - began
      })
      return Math.min(...runs)
    }
    const each = (took(times) - took(4)) / (times - 4)
    gl.disable(gl.BLEND)
    gl.depthFunc(gl.LEQUAL)
    const part = covered / (width * height)
    return {
      name: names[i],
      ms: each,
      part,
      whole: each / Math.max(part, 0.01),
    }
  })
  for (const painter of renderer.painters)
    delete (painter as { draw?: unknown }).draw
  return costs
}

/** Puts one of the surfaces there with some words of its shader changed, as [what, by
 * what], to see how much each of its parts costs. Without any it is as it was. */
export function changed(
  renderer: Renderer,
  plan: Plan,
  name: string,
  words: [string, string][],
) {
  const { stage, painters } = renderer
  const i = painters.findIndex((painter) => painter.constructor.name === name)
  const { program } = stage
  stage.program = (vertex, fragment) =>
    program(
      ...([vertex, fragment].map((text) =>
        words.reduce((all, [from, to]) => all.replaceAll(from, to), text),
      ) as [string, string]),
    )
  const Kind = painters[i].constructor as new (
    of: Renderer,
  ) => (typeof painters)[0]
  painters[i] = new Kind(renderer)
  stage.program = program
  painters[i].arrange(plan)
}
