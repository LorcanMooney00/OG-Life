import { useEffectEvent, useLayoutEffect, useRef } from 'react'
import { stayAboveKeyboard } from '../../../lib/keyboard'
import { ignoreSecondTap } from '../../../lib/onePress'
import { Icon } from '../../Design'
import type { Mark } from './writing/kinds'
import type { Said } from './writing/openPage'

/**
 * What can be done with the line that has the pen. It takes the place of the foot, and
 * on a phone it sits on the keyboard.
 */
export function LineBar({
  said,
  onContents,
  onMark,
  onUndo,
  onResize,
  ...watch
}: {
  said: Said
  onContents?: () => void
  onMark: (mark: Mark) => void
  onUndo: () => void
  onResize: () => void
  onFocus: () => void
  onBlur: () => void
}) {
  const bar = useRef<HTMLElement>(null)
  const resized = useEffectEvent(onResize)
  useLayoutEffect(
    () =>
      stayAboveKeyboard(bar.current!.closest<HTMLElement>('.app-frame')!, () =>
        resized(),
      ),
    [],
  )
  return (
    <section
      ref={bar}
      className="note-bar"
      aria-label="For the line you are writing"
      // The pen stays on the page, or the keyboard would close.
      onMouseDown={(e) => e.preventDefault()}
      {...watch}
    >
      <p role="status">
        {said.isFull && 'That doesn’t fit. A page holds 20,000 letters.'}
      </p>
      {onContents && (
        <button
          type="button"
          onClick={(e) => {
            ignoreSecondTap(e)
            onContents()
          }}
        >
          <Icon name="prev" size={17} />
          <span>Contents</span>
        </button>
      )}
      <button
        type="button"
        aria-pressed={said.tick}
        onClick={() => onMark('open')}
      >
        <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3.6 5.1 19.5 4.4 20 20.1 4.1 20.6Z" />
        </svg>
        <span>Tick box</span>
      </button>
      <button
        type="button"
        aria-pressed={said.heading}
        onClick={() => onMark('heading')}
      >
        <span>Heading</span>
      </button>
      <button
        type="button"
        // A button that is really disabled drops the pen of someone on the Tab key.
        aria-disabled={!said.canUndo}
        onClick={() => said.canUndo && onUndo()}
      >
        <span>Undo</span>
      </button>
    </section>
  )
}
