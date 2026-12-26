import { expect, test } from 'vitest'
import { FILES } from './materials'

test('every picture of the room is there', () => {
  // The scene is not shown at all when one of them is missing.
  const there = Object.keys(import.meta.glob('/public/room/*.webp'))
  expect(there.sort()).toEqual(
    FILES.map((name) => `/public/room/${name}.webp`).sort(),
  )
})
