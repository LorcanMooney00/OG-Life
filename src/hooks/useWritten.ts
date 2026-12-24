import { useEffect, useEffectEvent, useState } from 'react'
import { slidePage } from '../lib/slidePage'

/**
 * The goals that were written while this page was open, so that there is always
 * room for them. The one `added` from the + menu is brought into view as well.
 */
export function useWritten(added?: string) {
  const [written, setWritten] = useState<string[]>([])
  const [last, setLast] = useState(added)
  const onWritten = (id: string) => setWritten([...written, id])
  if (added && added !== last) {
    setLast(added)
    onWritten(added)
  }
  const show = useEffectEvent(() => {
    // Written before this page was opened again, so it is no longer new.
    if (!last || !written.includes(last)) return
    const line = document.querySelector(`[data-plan='${last}']`)
    const page = line?.closest<HTMLElement>('.app-scroll')
    if (!line || !page) return
    const middle = line.getBoundingClientRect().top - page.clientHeight / 2
    slidePage(page, Math.max(0, page.scrollTop + middle))
  })
  useEffect(() => show(), [last])
  return { written, onWritten }
}
