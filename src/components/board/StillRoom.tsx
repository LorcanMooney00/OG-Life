import { useLayoutEffect, useRef } from 'react'
import { hangStill } from './still'
import { RichPictures } from './RichPictures'
import { StillFloor } from './StillFloor'

/**
 * The wall, the board and the pens in pictures, which are there with the first writing.
 * The scene draws the same over them as soon as it can, and where it can't they stay.
 */
export function StillRoom() {
  const room = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => hangStill(room.current!), [])
  return (
    <div ref={room} className="still-room" aria-hidden="true">
      <RichPictures />
      <StillFloor />
      <div className="still-wall" />
      <div className="still-board" />
      <div className="still-sides" />
      <div className="still-corners" />
      <div className="still-pens" />
    </div>
  )
}
