import { memo } from 'react'
import { isLong, noted } from '../../lib/shopping/amount'
import type { ShoppingItem } from '../../types'
import { Icon } from '../Design'
import { IconPencil } from './ShoppingIcons'

/** Which of three hand-drawn boxes it gets. It keeps it when rows move. */
const penOf = (id: string) => id.charCodeAt(id.length - 1) % 3

type Props = {
  thing: ShoppingItem
  /** The list is closing up over it. */
  closing?: boolean
  /** The other person has only just written it. */
  isNew?: boolean
  onTap: (thing: ShoppingItem) => void
  onOpen: (id: string) => void
}

/**
 * Something to get. The whole line crosses it out, and the end of the line says
 * how many and opens its slip. Only drawn again when something in it changes,
 * or a long list would keep up with neither the pen nor the thumb.
 */
export const Thing = memo(function Thing({
  thing,
  closing,
  isNew,
  onTap,
  onOpen,
}: Props) {
  const { id, name, quantity, purchased } = thing
  const note = noted(quantity)
  const under = isLong(note)
  const news = isNew && 'just added'
  return (
    <li
      className="thing"
      data-id={id}
      data-pen={penOf(id)}
      data-closing={closing || undefined}
    >
      <div>
        <button
          type="button"
          className="thing-word"
          role="checkbox"
          aria-checked={purchased}
          aria-label={[name, note, news].filter(Boolean).join(', ')}
          onClick={() => onTap(thing)}
        >
          <span className="thing-box">
            {purchased && <Icon name="check" size={14} />}
          </span>
          <span>
            <b className={purchased ? 'struck' : undefined}>{name}</b>
            {under && <small>{note}</small>}
            {news && <small className="thing-news">{news}</small>}
          </span>
        </button>
        <button
          type="button"
          className="thing-more"
          aria-label={'Change ' + name}
          onClick={() => onOpen(id)}
        >
          {note && !under ? note : <IconPencil />}
        </button>
      </div>
    </li>
  )
})
