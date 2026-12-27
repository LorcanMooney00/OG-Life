import { vi } from 'vitest'

/** For tests: a browser's storage, and as much of the page as what uses it listens to. */
export function fakeStorage() {
  const rows: Record<string, string> = {}
  let room = Infinity
  let beforeWriting = () => {}
  const has = (key: string) => Object.hasOwn(rows, key)
  const ways = {
    getItem: (key: string) => (has(key) ? rows[key] : null),
    setItem(key: string, value: string) {
      beforeWriting()
      const others = Object.entries(rows).filter(([other]) => other !== key)
      if (others.flat().join('').length + key.length + value.length > room)
        throw new Error('QuotaExceededError')
      rows[key] = value
    },
    removeItem(key: string) {
      beforeWriting()
      delete rows[key]
    },
    key: (i: number) => Object.keys(rows)[i] ?? null,
  }
  for (const [name, value] of Object.entries(ways))
    Object.defineProperty(rows, name, { value })
  Object.defineProperty(rows, 'length', {
    get: () => Object.keys(rows).length,
  })
  const page = { addEventListener: () => {}, setTimeout, clearTimeout }
  vi.stubGlobal('localStorage', rows)
  vi.stubGlobal('window', page)
  vi.stubGlobal('document', { ...page, hidden: false })
  return {
    rows,
    /** From now on it holds no more than this many letters. */
    fillUp: (left = 0) =>
      (room = Object.entries(rows).flat().join('').length + left),
    makeRoom: () => (room = Infinity),
    /** Called before anything is written or erased, and can stop it. */
    watch: (step: () => void) => (beforeWriting = step),
  }
}
