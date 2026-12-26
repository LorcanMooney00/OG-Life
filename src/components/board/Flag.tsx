import { useEffect, useRef, useState } from 'react'

/**
 * What is said of a section while the section itself is out of sight. Each side
 * of the board has one, on its first section, or it would get crowded.
 */
export function Flag({
  to,
  isNews,
  children,
}: {
  /** Which side of its section it is on. `up` is over one that is further down. */
  to: 'left' | 'right' | 'up'
  /** Someone else wrote it, so that is what its side says. */
  isNews?: boolean
  children: string
}) {
  const flag = useRef<HTMLSpanElement>(null)
  const [there, setThere] = useState(true)
  // Not for a heading that is in sight itself, as high up as this ends.
  useEffect(() => {
    if (to !== 'up') return
    const { nextElementSibling, firstElementChild } = flag.current!
    const tray = parseFloat(getComputedStyle(firstElementChild!).bottom)
    const seen = new IntersectionObserver(
      ([{ boundingClientRect, rootBounds }]) =>
        setThere(boundingClientRect.bottom <= rootBounds!.bottom + 1),
      {
        root: flag.current!.closest('.board'),
        rootMargin: `0px 0px ${-tray}px`,
        threshold: [0, 0.98],
      },
    )
    seen.observe(nextElementSibling!.firstElementChild!)
    return () => seen.disconnect()
  }, [to])
  return (
    <span
      ref={flag}
      className="board-flag"
      data-to={to}
      data-news={isNews || undefined}
      data-there={there || undefined}
      aria-hidden="true"
    >
      <span>{children}</span>
    </span>
  )
}
