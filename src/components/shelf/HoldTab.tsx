import type { ComponentProps, CSSProperties } from 'react'

/** The tab at the foot, which is that of the page or that of the shelf over it. */
export function HoldTab({
  label,
  hint,
  cloth,
  ...button
}: {
  label: string
  /** What a tap on it does. */
  hint: string
  /** The colour of the book that it is about. */
  cloth: string
} & ComponentProps<'button'>) {
  return (
    <button
      className="hold-notch"
      style={{ '--binding': cloth } as CSSProperties}
      {...button}
    >
      <i />
      <span>{label}</span>
      <small>{hint}</small>
    </button>
  )
}
