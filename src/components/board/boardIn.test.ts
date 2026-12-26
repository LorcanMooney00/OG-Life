import { afterAll, expect, it, vi } from 'vitest'
import { boardIn } from './boardIn'

const renderer = vi.hoisted(() => ({ lacksBoard: false }))
vi.mock('../../scene/library', () => ({ readyLibrary: () => ({ renderer }) }))
vi.mock('./glide', () => ({
  placeOf: () => ({ spot: {}, scale: 1, pens: {} }),
  ...{ halt: vi.fn(), followMover: vi.fn() },
}))
vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '132px' }))
afterAll(() => void vi.unstubAllGlobals())

const stage = { querySelector: () => ({}) } as unknown as HTMLElement

it('hands the board to the scene, unless the device can not build it', () => {
  expect(boardIn(stage)?.stand()?.above).toBe(132)
  renderer.lacksBoard = true
  expect(boardIn(stage)).toBeNull()
})
