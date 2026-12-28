import { afterEach, expect, it, vi } from 'vitest'

// The app has no types for Node.
const { readFileSync } = await import('node:fs' as string)
const css: string = readFileSync('src/books/board/room.css', 'utf8')
const on = async (userAgent: string) => {
  vi.resetModules()
  vi.stubGlobal('navigator', { userAgent })
  return import('./rich')
}
afterEach(() => vi.unstubAllGlobals())

it('leaves all colours alone on an iPhone and a Mac', async () => {
  for (const device of ['iPhone; CPU iPhone OS 26_2', 'Macintosh; Intel Mac']) {
    const { isRich, rich } = await on(`Mozilla/5.0 (${device}) Safari/604.1`)
    expect(isRich).toBe(false)
    expect(rich).toContain('{ return c; }')
  }
})

it('has the wall behind the page as rich as the one in the room', async () => {
  const { isRich, LIFT, STRONGER } = await on(
    'Mozilla/5.0 (Linux; Android 10; K)',
  )
  expect(isRich).toBe(true)
  const paints = [...css.matchAll(/--paint: #(\w{6})/g)].map(([, hex]) =>
    [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255),
  )
  expect(paints).toHaveLength(4)
  for (const i of [0, 1]) {
    const lifted = paints[i].map((c) => c + LIFT * c * (1 - c))
    const [r, g, b] = lifted
    const grey = 0.213 * r + 0.715 * g + 0.072 * b
    lifted.forEach((c, j) =>
      expect(paints[i + 2][j]).toBeCloseTo(grey + (c - grey) * STRONGER, 2),
    )
  }
})
