import { expect, it, vi } from 'vitest'
import type { Program } from './program'
import { built, leaveOut } from './ready'

/** Graphics that can build all of them but those. */
const without = (...bad: Program[]) =>
  ({
    LINK_STATUS: 1,
    getExtension: () => null,
    fenceSync: () => null,
    getProgramParameter: (program: WebGLProgram) =>
      !bad.some((one) => one.program === program),
    getAttachedShaders: () => [],
    getProgramInfoLog: () => 'No such colour.',
  }) as unknown as WebGL2RenderingContext
const program = () => ({ program: {}, at: vi.fn() }) as unknown as Program

it('has no books without one of the shaders that they need', async () => {
  const [good, bad] = [program(), program()]
  await expect(built(without(bad), [good, bad])).rejects.toThrow(
    'No such colour.',
  )
  await expect(built(without(), [good, bad])).resolves.toBeUndefined()
})
it('only leaves out of the room what this device can not build', async () => {
  const said = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const [good, bad] = [program(), program()]
  await leaveOut(without(bad), [good, bad])
  expect([good.isLeftOut, bad.isLeftOut]).toEqual([false, true])
  expect(said).toHaveBeenCalledOnce()
})
it('knows that one is missing when the device gives no reason', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const bad = program()
  const gl = without(bad)
  gl.getProgramInfoLog = () => ''
  await expect(built(gl, [bad])).rejects.toThrow()
  await leaveOut(gl, [bad])
  expect(bad.isLeftOut).toBe(true)
})
it('leaves the page alone until all is built where it can not ask', async () => {
  let isOver = false
  const gl = Object.assign(without(), {
    ...{ UNSIGNALED: 0, SYNC_STATUS: 2, fenceSync: () => ({}) },
    ...{ flush: vi.fn(), deleteSync: vi.fn() },
    getSyncParameter: () => Number(isOver),
  })
  const asked = vi.spyOn(gl, 'getProgramParameter')
  const all = built(gl, [program()])
  await new Promise((done) => setTimeout(done, 20))
  expect(asked).not.toHaveBeenCalled()
  isOver = true
  await all
  expect(asked).toHaveBeenCalledOnce()
})
