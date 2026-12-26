import { afterAll, beforeEach, expect, it, vi } from 'vitest'

const starts = vi.hoisted(() => vi.fn())
vi.mock('./renderer', () => ({
  Renderer: class {
    canvas = new EventTarget()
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
    constructor(_: unknown, renderer: unknown) {
      this.renderer = renderer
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
