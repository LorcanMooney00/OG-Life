import { useEffect, useEffectEvent, type ReactNode } from 'react'
import { Icon } from './Design'

/** Says what was just done, and offers to take it back for a few seconds. */
export function UndoSlip({
  seconds,
  onUndo,
  onGone,
  children,
}: {
  seconds: number
  onUndo: () => void
  onGone: () => void
  children: ReactNode
}) {
  const gone = useEffectEvent(onGone)
  useEffect(() => {
    const id = window.setTimeout(() => gone(), seconds * 1000)
    return () => clearTimeout(id)
  }, [seconds])
  return (
    <div role="status" className="undo-toast">
      <Icon name="check" size={18} />
      <p>{children}</p>
      <button onClick={onUndo}>Undo</button>
    </div>
  )
}
