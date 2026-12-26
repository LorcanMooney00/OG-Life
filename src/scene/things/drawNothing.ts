import { vi } from 'vitest'

/** For tests, which have no canvas: takes all that is drawn and shows nothing of it. */
export function drawNothing() {
  const pen: object = new Proxy(function () {}, {
    get: (_, name) => (name === Symbol.toPrimitive ? () => 0 : pen),
    set: () => true,
    apply: () => pen,
    construct: () => pen,
  })
  const canvas = { getContext: () => pen }
  vi.stubGlobal('document', { createElement: () => canvas })
  vi.stubGlobal('Path2D', pen)
}
