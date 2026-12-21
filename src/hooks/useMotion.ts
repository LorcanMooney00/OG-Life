import { useLayoutEffect, useRef } from 'react'

const reduced = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches
const ease = 'cubic-bezier(.2,.8,.2,1)'

// Keep the actual controls mounted and focused. Only the marker underneath moves.
export function useSlidingPill<T extends HTMLElement>(
  selection: string | boolean,
) {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const group = ref.current
    if (!group) return
    const active = group.querySelector<HTMLElement>(
      ':scope > [aria-current="page"], :scope > [aria-pressed="true"]',
    )
    if (!active) {
      delete group.dataset.pill
      return
    }
    const position = () => {
      const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = active
      group.style.setProperty('--pill-x', offsetLeft + 'px')
      group.style.setProperty('--pill-y', offsetTop + 'px')
      group.style.setProperty('--pill-width', offsetWidth + 'px')
      group.style.setProperty('--pill-height', offsetHeight + 'px')
      group.dataset.pill = 'true'
    }
    position()
    const observer = new ResizeObserver(position)
    for (const child of group.children) observer.observe(child)
    return () => observer.disconnect()
  }, [selection])
  return ref
}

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
    if (!root.current || reduced()) return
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
      if (Math.abs(delta) > 1) shifts.push({ row, delta })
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
