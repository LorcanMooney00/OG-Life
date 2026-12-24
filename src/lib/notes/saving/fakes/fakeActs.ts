import { expect } from 'vitest'
import type { FakeServer } from './fakeServer'

type Act = {
  by: string
  what: 'writes' | 'tears out' | 'puts back' | 'front'
  front?: boolean
}

/**
 * For tests: who did what to each page of a story, in order. What two people want can
 * depend on who was first, but often only one of them had a say in it. Then it has to
 * be so at the end.
 */
export function createActs() {
  const acts = new Map<string, Act[]>()
  const unsure = new Set<string>()

  return {
    add(id: string, act: Act) {
      acts.set(id, [...(acts.get(id) ?? []), act])
    },
    /** For one that something is still on its way for from an app that was closed. */
    leaveOut: (id: string) => void unsure.add(id),

    check(server: FakeServer) {
      for (const [id, all] of acts) {
        if (unsure.has(id)) continue
        const by = (what: Act['what']) => all.filter((act) => act.what === what)
        const isOnly = (some: Act[], who?: string) =>
          some.every((act) => act.by === who)
        const page = server.page(id)

        const moves = all.filter(({ what }) => /tears|puts/.test(what))
        const last = moves.at(-1)
        const isIn = !last || last.what === 'puts back'
        // Words that the other person writes on a page keep it in the book.
        if (isOnly(moves, last?.by) && (isIn || isOnly(by('writes'), last.by)))
          expect(!!page, id + ' is in the book').toBe(isIn)

        const [front] = by('front').slice(-1)
        if (page && front && !moves.length && isOnly(by('front'), front.by))
          expect(page.front, id + ' is at the front').toBe(front.front)
      }
    },
  }
}
