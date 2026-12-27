import { afterEach, expect, it, vi } from 'vitest'

// The app has no types for Node.
const { readFileSync } = await import('node:fs' as string)
const page: string = readFileSync(
  new URL('../../index.html', import.meta.url),
  'utf8',
)
const [, script] = /<script>([^]*?)<\/script>/.exec(page)!

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

/** A browser of somebody whose device is dark, or isn't, with that kept from before. */
function browser(isDark: boolean, getItem: () => string | null) {
  const dataset: { appearance?: string } = {}
  const root = { documentElement: { dataset }, querySelector: () => null }
  vi.stubGlobal('window', {
    matchMedia: () => ({ matches: isDark, addEventListener: () => {} }),
    addEventListener: () => {},
  })
  vi.stubGlobal('matchMedia', () => ({ matches: isDark }))
  vi.stubGlobal('document', root)
  vi.stubGlobal('localStorage', { getItem })
  vi.stubGlobal('addEventListener', () => {})
  return dataset
}

it.each(
  [true, false].flatMap((isDark) =>
    ['dark', 'light', 'system', null, 'blocked'].map(
      (kept) => [isDark, kept] as const,
    ),
  ),
)(
  'has the first picture as light or dark as the app: device %s, kept %s',
  async (isDark, kept) => {
    const dataset = browser(isDark, () => {
      if (kept === 'blocked') throw new Error('No storage in here')
      return kept
    })
    new Function(script)()
    const first = dataset.appearance
    expect(first).toMatch(/^(dark|light)$/)
    delete dataset.appearance
    const { initAppearance } = await import('./appearance')
    initAppearance()
    expect(dataset.appearance).toBe(first)
  },
)
