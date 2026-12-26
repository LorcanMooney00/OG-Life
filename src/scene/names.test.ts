import { expect, test } from 'vitest'

const files = import.meta.glob<string>(['./**/*.ts', '!./**/*.test.ts'], {
  ...{ query: '?raw', import: 'default', eager: true },
})
/** What is declared like that in any of the shaders, one name or more in a line. */
const named = (declared: RegExp) =>
  Object.values(files).flatMap((file) =>
    [...file.matchAll(declared)].flatMap(([, names]) =>
      names.split(',').map((name) => name.replace(/\[.*/, '').trim()),
    ),
  )

test('no shader is told anything by the name of what each corner brings along', () => {
  const corners = named(/layout\(location ?= ?\d\) in \w+ ([^;]+);/g)
  const told = named(/uniform (?:highp |mediump |lowp )?\w+ ([^;]+);/g)
  expect(corners).toContain('position')
  expect(told).toContain('viewer')
  // Some Android phones refuse to link it then, and draw nothing at all.
  expect(told.filter((name) => corners.includes(name))).toEqual([])
})
