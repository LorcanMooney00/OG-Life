import { useEffect, useState, type ReactNode } from 'react'
import type { Subject } from '../../lib/bricks/album'
import { photoOf, takePhoto } from './photos'

/** A photo of what was built, stuck in with a few words under it. */
export function AlbumPhoto({
  subject,
  about,
  children,
}: {
  subject: Subject
  /** What it is, for whoever cannot see it. */
  about: string
  children: ReactNode
}) {
  const [url, setUrl] = useState(() => photoOf(subject))
  const [missing, setMissing] = useState(false)
  useEffect(() => {
    let gone = false
    void takePhoto(subject, () => !gone).then((url) => {
      if (gone) return
      setUrl(url)
      setMissing(!url)
    })
    return () => {
      gone = true
    }
  }, [subject])
  return (
    <figure
      className="album-photo"
      data-kind={'own' in subject ? 'own' : 'week'}
    >
      <div data-missing={missing || undefined}>
        {url && <img src={url} alt={about} />}
        {missing && 'This picture cannot be shown on this device'}
      </div>
      <figcaption>{children}</figcaption>
    </figure>
  )
}
