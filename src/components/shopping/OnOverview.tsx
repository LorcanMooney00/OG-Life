import { useLayoutEffect, useRef, useState } from 'react'
import { noted } from '../../lib/shopping/amount'
import { byAisle, canMove } from '../../lib/shopping/byAisle'
import { boughtToday, crossOut, takeOff, toGet } from '../../lib/shopping/list'
import { useSpace } from '../../lib/space'
import type { ShoppingItem } from '../../types'
import { Flag } from '../board/Flag'
import { showUnfolded } from '../board/showUnfolded'
import { Chapter } from '../Chapter'
import { Icon } from '../Design'
import { ThingSlip } from './ThingSlip'

type Props = {
  items: ShoppingItem[]
  ready: boolean
  /** The words are for the slip that offers Undo. */
  onChange: (next: ShoppingItem[], undo?: string) => void
  open: () => void
}

/**
 * Shopping on Overview: how much there is to get, and the list once unfolded. It
 * is there while there is something to get, and on a day that things were bought.
 */
export function OnOverview({ items, ready, onChange, open }: Props) {
  const { aisleOrder } = useSpace().prefs
  const [unfolded, setUnfolded] = useState(false)
  const [changing, setChanging] = useState<string | null>(null)
  const section = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const rows = section.current?.querySelectorAll('[data-shop-row]')
    if (unfolded && rows?.length) showUnfolded(section.current!, rows)
  }, [unfolded])
  const thing = items.find((item) => item.id === changing)
  const left = toGet(items)
  const bought = boughtToday(items).length
  const all = bought + left.length
  if (!ready || !all) return null
  const meta = left.length ? left.length + ' to get' : 'All bought'
  return (
    <>
      {/* At the foot of the board until the heading is in sight. */}
      <Flag to="up">
        {left.length ? 'Shopping · ' + left.length : 'Shopping'}
      </Flag>
      <section ref={section}>
        <div className="shop-summary">
          <Chapter title="Shopping" meta={meta} open={open} />
          {left.length > 0 && (
            <button
              className="show-items"
              aria-expanded={unfolded}
              aria-label={unfolded ? 'Fold the list up' : 'Unfold the list'}
              onClick={() => setUnfolded(!unfolded)}
            >
              <Icon name="down" size={18} />
            </button>
          )}
        </div>
        <div
          className="measure"
          role="progressbar"
          aria-label="Bought today"
          aria-valuenow={bought}
          aria-valuemax={all}
        >
          <span style={{ width: (100 * bought) / all + '%' }} />
        </div>
        {unfolded &&
          byAisle(left, aisleOrder)
            .flatMap(({ things }) => things)
            .map(({ id, name, quantity }) => (
              <div key={id} className="writing-line" data-shop-row="">
                <button
                  className="check-item"
                  aria-label={'Cross out ' + name}
                  onClick={() =>
                    onChange(crossOut(items, id), name + ' bought')
                  }
                >
                  <span />
                </button>
                <button className="list-ink" onClick={() => setChanging(id)}>
                  {name}
                  {noted(quantity) && <small>{noted(quantity)}</small>}
                </button>
              </div>
            ))}
        {thing && (
          <ThingSlip
            key={thing.id}
            thing={thing}
            canMove={canMove(items)}
            onSave={(changes) => {
              onChange(
                items.map((item) =>
                  item.id === thing.id ? { ...item, ...changes } : item,
                ),
              )
              setChanging(null)
            }}
            onTakeOff={() => {
              onChange(
                takeOff(items, thing.id),
                thing.name + ' taken off the list',
              )
              setChanging(null)
            }}
            onClose={() => setChanging(null)}
          />
        )}
      </section>
    </>
  )
}
