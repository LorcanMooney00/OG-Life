import type { ReactNode } from 'react'

/** A name in the margin, and what stands beside it. */
export function Aisle({
  name,
  heading: Heading = 'h2',
  className = '',
  closing,
  children,
}: {
  name: string
  /** One step below the heading it stands under. */
  heading?: 'h2' | 'h3'
  className?: string
  /** All that was in it is crossed out, and it goes with the last of it. */
  closing?: boolean
  children: ReactNode
}) {
  return (
    <section
      className={('aisle ' + className).trim()}
      data-closing={closing || undefined}
    >
      <Heading>{name}</Heading>
      {children}
    </section>
  )
}
