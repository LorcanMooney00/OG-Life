import type { ShoppingItem } from '../../types'
import { Icon } from '../Design'
import { penOf } from './useCrossedOut'

/** A number reads as “× 2” on the page. Anything else is noted as it was typed. */
export function Quantity({
  value,
  as: Tag = 'small',
}: {
  value: string | null
  as?: 'small' | 'span'
}) {
  if (!value || value === '1') return null
  return (
    <Tag
      className={
        (Tag === 'span' ? 'quantity noted' : 'noted') +
        (/^\d+([.,]\d+)?$/.test(value) ? ' times' : '')
      }
    >
      {value}
    </Tag>
  )
}

/** Ink only: the word being crossed out where it stood, then the list closes up. */
export function CrossedOut({
  item,
  closing,
}: {
  item: ShoppingItem
  closing: boolean
}) {
  return (
    <li
      aria-hidden="true"
      className="crossed-out"
      data-closing={closing || undefined}
      data-pen={penOf(item.id)}
    >
      <div>
        <div className="crossed-row">
          <span className="crossed-box">
            <span>
              <Icon name="check" size={14} />
            </span>
          </span>
          <span className="crossed-word">
            <b className="struck">{item.name}</b>{' '}
            <Quantity value={item.quantity} />
          </span>
        </div>
      </div>
    </li>
  )
}
