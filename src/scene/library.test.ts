import { afterAll, beforeEach, expect, it, vi } from 'vitest'

const starts = vi.hoisted(() => vi.fn())
vi.mock('./renderer', () => ({
  Renderer: class {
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
    dress() {}
    dressAlbum() {}
  },
}))
vi.mock('./image')
vi.mock('./room/materials')

vi.stubGlobal('document', { hidden: true, fonts: { load: async () => [] } })
vi.stubGlobal('matchMedia', () => ({ matches: false }))
afterAll(() => void vi.unstubAllGlobals())

let prepareLibrary: typeof import('./library').prepareLibrary
beforeEach(async () => {
  starts.mockReset()
  vi.resetModules()
  prepareLibrary = (await import('./library')).prepareLibrary
})

it('starts the renderer once there was time for what there is to see', async () => {
  let seen = () => {}
  const made = prepareLibrary(new Promise((done) => (seen = done)))
  await new Promise((done) => setTimeout(done, 20))
  expect(starts).not.toHaveBeenCalled()
  seen()
  expect(await made).not.toBeNull()
  expect(starts).toHaveBeenCalledOnce()
})

it('lets nobody wait who has nothing of that', async () => {
  void prepareLibrary(new Promise(() => {}))
  expect(await prepareLibrary()).not.toBeNull()
  expect(starts).toHaveBeenCalledOnce()
})
