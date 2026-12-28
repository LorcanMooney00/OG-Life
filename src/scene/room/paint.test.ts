import { expect, it, vi } from 'vitest'
import type { Frame } from '../stage'
import type { Program } from '../program'
import type { Renderer } from '../renderer'
import { paintWith } from './paint'
import { SOME_ROOM } from './plan'

/** Stands in for the graphics, which have no picture here. */
const gl = new Proxy({}, { get: () => () => {} }) as WebGL2RenderingContext

it('tells each shader about the room once, and again when that has changed', () => {
  const renderer = {
    stage: { gl, canvas: { height: 800 }, texture: () => {} },
    materials: { day: {}, evening: {} },
  } as unknown as Renderer
  const shader = () => ({ program: {}, at: () => null }) as Program
  const [wall, floor] = [shader(), shader()]
  const tell = vi.fn()
  const paint = (program: Program, plan = SOME_ROOM) => {
    const frame = { eye: 2000, height: 800 } as Frame
    paintWith(renderer, program, { frame, shift: [0, 0, 0], plan }, tell)
    return tell.mock.calls.length
  }
  expect([paint(wall), paint(wall)]).toEqual([1, 1])
  expect(paint(floor)).toBe(2)
  const evening = { ...SOME_ROOM, isDark: !SOME_ROOM.isDark }
  expect([paint(wall, evening), paint(wall, evening)]).toEqual([3, 3])
})

it('draws nothing with a shader that this device could not build', () => {
  const shapes = vi.fn()
  const renderer = { stage: { gl, shapes } } as unknown as Renderer
  const shader = { program: {}, at: vi.fn(), isLeftOut: true } as Program
  const { draw, made } = paintWith(
    renderer,
    shader,
    { frame: {} as Frame, shift: [0, 0, 0], plan: SOME_ROOM },
    vi.fn(),
  )
  made('oak')
  draw('floor')
  expect(shapes).not.toHaveBeenCalled()
  expect(shader.at).not.toHaveBeenCalled()
})
