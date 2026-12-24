import { Icon } from './Design'

/** A book's name on Overview, with a word on what is in it. It opens the book. */
export function Chapter({
  title,
  meta,
  open,
}: {
  title: string
  meta: string
  open: () => void
}) {
  return (
    <h2>
      <button className="chapter" onClick={open}>
        <span className="underlined">{title}</span>
        <small>{meta}</small>
        <Icon name="next" size={16} />
      </button>
    </h2>
  )
}
