import { afterAll, beforeEach, expect, it, vi } from 'vitest'

const [starts, looks] = vi.hoisted(() => [vi.fn(), vi.fn()])
vi.mock('./renderer', () => ({
  Renderer: class {
    canvas = Object.assign(new EventTarget(), { remove() {} })
    lost = false
    constructor() {
      starts()
    }
    async furnish() {}
    async canCarve() {}
    async ready() {}
    picture() {}
  },
}))
vi.mock('./scene', () => ({
  Library: class {
    renderer: unknown
    constructor(...[, renderer, , , gaze]: unknown[]) {
      this.renderer = renderer
      looks(gaze)
    }
    dress() {}
    dressAlbum() {}
  },
}))
vi.mock('./image')
vi.mock('./room/materials')

const page = Object.assign(new EventTarget(), {
  hidden: true,
  fonts: { load: async () => [] },
})
vi.stubGlobal('document', page)
vi.stubGlobal('matchMedia', () => ({ matches: false }))
afterAll(() => void vi.unstubAllGlobals())
const aMoment = () => new Promise((done) => setTimeout(done, 20))

let library: typeof import('./library')
beforeEach(async () => {
  starts.mockReset()
  looks.mockReset()
  vi.resetModules()
  library = await import('./library')
})

it('has time for what there is to see before anything starts', async () => {
  let seen = () => {}
  const show = vi.fn(() => () => {})
  library.showOnCanvas(show, () => new Promise((done) => (seen = done)))
  await aMoment()
  expect(starts).not.toHaveBeenCalled()
  seen()
  await aMoment()
  expect(show).toHaveBeenCalledOnce()
})

it('lets nobody wait who has nothing of that', async () => {
  library.showOnCanvas(vi.fn(), () => new Promise(() => {}))
  expect(await library.prepareLibrary()).not.toBeNull()
  expect(starts).toHaveBeenCalledOnce()
})

it('draws in the end what could not be drawn when it was asked for', async () => {
  const { image } = await import('./image')
  vi.mocked(image).mockRejectedValueOnce(new DOMException('A bad line'))
  vi.spyOn(console, 'warn').mockReturnValueOnce()
  const show = vi.fn(() => () => {})
  const end = library.showOnCanvas(show)
  await aMoment()
  expect(show).not.toHaveBeenCalled()
  await library.prepareLibrary()
  await aMoment()
  expect(show).toHaveBeenCalledOnce()
  end()
})

it('knows where the reader was looking once the graphics are back', async () => {
  const { renderer } = (await library.prepareLibrary())!
  Object.assign(renderer, { lost: true })
  await library.prepareLibrary()
  expect(starts).toHaveBeenCalledTimes(2)
  const [[before], [after]] = looks.mock.calls
  expect(before).toMatchObject({ at: [0, 0], size: 1 })
  expect(after).toBe(before)
})
