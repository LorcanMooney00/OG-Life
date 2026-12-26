import { expect, test } from 'vitest'

const files = import.meta.glob<string>(['./**/*.ts', '!./**/*.test.ts'], {
  ...{ query: '?raw', import: 'default', eager: true },
})

test('every soft step in a shader goes upwards, as no other is the same on all chips', () => {
  const steps = Object.values(files).flatMap((file) => [
    ...file.matchAll(/smoothstep\((-?[\d.]+), ?(-?[\d.]+),/g),
  ])
  expect(steps.length).toBeGreaterThan(50)
  const others = steps.filter(([, from, to]) => +from >= +to)
  expect(others.map(([step]) => step)).toEqual([])
})
