import { useLayoutEffect, useRef } from 'react'
import { seenAs } from '../components/board/glide'
import { staysStill } from '../components/board/sharpen'

const reduced = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches
const ease = 'cubic-bezier(.2,.8,.2,1)'

// Animate a new period in place, without remounting inputs or delaying navigation.
export function useSlide<T extends HTMLElement>(
  position: number,
  distance = 24,
) {
  const ref = useRef<T>(null)
  const previous = useRef(position)
  useLayoutEffect(() => {
    const direction = Math.sign(position - previous.current)
    previous.current = position
    if (!direction || !ref.current || reduced()) return
    const motion = ref.current.animate(
      [
        {
          translate: direction * distance + 'px 0',
          opacity: 0.38,
        },
        {
          translate: '0 0',
          opacity: 1,
        },
      ],
      { duration: 240, easing: ease },
    )
    return () => motion.cancel()
  }, [position, distance])
  return ref
}

// Capture only a local list edit. Never hold a write or an undo for an animation.
export function useShoppingMotion(items: readonly unknown[]) {
  const root = useRef<HTMLElement>(null)
  const before = useRef<Map<HTMLElement, number> | null>(null)
  function capture() {
    if (!root.current || reduced() || staysStill(root.current)) return
    const positions = new Map<HTMLElement, number>()
    for (const row of root.current.querySelectorAll<HTMLElement>(
      '[data-shop-row]',
    )) {
      const { top, bottom } = row.getBoundingClientRect()
      if (bottom >= -100 && top < window.innerHeight + 100)
        positions.set(row, top)
    }
    // A second fast checkoff starts from the current visual positions.
    for (const row of positions.keys()) {
      for (const animation of row.getAnimations()) {
        if (animation.id === 'shop-shift') animation.cancel()
      }
    }
    before.current = positions
  }
  useLayoutEffect(() => {
    const positions = before.current
    before.current = null
    if (!positions || reduced()) return
    const shifts = []
    for (const [row, top] of positions) {
      if (!row.isConnected) continue
      const delta = top - row.getBoundingClientRect().top
      // It moves over the board, which may be larger or smaller than it is laid out.
      if (Math.abs(delta) > 1) shifts.push({ row, delta: delta / seenAs(row) })
    }
    for (const { row, delta } of shifts) {
      row.animate([{ translate: '0 ' + delta + 'px' }, { translate: '0 0' }], {
        id: 'shop-shift',
        duration: 245,
        easing: ease,
      })
    }
  }, [items])
  return { root, capture }
}
