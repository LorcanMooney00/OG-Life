import { useEffect, useRef, useState } from 'react'

/**
 * What is said of a section while the section itself is out of sight. Each side
 * of the board has one, on its first section, or it would get crowded. Another one
 * is for what may be a long way down that side.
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
  // Not for a heading that is in sight itself, from the foot of this one up. Where
  // the board is moved to, up or sideways, makes no difference.
  useEffect(() => {
    if (to !== 'up') return
    const { nextElementSibling, firstElementChild } = flag.current!
    const foot = parseFloat(getComputedStyle(firstElementChild!).bottom)
    const seen = new IntersectionObserver(
      (entries) => setThere(entries.at(-1)!.intersectionRatio > 0.8),
      {
        threshold: 0.81,
        root: flag.current!.closest('.board'),
        rootMargin: `99999px 9999px ${-foot}px`,
      },
    )
    seen.observe(nextElementSibling!.querySelector('h2')!)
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
