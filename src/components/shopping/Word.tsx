import type { ComponentProps } from 'react'

/** A word to tap, as it is written, and how many in print after it. */
export function Word({
  name,
  note,
  struck,
  ...button
}: {
  name: string
  note?: string
  struck?: boolean
} & ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className="shop-word"
      aria-label={note ? name + ', ' + note : undefined}
      {...button}
    >
      <span>
        {struck ? <b className="struck">{name}</b> : name}
        {note && <small>{note}</small>}
      </span>
    </button>
  )
}
