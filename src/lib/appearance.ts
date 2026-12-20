export type Appearance = 'system' | 'light' | 'dark'
const key = 'og-life:appearance'
const system = window.matchMedia('(prefers-color-scheme: dark)')

export function getAppearance(): Appearance {
  try {
    const saved = localStorage.getItem(key)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    /* Storage may be disabled in a private browser. */
  }
  return 'system'
}

function apply(mode: Appearance) {
  const dark = mode === 'system' ? system.matches : mode === 'dark'
  document.documentElement.dataset.appearance = dark ? 'dark' : 'light'
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? '#101514' : '#f5f6f5')
}

export function setAppearance(mode: Appearance) {
  apply(mode)
  try {
    localStorage.setItem(key, mode)
  } catch {
    /* Keep this session usable. */
  }
}

export function initAppearance() {
  const update = () => apply(getAppearance())
  update()
  system.addEventListener('change', update)
  window.addEventListener('storage', (e) => {
    if (e.key === key || e.key === null) update()
  })
}
